import WebSocket from 'ws';

const ws = new WebSocket('ws://localhost:8001');

ws.on('open', function open() {
  console.log('✅ Connected to WebSocket server');
  
  // Subscribe to market data
  ws.send(JSON.stringify({
    type: 'subscribe',
    symbol: 'CL=F',
    dataType: 'price'
  }));

  // Subscribe to news
  ws.send(JSON.stringify({
    type: 'subscribe',
    symbol: 'CL=F',
    dataType: 'news'
  }));
});

ws.on('message', function message(data) {
  try {
    const msg = JSON.parse(data.toString());
    console.log('📡 Received:', JSON.stringify(msg, null, 2));
  } catch (error) {
    console.log('📡 Raw message:', data.toString());
  }
});

ws.on('error', function error(err) {
  console.error('❌ WebSocket error:', err.message);
});

ws.on('close', function close() {
  console.log('🔌 WebSocket connection closed');
});

// Keep alive for 30 seconds
setTimeout(() => {
  console.log('🛑 Test complete, closing connection');
  ws.close();
  process.exit(0);
}, 30000);