import { WebSocketServer } from 'ws';
import logger from '../utils/logger.js';

class WebSocketManager {
  constructor(wss = null) {
    this.wss = wss;
    this.clients = new Set();
    this.isInitialized = false;
  }

  initialize() {
    if (!this.wss) {
      logger.warn('WebSocket server not provided to WebSocketManager');
      return;
    }

    this.wss.on('connection', (ws, request) => {
      this.handleConnection(ws, request);
    });

    this.isInitialized = true;
    logger.info('🔌 WebSocket manager initialized');
  }

  handleConnection(ws, request) {
    const clientId = this.generateClientId();
    ws.clientId = clientId;
    
    this.clients.add(ws);
    logger.info(`📡 New WebSocket connection: ${clientId} (${this.clients.size} total)`);

    // Send welcome message
    this.sendToClient(ws, {
      type: 'connection',
      message: 'Connected to Claude AI Trading System',
      clientId: clientId,
      timestamp: new Date().toISOString()
    });

    // Handle messages
    ws.on('message', (data) => {
      try {
        const message = JSON.parse(data.toString());
        this.handleMessage(ws, message);
      } catch (error) {
        logger.error(`Invalid WebSocket message from ${clientId}:`, error.message);
        this.sendError(ws, 'Invalid message format');
      }
    });

    // Handle close
    ws.on('close', () => {
      this.clients.delete(ws);
      logger.info(`📡 WebSocket disconnected: ${clientId} (${this.clients.size} remaining)`);
    });

    // Handle errors
    ws.on('error', (error) => {
      logger.error(`WebSocket error for ${clientId}:`, error.message);
      this.clients.delete(ws);
    });
  }

  handleMessage(ws, message) {
    logger.debug(`WebSocket message from ${ws.clientId}:`, message);

    switch (message.type) {
      case 'ping':
        this.sendToClient(ws, { type: 'pong', timestamp: new Date().toISOString() });
        break;

      case 'subscribe':
        this.handleSubscribe(ws, message);
        break;

      case 'unsubscribe':
        this.handleUnsubscribe(ws, message);
        break;

      default:
        logger.warn(`Unknown WebSocket message type: ${message.type}`);
        this.sendError(ws, `Unknown message type: ${message.type}`);
    }
  }

  handleSubscribe(ws, message) {
    const { symbol, dataType } = message;
    
    if (!symbol || !dataType) {
      this.sendError(ws, 'Subscribe message must include symbol and dataType');
      return;
    }

    // Initialize subscriptions if not exists
    if (!ws.subscriptions) {
      ws.subscriptions = new Set();
    }

    const subscriptionKey = `${symbol}:${dataType}`;
    ws.subscriptions.add(subscriptionKey);

    logger.info(`📺 Client ${ws.clientId} subscribed to ${subscriptionKey}`);
    
    this.sendToClient(ws, {
      type: 'subscribed',
      symbol: symbol,
      dataType: dataType,
      message: `Subscribed to ${symbol} ${dataType}`,
      timestamp: new Date().toISOString()
    });
  }

  handleUnsubscribe(ws, message) {
    const { symbol, dataType } = message;
    
    if (!ws.subscriptions) {
      return;
    }

    const subscriptionKey = `${symbol}:${dataType}`;
    ws.subscriptions.delete(subscriptionKey);

    logger.info(`📺 Client ${ws.clientId} unsubscribed from ${subscriptionKey}`);
    
    this.sendToClient(ws, {
      type: 'unsubscribed',
      symbol: symbol,
      dataType: dataType,
      message: `Unsubscribed from ${symbol} ${dataType}`,
      timestamp: new Date().toISOString()
    });
  }

  sendToClient(ws, data) {
    if (ws.readyState === ws.OPEN) {
      try {
        ws.send(JSON.stringify(data));
      } catch (error) {
        logger.error(`Error sending message to client ${ws.clientId}:`, error.message);
      }
    }
  }

  sendError(ws, errorMessage) {
    this.sendToClient(ws, {
      type: 'error',
      error: errorMessage,
      timestamp: new Date().toISOString()
    });
  }

  broadcast(data, filter = null) {
    const message = JSON.stringify(data);
    let sentCount = 0;

    for (const client of this.clients) {
      if (client.readyState === client.OPEN) {
        // Apply filter if provided
        if (filter && !filter(client)) {
          continue;
        }

        try {
          client.send(message);
          sentCount++;
        } catch (error) {
          logger.error(`Error broadcasting to client ${client.clientId}:`, error.message);
          this.clients.delete(client);
        }
      } else {
        // Remove closed connections
        this.clients.delete(client);
      }
    }

    logger.debug(`📡 Broadcasted message to ${sentCount} clients`);
    return sentCount;
  }

  broadcastPriceUpdate(symbol, priceData) {
    return this.broadcast({
      type: 'price_update',
      symbol: symbol,
      data: priceData,
      timestamp: new Date().toISOString()
    }, (client) => {
      return client.subscriptions && 
             (client.subscriptions.has(`${symbol}:price`) || 
              client.subscriptions.has(`all:price`));
    });
  }

  broadcastAnalysisUpdate(symbol, analysisData) {
    return this.broadcast({
      type: 'analysis_update',
      symbol: symbol,
      data: analysisData,
      timestamp: new Date().toISOString()
    }, (client) => {
      return client.subscriptions && 
             (client.subscriptions.has(`${symbol}:analysis`) || 
              client.subscriptions.has(`all:analysis`));
    });
  }

  broadcastNewsUpdate(newsData) {
    return this.broadcast({
      type: 'news_update',
      data: newsData,
      timestamp: new Date().toISOString()
    }, (client) => {
      return client.subscriptions && 
             (client.subscriptions.has('all:news') ||
              newsData.symbols?.some(symbol => 
                client.subscriptions.has(`${symbol}:news`)
              ));
    });
  }

  broadcastMarketSummary(summaryData) {
    return this.broadcast({
      type: 'market_summary',
      data: summaryData,
      timestamp: new Date().toISOString()
    });
  }

  generateClientId() {
    return `client_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  getConnectionCount() {
    return this.clients.size;
  }

  getClientSubscriptions() {
    const subscriptions = {};
    
    for (const client of this.clients) {
      if (client.subscriptions) {
        subscriptions[client.clientId] = Array.from(client.subscriptions);
      }
    }
    
    return subscriptions;
  }

  closeAllConnections() {
    for (const client of this.clients) {
      try {
        client.close(1000, 'Server shutdown');
      } catch (error) {
        logger.error(`Error closing client connection:`, error.message);
      }
    }
    
    this.clients.clear();
    logger.info('🔌 All WebSocket connections closed');
  }

  isHealthy() {
    return this.isInitialized;
  }
}

export { WebSocketManager };