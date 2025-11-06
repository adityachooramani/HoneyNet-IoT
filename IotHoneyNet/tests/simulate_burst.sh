#!/usr/bin/env bash
# Burst test script to simulate heavy incoming attack events
# Usage: ./tests/simulate_burst.sh [BASE_URL] [COUNT]
# Example: ./tests/simulate_burst.sh http://localhost:5000 40

BASE=${1:-http://localhost:5000}
COUNT=${2:-40}

echo "Simulating burst of $COUNT attacks to $BASE..."
echo "This will send parallel requests to /honeypot/ping"
echo ""

# Send parallel requests
for i in $(seq 1 $COUNT); do
  curl -s -X POST "${BASE}/honeypot/ping?info=burst_${i}" > /dev/null &
done

# Wait for all background jobs to complete
wait

echo "Done! Sent $COUNT requests."
echo "Check your dashboard to see the updates in real-time."

