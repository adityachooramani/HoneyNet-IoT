# IoT Honeypot Backend

Production-ready Flask + Flask-SocketIO backend for the IoT Honeypot Dashboard. Handles REST API requests, real-time WebSocket events, SQLite persistence, and Arduino serial communication.

## Features

- **REST API**: Endpoints for stats, attacks, devices, and safe commands
- **WebSocket Events**: Real-time attack notifications via Socket.IO
- **SQLite Persistence**: All honeypot events stored for historical analysis
- **Arduino Integration**: Serial communication with auto-detection and mock mode
- **GeoIP Enrichment**: Optional IP geolocation via ip-api.com
- **Production Ready**: Logging, CORS configuration, environment-based config

## Quick Start

### Prerequisites

- Python 3.8+
- pip
- (Optional) Arduino device connected via USB

### Installation

1. **Clone and navigate to backend directory:**
   ```bash
   cd backend
   ```

2. **Create virtual environment:**
   ```bash
   python3 -m venv .venv
   source .venv/bin/activate  # On Windows: .venv\Scripts\activate
   ```

3. **Install dependencies:**
   ```bash
   pip install -r requirements.txt
   ```

4. **Configure environment variables:**
   ```bash
   cp .env.example .env
   # Edit .env with your settings
   ```

5. **Set up serial permissions (Linux only):**
   ```bash
   sudo usermod -a -G dialout $USER
   # Log out and back in for changes to take effect
   ```

6. **Run the server:**
   ```bash
   ./run.sh
   # Or manually:
   python server.py
   ```

The server will start on `http://0.0.0.0:5000` and automatically:
- Initialize the SQLite database
- Attempt to connect to Arduino (or use mock mode if `MOCK_SERIAL=true`)
- Start listening for REST and WebSocket connections

## Configuration

All configuration is done via environment variables. See `.env.example` for all available options.

### Key Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `PORT` | `5000` | Server port |
| `SECRET_KEY` | `change-me` | Flask secret key (change in production!) |
| `SERIAL_BAUD` | `115200` | Arduino serial baud rate |
| `ARDUINO_SERIAL` | (auto-detect) | Serial device path (e.g., `/dev/ttyACM0`) |
| `MOCK_SERIAL` | `false` | Enable mock serial mode (no hardware needed) |
| `ENABLE_GEOIP` | `false` | Enable IP geolocation enrichment |
| `ALLOWED_ORIGINS` | `http://localhost:8080` | CORS allowed origins (comma-separated) |
| `DATABASE_URL` | `sqlite:///./honeypot.db` | SQLite database path |

### Mock Serial Mode

For development without Arduino hardware:
```bash
export MOCK_SERIAL=true
python server.py
```

The mock serial will simulate Arduino ACK responses when commands are sent.

## API Endpoints

### REST API

All endpoints return JSON with `success` and `data` fields.

#### `GET /api/stats`
Returns aggregated statistics:
```json
{
  "success": true,
  "data": {
    "total_attacks": 123,
    "unique_ips": 42,
    "active_devices": 5,
    "threat_level": "Low"
  }
}
```

#### `GET /api/attacks?limit=50`
Returns recent attacks (default limit: 50, max: 1000):
```json
{
  "success": true,
  "data": [
    {
      "id": "1",
      "timestamp": "2024-01-15T10:30:00Z",
      "source_ip": "192.168.1.100",
      "country": "United States",
      "country_code": "US",
      "isp": "Example ISP",
      "method": "GET",
      "path": "/admin",
      "severity": "High",
      "status": "detected",
      "user_agent": "Mozilla/5.0...",
      "payload": "..."
    }
  ]
}
```

#### `GET /api/devices`
Returns device registry:
```json
{
  "success": true,
  "data": [
    {
      "id": "device-001",
      "name": "Raspberry Pi Honeypot",
      "type": "raspberry-pi",
      "status": "online",
      "attacks": 42,
      "ip": "192.168.1.100",
      "location": "Lab A",
      "last_seen": "2024-01-15T10:30:00Z"
    }
  ]
}
```

#### `POST /honeypot/ping`
Records an attack. Accepts query params, form data, or JSON body:
```bash
curl -X POST "http://localhost:5000/honeypot/ping?info=test_attack"
```

Returns:
```json
{
  "success": true,
  "attack": { /* attack object */ }
}
```

#### `POST /api/safe`
Marks safe and instructs Arduino to show SAFE status:
```bash
curl -X POST "http://localhost:5000/api/safe"
```

#### `GET /health`
Health check endpoint:
```json
{
  "status": "healthy",
  "serial_open": true,
  "mock_serial": false
}
```

### Socket.IO Events

#### Server Emits

- **`status`** - Emitted on client connection:
  ```json
  {
    "message": "Connected",
    "server_time": "2024-01-15T10:30:00Z"
  }
  ```

- **`new_attack`** - Emitted whenever a new attack is logged:
  ```json
  { /* full attack object */ }
  ```

- **`latest_attacks`** - Response to `request_latest_attacks`:
  ```json
  [ /* array of attack objects */ ]
  ```

- **`arduino_msg`** - Arduino serial messages:
  ```json
  {
    "msg": "ACK_ATTACK"
  }
  ```

#### Client Emits

- **`request_latest_attacks`** - Request latest attacks from server

#### Frontend Integration

```javascript
import { io } from "socket.io-client";

const socket = io(import.meta.env.VITE_WS_BASE || "http://localhost:5000", {
  transports: ['websocket']
});

socket.on('connect', () => console.log('Connected'));
socket.on('status', (data) => console.log('Status:', data));
socket.on('new_attack', (attack) => {
  console.log('New attack:', attack);
  // Update UI
});
socket.on('arduino_msg', (data) => console.log('Arduino:', data.msg));

// Request latest attacks
socket.emit('request_latest_attacks');
socket.on('latest_attacks', (attacks) => {
  console.log('Latest attacks:', attacks);
});
```

## Testing

### REST API Tests

Run the curl-based test script:
```bash
cd tests
./test_endpoints.sh
```

Or test manually:
```bash
# Get stats
curl http://localhost:5000/api/stats | jq

# Get recent attacks
curl "http://localhost:5000/api/attacks?limit=5" | jq

# Simulate attack
curl -X POST "http://localhost:5000/honeypot/ping?info=test" | jq

# Mark safe
curl -X POST http://localhost:5000/api/safe | jq
```

### Socket.IO Tests

Install Node.js dependencies:
```bash
cd tests
npm install socket.io-client
```

Run the test script:
```bash
node socket_test.js
```

Or set custom URL:
```bash
SOCKET_URL=http://localhost:5000 node socket_test.js
```

## Database Schema

The SQLite database contains two main tables:

### `attacks`
- `id` (INTEGER PRIMARY KEY)
- `timestamp` (TEXT)
- `source_ip` (TEXT)
- `country`, `country_code`, `isp` (TEXT, nullable)
- `user_agent`, `method`, `path` (TEXT)
- `severity` (TEXT: "Low", "Medium", "High", "Critical")
- `status` (TEXT: "detected", "blocked", "analyzed")
- `payload` (TEXT, nullable)

### `devices`
- `id` (TEXT PRIMARY KEY)
- `name`, `type`, `status` (TEXT)
- `attacks` (INTEGER)
- `ip`, `location`, `last_seen` (TEXT, nullable)

The database is automatically initialized on first run with sample devices.

## Production Deployment

### Security Considerations

1. **Change SECRET_KEY**: Generate a strong random key:
   ```bash
   python -c "import secrets; print(secrets.token_hex(32))"
   ```

2. **Configure CORS**: Never use `ALLOWED_ORIGINS='*'` in production:
   ```bash
   ALLOWED_ORIGINS=https://yourdomain.com,https://www.yourdomain.com
   ```

3. **API Authentication**: Consider adding API key authentication for admin endpoints:
   ```python
   # TODO: Add middleware for X-API-KEY header validation
   ```

4. **Use Reverse Proxy**: Run behind nginx or Apache:
   ```nginx
   location / {
       proxy_pass http://127.0.0.1:5000;
       proxy_http_version 1.1;
       proxy_set_header Upgrade $http_upgrade;
       proxy_set_header Connection "upgrade";
       proxy_set_header Host $host;
       proxy_set_header X-Real-IP $remote_addr;
       proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
   }
   ```

### Using Gunicorn

For production, use Gunicorn with eventlet worker:

```bash
pip install gunicorn
gunicorn --worker-class eventlet -w 1 --bind 0.0.0.0:5000 server:app
```

Or use the provided config:
```bash
gunicorn -c gunicorn_conf.py server:app
```

### Systemd Service

Create `/etc/systemd/system/honeypot-backend.service`:

```ini
[Unit]
Description=IoT Honeypot Backend
After=network.target

[Service]
Type=simple
User=your-user
WorkingDirectory=/path/to/backend
Environment="PATH=/path/to/backend/.venv/bin"
ExecStart=/path/to/backend/.venv/bin/gunicorn -c gunicorn_conf.py server:app
Restart=always
RestartSec=10

[Install]
WantedBy=multi-user.target
```

Enable and start:
```bash
sudo systemctl enable honeypot-backend
sudo systemctl start honeypot-backend
sudo systemctl status honeypot-backend
```

### Logging

Logs are written to:
- **File**: `honeypot.log` (rotating, max 10MB, 5 backups)
- **Console**: stdout/stderr

Log rotation is handled automatically. Payloads longer than 2000 characters are truncated in logs.

## Troubleshooting

### Serial Device Not Found

1. Check if device is connected:
   ```bash
   ls -l /dev/ttyACM* /dev/ttyUSB*
   ```

2. Check permissions:
   ```bash
   groups  # Should include 'dialout'
   ```

3. Set explicit device:
   ```bash
   export ARDUINO_SERIAL=/dev/ttyACM0
   ```

4. Use mock mode for testing:
   ```bash
   export MOCK_SERIAL=true
   ```

### Database Locked

If you see "database is locked" errors:
- Ensure only one process is accessing the database
- SQLite handles concurrent reads well, but writes should be serialized
- The current implementation uses `check_same_thread=False` for Socket.IO compatibility

### Socket.IO Connection Issues

1. Check CORS configuration matches your frontend URL
2. Verify firewall allows port 5000
3. Check browser console for WebSocket errors
4. Try with `transports: ['websocket']` explicitly

## Development

### Project Structure

```
backend/
├── README.md
├── requirements.txt
├── .env.example
├── server.py              # Main Flask app entrypoint
├── db.py                  # SQLite database helpers
├── models.sql             # Database schema
├── serial_handler.py      # Arduino serial communication
├── api.py                 # REST API blueprint
├── socketio_events.py     # Socket.IO event handlers
├── gunicorn_conf.py       # Production Gunicorn config
├── run.sh                 # Development run script
├── tests/
│   ├── test_endpoints.sh  # curl-based API tests
│   └── socket_test.js     # Node.js Socket.IO test
└── honeypot.log           # Application logs (generated)
```

### Adding New Endpoints

1. Add route to `api.py`:
   ```python
   @api_bp.route('/new-endpoint', methods=['GET'])
   def new_endpoint():
       return jsonify({'success': True, 'data': {}})
   ```

2. Add database helpers to `db.py` if needed

3. Update this README with endpoint documentation

### Adding New Socket Events

1. Add handler to `socketio_events.py`:
   ```python
   @socketio.on('custom_event')
   def handle_custom_event(data):
       # Handle event
       emit('response', {'result': 'ok'})
   ```

2. Register in `register_socketio_events()` function

## Arduino Serial Integration (Honeypot LED + Buzzer)

- Default serial device: `/dev/ttyUSB0`. Override by setting `ARDUINO_SERIAL` env var.
- Baud: `115200`.

Start server:
```bash
export ARDUINO_SERIAL=/dev/ttyUSB0   # optional, default used if not set
python3 server.py
```

Test via curl:

```bash
# simulate attack
curl "http://localhost:5000/honeypot/ping?info=test"
# or use serial helper to send direct commands
python3 tools/send_serial_cmd.py /dev/ttyUSB0 A   # attack
python3 tools/send_serial_cmd.py /dev/ttyUSB0 S   # safe
```

If you see permission errors opening `/dev/ttyUSB0`, add your user to dialout:

```bash
sudo usermod -aG dialout $USER
# then log out / log in or run: newgrp dialout
```

## License

[Your License Here]

## Support

For issues and questions, please open an issue in the project repository.

