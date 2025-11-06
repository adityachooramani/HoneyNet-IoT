#!/usr/bin/env bash
# Test script for REST API endpoints using curl

BASE_URL="${BASE_URL:-http://localhost:5000}"

echo "Testing IoT Honeypot Backend API"
echo "=================================="
echo ""

# Test health check
echo "1. Testing health endpoint..."
curl -s -X GET "$BASE_URL/health" | jq .
echo ""

# Test stats endpoint
echo "2. Testing GET /api/stats..."
curl -s -X GET "$BASE_URL/api/stats" | jq .
echo ""

# Test attacks endpoint
echo "3. Testing GET /api/attacks?limit=5..."
curl -s -X GET "$BASE_URL/api/attacks?limit=5" | jq .
echo ""

# Test devices endpoint
echo "4. Testing GET /api/devices..."
curl -s -X GET "$BASE_URL/api/devices" | jq .
echo ""

# Test honeypot ping endpoint (simulate attack)
echo "5. Testing POST /honeypot/ping..."
curl -s -X POST "$BASE_URL/honeypot/ping?info=curl_test_attack" | jq .
echo ""

# Test safe endpoint
echo "6. Testing POST /api/safe..."
curl -s -X POST "$BASE_URL/api/safe" | jq .
echo ""

# Test stats again to see if attack was recorded
echo "7. Testing GET /api/stats again (should show increased count)..."
curl -s -X GET "$BASE_URL/api/stats" | jq .
echo ""

echo "Tests completed!"

