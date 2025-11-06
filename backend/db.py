"""
Database helper functions for SQLite persistence.
Handles initialization, queries, and data insertion.
"""

import sqlite3
import os
from datetime import datetime
from typing import Dict, List, Optional, Any
import logging

logger = logging.getLogger(__name__)

# Database file path
DB_PATH = os.environ.get('DATABASE_URL', 'sqlite:///./honeypot.db').replace('sqlite:///', '')

def get_db_connection():
    """Get a thread-safe database connection."""
    conn = sqlite3.connect(DB_PATH, check_same_thread=False)
    conn.row_factory = sqlite3.Row
    return conn

def init_db():
    """Initialize database tables and seed sample devices if empty."""
    conn = get_db_connection()
    cursor = conn.cursor()
    
    # Read and execute models.sql
    models_path = os.path.join(os.path.dirname(__file__), 'models.sql')
    if os.path.exists(models_path):
        with open(models_path, 'r') as f:
            sql_script = f.read()
        cursor.executescript(sql_script)
    else:
        # Fallback: create tables directly
        cursor.execute("""
            CREATE TABLE IF NOT EXISTS attacks (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                timestamp TEXT NOT NULL,
                source_ip TEXT NOT NULL,
                country TEXT,
                country_code TEXT,
                isp TEXT,
                user_agent TEXT,
                method TEXT,
                path TEXT,
                severity TEXT,
                status TEXT,
                payload TEXT
            )
        """)
        cursor.execute("""
            CREATE TABLE IF NOT EXISTS devices (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                type TEXT NOT NULL,
                status TEXT NOT NULL,
                attacks INTEGER DEFAULT 0,
                ip TEXT,
                location TEXT,
                last_seen TEXT
            )
        """)
        cursor.execute("CREATE INDEX IF NOT EXISTS idx_attacks_timestamp ON attacks(timestamp DESC)")
        cursor.execute("CREATE INDEX IF NOT EXISTS idx_attacks_source_ip ON attacks(source_ip)")
    
    # Seed sample devices if table is empty
    cursor.execute("SELECT COUNT(*) as count FROM devices")
    if cursor.fetchone()['count'] == 0:
        sample_devices = [
            ('device-001', 'Raspberry Pi Honeypot', 'raspberry-pi', 'online', '192.168.1.100', 'Lab A', datetime.utcnow().isoformat()),
            ('device-002', 'IoT Camera', 'camera', 'online', '192.168.1.101', 'Lab B', datetime.utcnow().isoformat()),
            ('device-003', 'Smart Thermostat', 'thermostat', 'online', '192.168.1.102', 'Lab C', datetime.utcnow().isoformat()),
            ('device-004', 'Router Honeypot', 'router', 'offline', '192.168.1.103', 'Lab D', datetime.utcnow().isoformat()),
            ('device-005', 'Printer Honeypot', 'printer', 'online', '192.168.1.104', 'Lab E', datetime.utcnow().isoformat()),
        ]
        cursor.executemany("""
            INSERT INTO devices (id, name, type, status, ip, location, last_seen, attacks)
            VALUES (?, ?, ?, ?, ?, ?, ?, 0)
        """, sample_devices)
        logger.info(f"Seeded {len(sample_devices)} sample devices")
    
    conn.commit()
    conn.close()
    logger.info(f"Database initialized at {DB_PATH}")

def insert_attack(attack_dict: Dict[str, Any]) -> int:
    """
    Insert an attack record and return the ID.
    
    Args:
        attack_dict: Dictionary with attack fields (timestamp, source_ip, etc.)
    
    Returns:
        The inserted attack ID
    """
    conn = get_db_connection()
    cursor = conn.cursor()
    
    cursor.execute("""
        INSERT INTO attacks (
            timestamp, source_ip, country, country_code, isp,
            user_agent, method, path, severity, status, payload
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    """, (
        attack_dict.get('timestamp'),
        attack_dict.get('source_ip'),
        attack_dict.get('country'),
        attack_dict.get('country_code'),
        attack_dict.get('isp'),
        attack_dict.get('user_agent'),
        attack_dict.get('method', 'GET'),
        attack_dict.get('path', '/'),
        attack_dict.get('severity', 'Low'),
        attack_dict.get('status', 'detected'),
        attack_dict.get('payload')
    ))
    
    attack_id = cursor.lastrowid
    conn.commit()
    conn.close()
    return attack_id

def get_recent_attacks(limit: int = 50) -> List[Dict[str, Any]]:
    """
    Get recent attacks ordered by timestamp descending.
    
    Args:
        limit: Maximum number of attacks to return
    
    Returns:
        List of attack dictionaries
    """
    conn = get_db_connection()
    cursor = conn.cursor()
    
    cursor.execute("""
        SELECT 
            id, timestamp, source_ip, country, country_code, isp,
            user_agent, method, path, severity, status, payload
        FROM attacks
        ORDER BY timestamp DESC
        LIMIT ?
    """, (limit,))
    
    rows = cursor.fetchall()
    conn.close()
    
    attacks = []
    for row in rows:
        attacks.append({
            'id': str(row['id']),
            'timestamp': row['timestamp'],
            'source_ip': row['source_ip'],
            'country': row['country'] or '',
            'country_code': row['country_code'] or '',
            'isp': row['isp'] or '',
            'user_agent': row['user_agent'] or '',
            'method': row['method'] or 'GET',
            'path': row['path'] or '/',
            'severity': row['severity'] or 'Low',
            'status': row['status'] or 'detected',
            'payload': row['payload'] or ''
        })
    
    return attacks

def get_stats() -> Dict[str, Any]:
    """
    Get aggregated statistics.
    
    Returns:
        Dictionary with total_attacks, unique_ips, active_devices, threat_level
    """
    conn = get_db_connection()
    cursor = conn.cursor()
    
    # Total attacks
    cursor.execute("SELECT COUNT(*) as count FROM attacks")
    total_attacks = cursor.fetchone()['count']
    
    # Unique IPs
    cursor.execute("SELECT COUNT(DISTINCT source_ip) as count FROM attacks")
    unique_ips = cursor.fetchone()['count']
    
    # Active devices (online status)
    cursor.execute("SELECT COUNT(*) as count FROM devices WHERE status = 'online'")
    active_devices = cursor.fetchone()['count']
    
    # Determine threat level based on recent high-severity attacks
    cursor.execute("""
        SELECT COUNT(*) as count FROM attacks
        WHERE severity IN ('High', 'Critical')
        AND timestamp > datetime('now', '-24 hours')
    """)
    recent_high_severity = cursor.fetchone()['count']
    
    if recent_high_severity > 50:
        threat_level = 'Critical'
    elif recent_high_severity > 20:
        threat_level = 'High'
    elif recent_high_severity > 5:
        threat_level = 'Medium'
    else:
        threat_level = 'Low'
    
    conn.close()
    
    return {
        'total_attacks': total_attacks,
        'unique_ips': unique_ips,
        'active_devices': active_devices,
        'threat_level': threat_level
    }

def get_devices() -> List[Dict[str, Any]]:
    """
    Get all devices from the registry.
    
    Returns:
        List of device dictionaries
    """
    conn = get_db_connection()
    cursor = conn.cursor()
    
    cursor.execute("""
        SELECT id, name, type, status, attacks, ip, location, last_seen
        FROM devices
        ORDER BY name
    """)
    
    rows = cursor.fetchall()
    conn.close()
    
    devices = []
    for row in rows:
        devices.append({
            'id': row['id'],
            'name': row['name'],
            'type': row['type'],
            'status': row['status'],
            'attacks': row['attacks'],
            'ip': row['ip'] or '',
            'location': row['location'] or '',
            'last_seen': row['last_seen'] or ''
        })
    
    return devices

def get_attack_by_id(attack_id: int) -> Optional[Dict[str, Any]]:
    """Get a single attack by ID."""
    conn = get_db_connection()
    cursor = conn.cursor()
    
    cursor.execute("""
        SELECT 
            id, timestamp, source_ip, country, country_code, isp,
            user_agent, method, path, severity, status, payload
        FROM attacks
        WHERE id = ?
    """, (attack_id,))
    
    row = cursor.fetchone()
    conn.close()
    
    if not row:
        return None
    
    return {
        'id': str(row['id']),
        'timestamp': row['timestamp'],
        'source_ip': row['source_ip'],
        'country': row['country'] or '',
        'country_code': row['country_code'] or '',
        'isp': row['isp'] or '',
        'user_agent': row['user_agent'] or '',
        'method': row['method'] or 'GET',
        'path': row['path'] or '/',
        'severity': row['severity'] or 'Low',
        'status': row['status'] or 'detected',
        'payload': row['payload'] or ''
    }

