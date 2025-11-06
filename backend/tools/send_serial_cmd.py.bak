#!/usr/bin/env python3
# tools/send_serial_cmd.py
# Usage: python3 tools/send_serial_cmd.py /dev/ttyUSB0 A
import sys
import time
import serial

def main():
    if len(sys.argv) < 3:
        print("Usage: send_serial_cmd.py <serial_device> <CMD (single char A/S/T)>")
        sys.exit(1)
    dev = sys.argv[1]
    cmd = sys.argv[2][0].upper()
    baud = 115200
    try:
        s = serial.Serial(dev, baud, timeout=1)
        time.sleep(0.1)
        s.write((cmd + "\n").encode())
        print("Sent", cmd, "to", dev)
        s.close()
    except Exception as e:
        print("Failed to open/write serial:", e)
        sys.exit(2)

if __name__ == "__main__":
    main()

