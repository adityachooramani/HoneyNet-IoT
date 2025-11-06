#!/usr/bin/env bash
set -e
DEV=/dev/ttyUSB0
echo "This will attempt to gracefully stop processes holding "
echo "Listing holders:" && sudo lsof "" || true
read -p "Proceed to send SIGTERM to holders? (y/N) " ans
if [[ "" =~ ^[Yy]$ ]]; then
  sudo lsof -t "" | xargs -r -n1 sudo kill -TERM || true
  sleep 1
  echo "Remaining holders:" && sudo lsof "" || true
  read -p "Escalate to SIGKILL if any remain? (y/N) " ans2
  if [[ "" =~ ^[Yy]$ ]]; then
    sudo lsof -t "" | xargs -r -n1 sudo kill -9 || true
  fi
fi
echo "Done."
