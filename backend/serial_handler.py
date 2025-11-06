"""
Serial communication handler for Arduino integration.
Supports auto-detection, mock mode, and background reading thread.
"""

import serial
import serial.tools.list_ports
import threading
import time
import os
import logging
from typing import Optional, Callable

logger = logging.getLogger(__name__)

class SerialHandler:
    """Handles serial communication with Arduino device."""
    
    def __init__(self, baud_rate: int = 115200):
        self.baud_rate = baud_rate
        self.ser: Optional[serial.Serial] = None
        self.device_path: Optional[str] = None
        self.is_open = False
        self.read_thread: Optional[threading.Thread] = None
        self.read_callback: Optional[Callable[[str], None]] = None
        self.should_stop = False
        self.is_mock = os.environ.get('MOCK_SERIAL', 'false').lower() == 'true'
        
        if self.is_mock:
            logger.info("Serial handler running in MOCK mode (no hardware required)")
    
    def _find_arduino_serial(self) -> Optional[str]:
        """Auto-detect Arduino-like serial device."""
        ports = list(serial.tools.list_ports.comports())
        for port in ports:
            description = port.description or ''
            device = port.device or ''
            
            # Check if description contains 'Arduino'
            if 'Arduino' in description:
                logger.info(f"Auto-detected Arduino device: {device} ({description})")
                return device
            
            # Check if device matches common patterns
            if device.startswith('/dev/ttyACM') or device.startswith('/dev/ttyUSB'):
                logger.info(f"Auto-detected serial device: {device} ({description})")
                return device
        
        return None
    
    def open(self) -> bool:
        """
        Open serial connection. Returns True if successful.
        
        In mock mode, simulates successful connection.
        """
        if self.is_mock:
            self.is_open = True
            logger.info("Mock serial opened (simulated)")
            return True
        
        # Check for explicit device path
        device = os.environ.get('ARDUINO_SERIAL')
        
        # Auto-detect if not specified
        if not device:
            device = self._find_arduino_serial()
        
        if not device:
            logger.warning("No serial device found. Set ARDUINO_SERIAL env var or plug Arduino.")
            return False
        
        try:
            self.ser = serial.Serial(device, self.baud_rate, timeout=1)
            self.device_path = device
            self.is_open = True
            logger.info(f"Opened serial device: {device} at {self.baud_rate} baud")
            return True
        except Exception as e:
            logger.error(f"Failed to open serial device {device}: {e}")
            self.is_open = False
            return False
    
    def write(self, cmd: bytes) -> bool:
        """
        Write command to serial device. Returns True if successful.
        
        In mock mode, simulates write and triggers mock ACK after delay.
        """
        if not self.is_open:
            logger.warning("Serial not open, cannot write")
            return False
        
        if self.is_mock:
            # Simulate write and trigger mock ACK
            logger.info(f"Mock serial write: {cmd.decode('utf-8', errors='ignore').strip()}")
            # Simulate Arduino ACK after delay
            if cmd.strip() == b'A':
                threading.Timer(0.3, self._mock_ack_attack).start()
            elif cmd.strip() == b'S':
                threading.Timer(0.3, self._mock_ack_safe).start()
            return True
        
        try:
            if self.ser and self.ser.is_open:
                self.ser.write(cmd)
                logger.debug(f"Serial write: {cmd.decode('utf-8', errors='ignore').strip()}")
                return True
            return False
        except Exception as e:
            logger.error(f"Serial write failed: {e}")
            return False
    
    def _mock_ack_attack(self):
        """Simulate Arduino ACK for attack command."""
        if self.read_callback:
            self.read_callback("ACK_ATTACK")
    
    def _mock_ack_safe(self):
        """Simulate Arduino ACK for safe command."""
        if self.read_callback:
            self.read_callback("ACK_SAFE")
    
    def read_loop(self, callback: Callable[[str], None]):
        """
        Start background thread that reads lines from serial and invokes callback.
        
        Args:
            callback: Function to call with each received line
        """
        self.read_callback = callback
        self.should_stop = False
        
        if self.is_mock:
            # In mock mode, just log that read loop is active
            logger.info("Mock serial read loop started (simulated)")
            return
        
        if not self.is_open or not self.ser:
            logger.warning("Serial not open, cannot start read loop")
            return
        
        def read_thread_func():
            while not self.should_stop:
                if self.ser and self.ser.is_open:
                    try:
                        line = self.ser.readline().decode('utf-8', errors='ignore').strip()
                        if line:
                            logger.debug(f"[ARDUINO] {line}")
                            if callback:
                                callback(line)
                    except Exception as e:
                        logger.error(f"Serial read error: {e}")
                        time.sleep(1)
                else:
                    time.sleep(2)
        
        self.read_thread = threading.Thread(target=read_thread_func, daemon=True)
        self.read_thread.start()
        logger.info("Serial read loop started")
    
    def close(self):
        """Close serial connection and stop read thread."""
        self.should_stop = True
        self.is_open = False
        
        if self.is_mock:
            logger.info("Mock serial closed")
            return
        
        if self.read_thread:
            # Wait a bit for thread to finish
            self.read_thread.join(timeout=2.0)
        
        if self.ser and self.ser.is_open:
            try:
                self.ser.close()
                logger.info(f"Closed serial device: {self.device_path}")
            except Exception as e:
                logger.error(f"Error closing serial: {e}")
        
        self.ser = None
        self.device_path = None

