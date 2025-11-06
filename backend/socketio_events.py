"""
Socket.IO event handlers for real-time communication.
"""

import logging
from datetime import datetime
from flask_socketio import emit

from db import get_recent_attacks

logger = logging.getLogger(__name__)

def register_socketio_events(socketio, serial_handler):
    """
    Register all Socket.IO event handlers.
    
    Args:
        socketio: Flask-SocketIO instance
        serial_handler: SerialHandler instance for Arduino communication
    """
    
    @socketio.on('connect')
    def handle_connect():
        """Handle client connection - emit status."""
        logger.info("Client connected")
        emit('status', {
            'message': 'Connected',
            'server_time': datetime.utcnow().isoformat() + 'Z'
        })
    
    @socketio.on('disconnect')
    def handle_disconnect():
        """Handle client disconnection."""
        logger.info("Client disconnected")
    
    @socketio.on('request_latest_attacks')
    def handle_request_latest_attacks():
        """Handle request for latest attacks - emit latest_attacks event."""
        try:
            attacks = get_recent_attacks(limit=50)
            emit('latest_attacks', attacks)
            logger.debug(f"Sent {len(attacks)} latest attacks to client")
        except Exception as e:
            logger.error(f"Error handling request_latest_attacks: {e}")
            emit('error', {'message': str(e)})
    
    # Serial message handler is set up in server.py via serial_handler callback

def emit_new_attack(socketio, attack_data):
    """
    Emit new_attack event to all connected clients.
    
    Args:
        socketio: Flask-SocketIO instance
        attack_data: Dictionary with attack information
    """
    try:
        socketio.emit('new_attack', attack_data)
        logger.info(f"Emitted new_attack event for attack from {attack_data.get('source_ip')}")
    except Exception as e:
        logger.error(f"Error emitting new_attack: {e}")

def emit_arduino_msg(socketio, message: str):
    """
    Emit arduino_msg event when Arduino sends a message.
    
    Args:
        socketio: Flask-SocketIO instance
        message: Message string from Arduino
    """
    try:
        socketio.emit('arduino_msg', {'msg': message})
        logger.debug(f"Emitted arduino_msg: {message}")
    except Exception as e:
        logger.error(f"Error emitting arduino_msg: {e}")

