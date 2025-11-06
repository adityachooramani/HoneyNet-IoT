// socket_test.js
// Small Node.js Socket.IO client to test real-time events
// Usage: node socket_test.js

const io = require('socket.io-client');

const socketUrl = process.env.SOCKET_URL || 'http://localhost:5000';
console.log(`Connecting to ${socketUrl}...`);

const socket = io(socketUrl, {
  transports: ['websocket', 'polling']
});

socket.on('connect', () => {
  console.log('✓ Connected to server');
  console.log('Requesting latest attacks...');
  socket.emit('request_latest_attacks');
});

socket.on('status', (data) => {
  console.log('✓ Status received:', data);
});

socket.on('latest_attacks', (data) => {
  console.log(`✓ Latest attacks received: ${data.length} attacks`);
  if (data.length > 0) {
    console.log('Sample attack:', JSON.stringify(data[0], null, 2));
  }
  // Wait a bit for new_attack events, then exit
  setTimeout(() => {
    console.log('Test completed. Exiting...');
    process.exit(0);
  }, 5000);
});

socket.on('new_attack', (attack) => {
  console.log('✓ NEW_ATTACK event received:', {
    id: attack.id,
    source_ip: attack.source_ip,
    timestamp: attack.timestamp,
    path: attack.path
  });
});

socket.on('arduino_msg', (data) => {
  console.log('✓ ARDUINO_MSG received:', data.msg);
});

socket.on('error', (error) => {
  console.error('✗ Socket error:', error);
});

socket.on('disconnect', () => {
  console.log('✗ Disconnected from server');
});

socket.on('connect_error', (error) => {
  console.error('✗ Connection error:', error.message);
  process.exit(1);
});

// Timeout after 10 seconds
setTimeout(() => {
  console.log('Timeout reached. Exiting...');
  process.exit(0);
}, 10000);

