"""
REST API endpoints blueprint for IoT Honeypot backend.
"""

from flask import Blueprint, request, jsonify
from datetime import datetime
import logging
import os
import requests
from typing import Dict, Any

from db import insert_attack, get_recent_attacks, get_stats, get_devices, get_attack_by_id

logger = logging.getLogger(__name__)

api_bp = Blueprint('api', __name__, url_prefix='/api')

# GeoIP configuration
ENABLE_GEOIP = os.environ.get('ENABLE_GEOIP', 'false').lower() == 'true'
GEOIP_TIMEOUT = 2  # seconds

def enrich_ip_geoip(source_ip: str) -> Dict[str, Any]:
    """
    Enrich IP address with GeoIP data from ip-api.com.
    Returns dict with country, country_code, isp.
    """
    if not ENABLE_GEOIP:
        return {}
    
    try:
        url = f"http://ip-api.com/json/{source_ip}?fields=status,country,countryCode,isp"
        response = requests.get(url, timeout=GEOIP_TIMEOUT)
        if response.status_code == 200:
            data = response.json()
            if data.get('status') == 'success':
                return {
                    'country': data.get('country', ''),
                    'country_code': data.get('countryCode', ''),
                    'isp': data.get('isp', '')
                }
    except Exception as e:
        logger.warning(f"GeoIP enrichment failed for {source_ip}: {e}")
    
    return {}

def get_source_ip() -> str:
    """Extract source IP from request, handling X-Forwarded-For header."""
    if request.headers.get('X-Forwarded-For'):
        # X-Forwarded-For can contain multiple IPs, take the first one
        ip = request.headers.get('X-Forwarded-For').split(',')[0].strip()
    else:
        ip = request.remote_addr
    
    return ip

@api_bp.route('/stats', methods=['GET'])
def get_stats_endpoint():
    """GET /api/stats - Return aggregated statistics."""
    try:
        stats = get_stats()
        return jsonify({
            'success': True,
            'data': stats
        }), 200
    except Exception as e:
        logger.error(f"Error getting stats: {e}")
        return jsonify({
            'success': False,
            'error': str(e)
        }), 500

@api_bp.route('/attacks', methods=['GET'])
def get_attacks_endpoint():
    """GET /api/attacks?limit=50 - Return recent attacks."""
    try:
        limit = request.args.get('limit', 50, type=int)
        if limit < 1 or limit > 1000:
            limit = 50
        
        attacks = get_recent_attacks(limit=limit)
        return jsonify({
            'success': True,
            'data': attacks
        }), 200
    except Exception as e:
        logger.error(f"Error getting attacks: {e}")
        return jsonify({
            'success': False,
            'error': str(e)
        }), 500

@api_bp.route('/devices', methods=['GET'])
def get_devices_endpoint():
    """GET /api/devices - Return device registry."""
    try:
        devices = get_devices()
        return jsonify({
            'success': True,
            'data': devices
        }), 200
    except Exception as e:
        logger.error(f"Error getting devices: {e}")
        return jsonify({
            'success': False,
            'error': str(e)
        }), 500

@api_bp.route('/safe', methods=['POST'])
def mark_safe_endpoint():
    """
    POST /api/safe - Mark safe, instruct Arduino to show SAFE.
    This endpoint writes 'S\n' to serial device.
    """
    from flask import current_app
    
    try:
        # Get serial_handler from app context
        serial_handler = current_app.config.get('serial_handler')
        
        if serial_handler and serial_handler.is_open:
            serial_handler.write(b'S\n')
            logger.info("Safe command sent to Arduino")
        else:
            logger.warning("Serial not available, cannot send safe command")
        
        return jsonify({
            'success': True
        }), 200
    except Exception as e:
        logger.error(f"Error marking safe: {e}")
        return jsonify({
            'success': False,
            'error': str(e)
        }), 500

