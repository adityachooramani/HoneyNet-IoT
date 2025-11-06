"""
Main Flask application entrypoint.
Integrates REST API, Socket.IO, serial communication, and database.
"""

# IMPORTANT: monkey-patch before other imports to make blocking libs cooperative with eventlet
import eventlet
eventlet.monkey_patch()

# then normal imports
import os
import datetime
import sqlite3
import queue
import queue as std_queue
import logging
import time  # still available, but use eventlet.sleep below
from flask import Flask, request, jsonify, render_template_string, make_response
from flask_socketio import SocketIO, emit
from flask_cors import CORS
import requests
import serial
import serial.tools.list_ports
import threading
import json
import traceback
from typing import Dict, Any
import fcntl

from logging.handlers import RotatingFileHandler
from datetime import datetime

from db import init_db, insert_attack, DB_PATH
from api import api_bp, get_source_ip, enrich_ip_geoip
from serial_handler import SerialHandler
from socketio_events import register_socketio_events, emit_new_attack, emit_arduino_msg

# Load environment variables
from dotenv import load_dotenv
load_dotenv()

# ---- CONFIG ----
PORT = int(os.environ.get("PORT", 5000))
SERIAL_BAUD = int(os.environ.get("SERIAL_BAUD", 115200))   # must match Arduino Serial.begin
# Default serial device: use env var ARDUINO_SERIAL or fallback to /dev/ttyUSB0 (your system)
# If left empty, open_serial() will attempt auto-detection.
SERIAL_DEVICE = os.environ.get("ARDUINO_SERIAL", "/dev/ttyUSB0")
ALLOWED_ORIGINS = os.environ.get('ALLOWED_ORIGINS', 'http://localhost:8080')
SECRET_KEY = os.environ.get('SECRET_KEY', 'change-me-in-production')
# ----------------

# Setup logging
log_dir = os.path.dirname(os.path.abspath(__file__))
log_file = os.path.join(log_dir, 'honeypot.log')

logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s',
    handlers=[
        RotatingFileHandler(log_file, maxBytes=10*1024*1024, backupCount=5),
        logging.StreamHandler()
    ]
)

logger = logging.getLogger(__name__)

# Initialize Flask app
app = Flask(__name__)
app.config['SECRET_KEY'] = SECRET_KEY

# Configure CORS
cors_origins = [origin.strip() for origin in ALLOWED_ORIGINS.split(',')] if ALLOWED_ORIGINS != '*' else '*'
CORS(app, resources={r"/*": {"origins": cors_origins}})

# Initialize Socket.IO with tightened config
socketio = SocketIO(
    app,
    cors_allowed_origins=[os.environ.get("ALLOWED_ORIGIN", "http://localhost:8080")],
    async_mode='eventlet',
    logger=False,
    engineio_logger=False,
    ping_interval=25,
    ping_timeout=60,
    max_http_buffer_size=10000000
)

# Initialize serial handler
serial_handler = SerialHandler(baud_rate=SERIAL_BAUD)
# Store in app config for access from blueprints
app.config['serial_handler'] = serial_handler

# Register API blueprint
app.register_blueprint(api_bp)

# Register Socket.IO events
register_socketio_events(socketio, serial_handler)

"""In-memory total attacks counter (authoritative)"""
import threading as _threading
TOTAL_ATTACKS = 0
_total_attacks_lock = _threading.Lock()

# Single consolidated serial manager instance (defined later)
ser = None
serial_writer = None
serial_mgr = None

# --- SerialManager (single consolidated serial manager) ---
class SerialManager:
    """Single consolidated serial manager:
       - opens one pyserial.Serial
       - has a write queue (non-blocking enqueue)
       - read thread emits incoming Arduino messages to socketio (if provided)
    """
    def __init__(self, device=None, baud=115200, socketio=None, read_callback=None, max_queue=200, timeout=0.1):
        self.device = device or self.auto_detect_device()
        self.baud = baud
        self.socketio = socketio
        self.read_callback = read_callback
        self.timeout = timeout
        self._ser = None
        self._q = std_queue.Queue(maxsize=max_queue)
        self._running = False
        self._thread = None

        if self.device:
            try:
                # Attempt exclusive device lock before opening
                try:
                    self._dev_fd = os.open(self.device, os.O_RDWR | os.O_NOCTTY | os.O_NONBLOCK)
                    fcntl.lockf(self._dev_fd, fcntl.LOCK_EX | fcntl.LOCK_NB)
                except Exception as e:
                    logging.getLogger("serial_manager").warning("Serial device busy (%s): %s. Running without serial.", self.device, e)
                    self._ser = None
                    self._dev_fd = None
                    return
                self._ser = serial.Serial(self.device, self.baud, timeout=self.timeout, write_timeout=0.2)
                logging.getLogger("serial_manager").info("Opened serial %s at %d (timeout=%s)", self.device, self.baud, self.timeout)
            except Exception as e:
                logging.getLogger("serial_manager").exception("Failed to open serial %s: %s", self.device, e)
                self._ser = None

    def auto_detect_device(self):
        ports = list(serial.tools.list_ports.comports())
        for p in ports:
            if 'Arduino' in str(p.description) or 'ttyACM' in p.device or 'ttyUSB' in p.device:
                return p.device
        return None

    def start(self):
        if self._running:
            return
        self._running = True
        self._thread = threading.Thread(target=self._run, daemon=True)
        self._thread.start()
        logging.getLogger("serial_manager").info("SerialManager start (device=%s)", self.device)

    def stop(self):
        self._running = False
        try:
            if self._thread:
                self._thread.join(timeout=1.0)
        except Exception:
            pass
        if self._ser and self._ser.is_open:
            try:
                self._ser.close()
            except Exception:
                pass
        logging.getLogger("serial_manager").info("SerialManager stopped")

    def send(self, data: bytes, block=False, timeout=0.05) -> bool:
        try:
            self._q.put(data, block=block, timeout=timeout)
            return True
        except std_queue.Full:
            logging.getLogger("serial_manager").warning("SerialManager queue full — dropping write")
            return False

    def _run(self):
        while self._running:
            # process writes
            try:
                data = self._q.get(timeout=0.1)
            except std_queue.Empty:
                data = None

            if data and self._ser and self._ser.is_open:
                try:
                    self._ser.write(data)
                    self._ser.flush()
                    logging.getLogger("serial_manager").info("Serial: wrote %s", repr(data))
                except Exception as e:
                    logging.getLogger("serial_manager").exception("Serial write failed: %s", e)

            # read lines non-blocking
            if self._ser and self._ser.is_open:
                try:
                    line = self._ser.readline().decode(errors='ignore').strip()
                    if line:
                        logging.getLogger("serial_manager").info("[ARDUINO] %s", line)
                        if self.socketio:
                            try:
                                self.socketio.start_background_task(lambda l=line: self.socketio.emit('arduino_msg', {'msg': l}))
                            except Exception:
                                pass
                        # parse ACK:TAG and forward debug event
                        if line.startswith('ACK:'):
                            tag = line.split(':', 1)[1]
                            try:
                                self.socketio and self.socketio.start_background_task(lambda t=tag: self.socketio.emit('arduino_ack', {'tag': t}))
                            except Exception:
                                pass
                        if self.read_callback:
                            try:
                                self.read_callback(line)
                            except Exception:
                                pass
                except Exception as e:
                    logging.getLogger("serial_manager").exception("Serial read error: %s", e)
            else:
                time.sleep(0.4)

# ---- PROCESSOR (background job queue + worker pool) ----
# Bounded queue ensures we don't run out of memory under bursts.
PROCESSOR_QUEUE_MAX = int(os.environ.get("PROCESSOR_QUEUE_MAX", "1000"))
PROCESSOR_WORKERS = int(os.environ.get("PROCESSOR_WORKERS", "4"))

proc_q = queue.Queue(maxsize=PROCESSOR_QUEUE_MAX)
proc_logger = logging.getLogger("processor")

def process_attack_job_loop(serial_mgr, socketio, db_path, enrich_fn):
    """Worker loop: consumes jobs and performs DB inserts, enrichment, socket emit, serial writes.
       Runs as eventlet greenlet (spawned with eventlet.spawn_n).
    """
    while True:
        try:
            try:
                job = proc_q.get(block=True, timeout=1.0)
            except queue.Empty:
                eventlet.sleep(0.05)
                continue

            try:
                start = time.time()
                # 1) DB insert (dedicated connection)
                attack_id = None
                try:
                    conn = sqlite3.connect(db_path, check_same_thread=False)
                    cur = conn.cursor()
                    cur.execute('''
                        INSERT INTO attacks (timestamp, source_ip, user_agent, method, path, severity, status)
                        VALUES (?, ?, ?, ?, ?, ?, ?)
                    ''', (job['timestamp'], job['source_ip'], job.get('user_agent','-'), job.get('method','GET'),
                          job.get('path','/honeypot/unknown'), job.get('severity','Low'), 'detected'))
                    attack_id = cur.lastrowid
                    conn.commit()
                    conn.close()
                except Exception as e_db:
                    proc_logger.exception("DB insert failed for job %s: %s", job, e_db)

                # 2) Enrichment (optional)
                enriched = {}
                try:
                    if enrich_fn:
                        enriched = enrich_fn(job['source_ip']) or {}
                except Exception as e_en:
                    proc_logger.warning("Enrich failed for %s: %s", job.get('source_ip'), e_en)

                # 3) Emit event (non-blocking)
                emit_payload = {
                    'id': str(attack_id) if attack_id is not None else None,
                    'timestamp': job['timestamp'],
                    'source_ip': job['source_ip'],
                    'method': job.get('method'),
                    'path': job.get('path'),
                    'severity': job.get('severity','Low'),
                    'status': 'detected',
                    'payload': job.get('payload') or '',
                    'geo': enriched,
                }
                try:
                    socketio.start_background_task(lambda p=emit_payload: socketio.emit('new_attack', p))
                except Exception:
                    try:
                        eventlet.spawn_n(lambda p=emit_payload: socketio.emit('new_attack', p))
                    except Exception:
                        proc_logger.exception("Emit failed for %s", emit_payload)

                # 4) Serial write (tagged)
                try:
                    if serial_mgr:
                        # generate monotonic tag
                        tag = f"w{int(time.time()*1000)%1000000:06d}"
                        serial_mgr.send((f"A:{tag}\n").encode())
                        def _safe():
                            eventlet.sleep(2.5)
                            try:
                                serial_mgr.send((f"S:{tag}\n").encode())
                            except Exception:
                                proc_logger.exception("Failed to enqueue SAFE")
                        eventlet.spawn_n(_safe)
                except Exception:
                    proc_logger.exception("Serial send failed for job %s", job)

                elapsed = time.time() - start
                # Log authoritative total
                try:
                    proc_logger.info("TOTAL_ATTACKS -> %d", globals().get('TOTAL_ATTACKS', 0))
                except Exception:
                    pass
                proc_logger.info("Processed job src=%s id=%s elapsed=%.3fs", job['source_ip'], attack_id, elapsed)
            except Exception as e:
                proc_logger.exception("Worker loop exception: %s\n%s", e, traceback.format_exc())
        finally:
            try:
                proc_q.task_done()
            except Exception:
                pass

def start_processor_pool(serial_mgr, socketio, db_path, enrich_fn=None, workers=PROCESSOR_WORKERS):
    for i in range(workers):
        eventlet.spawn_n(lambda: process_attack_job_loop(serial_mgr, socketio, db_path, enrich_fn))
    proc_logger.info("Processor pool started with %d workers (queue max %d)", workers, PROCESSOR_QUEUE_MAX)

def find_arduino_serial():
    """Try to auto-detect Arduino-like device if SERIAL_DEVICE not set or not available."""
    ports = list(serial.tools.list_ports.comports())
    for p in ports:
        desc = (p.description or "").lower()
        # common substrings: 'arduino', 'ttyacm', 'usb serial', 'ch340', 'ftdi'
        if ('arduino' in desc) or ('ttyacm' in p.device) or ('ttyusb' in p.device) or ('ch340' in desc) or ('ftdi' in desc):
            return p.device
    return None

def open_serial():
    """Deprecated: handled by SerialManager now."""
    return None

def safe_serial_write(payload: bytes):
    """Write to serial via SerialManager queue if available, catching exceptions."""
    global serial_mgr
    try:
        if serial_mgr:
            return serial_mgr.send(payload)
    except Exception:
        logger.exception("safe_serial_write failed")
    logger.debug(f"SerialManager not initialized - cannot write {payload}")
    return False

def truncate_payload(payload: str, max_length: int = 2000) -> str:
    """Truncate payload if too long for logging."""
    if payload and len(payload) > max_length:
        return payload[:max_length] + '... [truncated]'
    return payload or ''

def handle_arduino_message(message: str):
    """Callback for serial handler to emit Arduino messages via Socket.IO."""
    emit_arduino_msg(socketio, message)

@app.route('/honeypot/<path:path>', methods=['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'])
def honeypot_endpoint(path):
    """Fast-path: enqueue minimal job and return immediately (202)."""
    t0 = time.time()
    try:
        # Source IP (respect X-Forwarded-For)
        if request.headers.get('X-Forwarded-For'):
            source_ip = request.headers.get('X-Forwarded-For').split(',')[0].strip()
        else:
            source_ip = request.remote_addr or '0.0.0.0'

        user_agent = request.headers.get('User-Agent', '')
        method = request.method
        severity = 'High' if method in ['POST', 'PUT', 'DELETE'] else 'Low'
        timestamp = datetime.utcnow().isoformat() + 'Z'

        # Optional small payload
        payload = request.args.get('info') or (str(request.form.to_dict()) if request.form else (str(request.json) if request.is_json and request.json else ''))

        job = {
            'timestamp': timestamp,
            'source_ip': source_ip,
            'user_agent': user_agent,
            'method': method,
            'path': f"/honeypot/{path}",
            'severity': severity,
            'payload': payload,
        }

        try:
            proc_q.put_nowait(job)
            queued = True
        except queue.Full:
            queued = False

        t1 = time.time()
        logging.getLogger("honeypot_endpoint").info(
            "Enqueue attempt src=%s queued=%s qsize=%d enq_time=%.4f",
            source_ip, queued, proc_q.qsize(), (t1 - t0)
        )

        if not queued:
            payload_obj = {'accepted': False, 'reason': 'server overloaded'}
            body = jsonify(payload_obj).get_data(as_text=True)
            resp = make_response(body, 503)
            resp.headers['Content-Type'] = 'application/json'
            resp.headers['Content-Length'] = str(len(body.encode('utf-8')))
            resp.headers['Connection'] = 'close'
            return resp

        payload_obj = {'accepted': True, 'queued': True, 'timestamp': timestamp}
        body = jsonify(payload_obj).get_data(as_text=True)
        resp = make_response(body, 202)
        resp.headers['Content-Type'] = 'application/json'
        resp.headers['Content-Length'] = str(len(body.encode('utf-8')))
        resp.headers['Connection'] = 'close'
        return resp

    except Exception as e:
        logging.getLogger("honeypot_endpoint").exception("Unexpected error in honeypot_endpoint: %s", e)
        return jsonify({'accepted': False, 'error': 'internal'}), 500

@app.route('/health', methods=['GET'])
def health_check():
    """Health check endpoint."""
    return jsonify({
        'status': 'healthy',
        'serial_open': serial_handler.is_open if serial_handler else False,
        'mock_serial': serial_handler.is_mock if serial_handler else False,
        'direct_serial_open': ser is not None and getattr(ser, 'is_open', False) if ser else False,
        'proc_qsize': proc_q.qsize()
    }), 200

@app.route('/api/serial/send', methods=['POST'])
def api_serial_send():
    """Manual endpoint to send test commands (A/S) to Arduino."""
    data = request.get_json(silent=True) or {}
    cmd = data.get('cmd', '').strip().upper()
    if not cmd:
        return jsonify({'ok': False, 'error': 'missing cmd'}), 400
    b = (cmd[0] + '\n').encode()
    ok = safe_serial_write(b)
    return jsonify({'ok': ok, 'cmd': cmd})

@app.route('/api/stats', methods=['GET'])
def api_stats_authoritative():
    """Return stats with in-memory TOTAL_ATTACKS as authoritative total."""
    try:
        conn = sqlite3.connect(DB_PATH, check_same_thread=False)
        cur = conn.cursor()
        cur.execute('SELECT COUNT(DISTINCT source_ip) FROM attacks')
        row = cur.fetchone()
        unique_ips = row[0] if row else 0
        conn.close()
    except Exception:
        unique_ips = 0
    with _total_attacks_lock:
        total = globals().get('TOTAL_ATTACKS', 0)
    threat_level = 'High' if total > 30 else ('Medium' if total > 10 else 'Low')
    return jsonify({
        'success': True,
        'data': {
            'total_attacks': total,
            'unique_ips': unique_ips,
            'active_devices': 0,
            'threat_level': threat_level,
        }
    })

def main():
    """Initialize and start the server."""
    # Single-instance app lock (optional override via HONEYPOT_FORCE_START=1)
    try:
        if os.environ.get('HONEYPOT_FORCE_START', '0') != '1':
            lock_path = os.path.join(os.path.dirname(__file__), '..', '.honeypot.lock')
            lock_path = os.path.abspath(lock_path)
            os.makedirs(os.path.dirname(lock_path), exist_ok=True)
            app.lock_fd = os.open(lock_path, os.O_RDWR | os.O_CREAT)
            try:
                fcntl.flock(app.lock_fd, fcntl.LOCK_EX | fcntl.LOCK_NB)
                os.write(app.lock_fd, str(os.getpid()).encode())
                logger.info("Acquired app lock %s (PID=%s)", lock_path, os.getpid())
            except Exception:
                try:
                    os.lseek(app.lock_fd, 0, os.SEEK_SET)
                    existing = os.read(app.lock_fd, 64).decode(errors='ignore')
                except Exception:
                    existing = 'unknown'
                logger.error("Another instance appears to be running (PID=%s). Set HONEYPOT_FORCE_START=1 to override.", existing.strip())
                return
    except Exception:
        logger.exception("App lock setup failed; continuing without lock")
    # Initialize database
    logger.info("Initializing database...")
    init_db()
    
    # Initialize SerialManager (single consolidated serial)
    global serial_mgr
    serial_mgr = SerialManager(device=os.environ.get("ARDUINO_SERIAL", None), baud=SERIAL_BAUD, socketio=socketio, max_queue=200)
    serial_mgr.start()
    
    # Start processor pool (background workers)
    db_path = DB_PATH
    start_processor_pool(serial_mgr, socketio, db_path, enrich_fn=lambda ip: enrich_ip_geoip(ip))
    
    # Optional: WebSocket client watchdog for observability
    def ws_watchdog():
        wlog = logging.getLogger("ws_watchdog")
        while True:
            try:
                clients = 0
                try:
                    if hasattr(socketio.server, 'manager') and socketio.server.manager:
                        mgr = socketio.server.manager
                        if hasattr(mgr, 'rooms') and isinstance(mgr.rooms, dict) and '/' in mgr.rooms:
                            clients = sum(len(sids) for sids in mgr.rooms.get('/', {}).values())
                except Exception:
                    clients = "unknown"
                try:
                    qsize = proc_q.qsize()
                    if qsize is None:
                        qsize = 0
                except Exception:
                    qsize = 0
                try:
                    serial_qsize = serial_mgr._q.qsize() if serial_mgr else 0
                except Exception:
                    serial_qsize = 0
                wlog.info("WS watchdog - clients=%s proc_qsize=%s serial_qsize=%s", clients, qsize, serial_qsize)
            except Exception:
                wlog.exception("WS watchdog exception")
            eventlet.sleep(10.0)

    # Start watchdog
    eventlet.spawn_n(ws_watchdog)

    # Start server
    logger.info(f"Starting server on 0.0.0.0:{PORT}")
    logger.info(f"CORS allowed origins: {cors_origins}")
    logger.info(f"Mock serial mode: {serial_handler.is_mock}")
    
    try:
        port = int(os.environ.get('PORT', PORT))
        socketio.run(app, host='0.0.0.0', port=port, debug=False, use_reloader=False)
    except KeyboardInterrupt:
        logger.info("Shutting down...")
        if serial_mgr:
            serial_mgr.stop()

if __name__ == '__main__':
    main()

