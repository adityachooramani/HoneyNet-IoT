#!/usr/bin/env bash
# Development run script for IoT Honeypot backend

set -e

echo "Setting up Python virtual environment..."

# Create virtual environment if it doesn't exist
if [ ! -d ".venv" ]; then
    python3 -m venv .venv
fi

# Activate virtual environment
source .venv/bin/activate

# Install dependencies
echo "Installing dependencies..."
pip install --upgrade pip
pip install -r requirements.txt

# Set environment variables for development
export FLASK_ENV=development
export FLASK_APP=server.py

# Load .env file if it exists
if [ -f .env ]; then
    echo "Loading .env file..."
    export $(cat .env | grep -v '^#' | xargs)
fi

# Run the server
echo "Starting Flask server..."
python server.py

