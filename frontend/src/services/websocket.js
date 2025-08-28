// Enhanced WebSocket service for real-time updates with cache monitoring
class WebSocketService {
  constructor() {
    this.socket = null;
    this.reconnectAttempts = 0;
    this.maxReconnectAttempts = 5;
    this.reconnectInterval = 5000;
    this.listeners = new Map();
    this.reconnectTimer = null;
    this.isConnecting = false;
    this.lastHeartbeat = null;
  }

  connect() {
    if (this.isConnecting || (this.socket && this.socket.readyState === WebSocket.OPEN)) {
      return;
    }

    this.isConnecting = true;
    const wsUrl = process.env.REACT_APP_WS_URL || 'ws://localhost:8000/ws';
    
    try {
      console.log('🔌 Connecting to WebSocket:', wsUrl);
      this.socket = new WebSocket(wsUrl);

      this.socket.onopen = () => {
        console.log('✅ WebSocket connected');
        this.isConnecting = false;
        this.reconnectAttempts = 0;
        this.lastHeartbeat = Date.now();
        this.emit('connection', { status: 'connected' });
        
        // Send keep-alive ping every 30 seconds
        this.keepAliveInterval = setInterval(() => {
          if (this.socket?.readyState === WebSocket.OPEN) {
            this.socket.send('ping');
            this.lastHeartbeat = Date.now();
          }
        }, 30000);

        // Check for dead connections every 60 seconds
        this.healthCheckInterval = setInterval(() => {
          if (this.lastHeartbeat && Date.now() - this.lastHeartbeat > 90000) {
            console.warn('⚠️ WebSocket appears to be dead, reconnecting...');
            this.disconnect();
            this.attemptReconnect();
          }
        }, 60000);
      };

      this.socket.onclose = (event) => {
        console.log('❌ WebSocket disconnected:', event.reason);
        this.isConnecting = false;
        this.emit('connection', { 
          status: 'disconnected', 
          reason: event.reason,
          code: event.code 
        });
        this.cleanup();
        
        // Don't auto-reconnect if it was a clean close
        if (event.code !== 1000) {
          this.attemptReconnect();
        }
      };

      this.socket.onerror = (error) => {
        console.error('❌ WebSocket connection error:', error);
        this.isConnecting = false;
        this.emit('connection', { 
          status: 'error', 
          error: error.message || 'Connection error' 
        });
      };

      // Handle incoming messages
      this.socket.onmessage = (event) => {
        try {
          if (event.data === 'pong') {
            this.lastHeartbeat = Date.now();
            return;
          }
          
          const message = JSON.parse(event.data);
          this.handleMessage(message);
        } catch (error) {
          console.error('❌ Error parsing WebSocket message:', error, event.data);
        }
      };

    } catch (error) {
      console.error('❌ Failed to create WebSocket connection:', error);
      this.isConnecting = false;
      this.emit('connection', { status: 'error', error: error.message });
    }
  }

  cleanup() {
    if (this.keepAliveInterval) {
      clearInterval(this.keepAliveInterval);
      this.keepAliveInterval = null;
    }
    if (this.healthCheckInterval) {
      clearInterval(this.healthCheckInterval);
      this.healthCheckInterval = null;
    }
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
  }

  attemptReconnect() {
    if (this.reconnectAttempts < this.maxReconnectAttempts && !this.isConnecting) {
      this.reconnectAttempts++;
      console.log(`🔄 Attempting to reconnect... (${this.reconnectAttempts}/${this.maxReconnectAttempts})`);
      
      this.emit('connection', { 
        status: 'reconnecting', 
        attempt: this.reconnectAttempts,
        maxAttempts: this.maxReconnectAttempts
      });
      
      this.reconnectTimer = setTimeout(() => {
        this.connect();
      }, this.reconnectInterval * Math.pow(1.5, this.reconnectAttempts - 1)); // Exponential backoff
    } else if (this.reconnectAttempts >= this.maxReconnectAttempts) {
      console.error('❌ Max reconnection attempts reached');
      this.emit('connection', { 
        status: 'failed', 
        reason: 'Max reconnection attempts reached' 
      });
    }
  }

  disconnect() {
    console.log('🔌 Disconnecting WebSocket...');
    this.cleanup();
    if (this.socket) {
      this.socket.close(1000, 'Manual disconnect');
      this.socket = null;
    }
    this.isConnecting = false;
  }

  handleMessage(message) {
    const { type, symbol, data, timestamp } = message;
    
    // Log message for debugging
    console.log('📨 WebSocket message:', { type, symbol, timestamp });
    
    switch (type) {
      case 'price_update':
        this.emit('priceUpdate', { symbol, data, timestamp });
        break;
        
      case 'analysis_update':
        this.emit('analysisUpdate', { symbol, data, timestamp });
        break;
        
      case 'fundamental_analysis':
        this.emit('fundamentalAnalysis', { symbol, data, timestamp });
        break;
        
      case 'technical_analysis':
        this.emit('technicalAnalysis', { symbol, data, timestamp });
        break;
        
      case 'trading_signals':
        this.emit('tradingSignals', { data, timestamp });
        break;
        
      case 'signals_update':
        this.emit('signalsUpdate', { data, timestamp });
        break;
        
      case 'news_update':
        this.emit('newsUpdate', { data, timestamp });
        break;
        
      case 'system_status':
        this.emit('systemStatus', { data, timestamp });
        break;
        
      case 'cache_stats':
        this.emit('cacheStats', { data, timestamp });
        break;
        
      case 'performance_metrics':
        this.emit('performanceMetrics', { data, timestamp });
        break;
        
      case 'error':
        console.error('🚨 Server error:', data);
        this.emit('serverError', { data, timestamp });
        break;
        
      default:
        console.log('❓ Unknown WebSocket message type:', type, message);
        this.emit('unknownMessage', message);
    }
  }

  // Event listener management
  on(event, callback) {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, new Set());
    }
    this.listeners.get(event).add(callback);

    // Return unsubscribe function
    return () => {
      const eventListeners = this.listeners.get(event);
      if (eventListeners) {
        eventListeners.delete(callback);
        if (eventListeners.size === 0) {
          this.listeners.delete(event);
        }
      }
    };
  }

  emit(event, data) {
    const eventListeners = this.listeners.get(event);
    if (eventListeners) {
      eventListeners.forEach(callback => {
        try {
          callback(data);
        } catch (error) {
          console.error(`❌ Error in WebSocket event listener for ${event}:`, error);
        }
      });
    }
  }

  // Convenience methods for common subscriptions
  subscribeToPriceUpdates(callback) {
    return this.on('priceUpdate', callback);
  }

  subscribeToAnalysisUpdates(callback) {
    return this.on('analysisUpdate', callback);
  }

  subscribeToFundamentalAnalysis(callback) {
    return this.on('fundamentalAnalysis', callback);
  }

  subscribeToTechnicalAnalysis(callback) {
    return this.on('technicalAnalysis', callback);
  }

  subscribeToTradingSignals(callback) {
    return this.on('tradingSignals', callback);
  }

  subscribeToSignals(callback) {
    return this.on('signalsUpdate', callback);
  }

  subscribeToNews(callback) {
    return this.on('newsUpdate', callback);
  }

  subscribeToSystemStatus(callback) {
    return this.on('systemStatus', callback);
  }

  subscribeToCacheStats(callback) {
    return this.on('cacheStats', callback);
  }

  subscribeToPerformanceMetrics(callback) {
    return this.on('performanceMetrics', callback);
  }

  subscribeToConnection(callback) {
    return this.on('connection', callback);
  }

  subscribeToServerErrors(callback) {
    return this.on('serverError', callback);
  }

  // Status checking methods
  isConnected() {
    return this.socket && this.socket.readyState === WebSocket.OPEN;
  }

  getConnectionState() {
    if (!this.socket) return 'disconnected';
    
    switch (this.socket.readyState) {
      case WebSocket.CONNECTING:
        return 'connecting';
      case WebSocket.OPEN:
        return 'connected';
      case WebSocket.CLOSING:
        return 'disconnecting';
      case WebSocket.CLOSED:
        return 'disconnected';
      default:
        return 'unknown';
    }
  }

  getReconnectAttempts() {
    return this.reconnectAttempts;
  }

  getLastHeartbeat() {
    return this.lastHeartbeat;
  }

  // Manual message sending (for testing)
  send(message) {
    if (this.isConnected()) {
      try {
        const messageStr = typeof message === 'string' ? message : JSON.stringify(message);
        this.socket.send(messageStr);
        return true;
      } catch (error) {
        console.error('❌ Error sending WebSocket message:', error);
        return false;
      }
    } else {
      console.warn('⚠️ Cannot send message: WebSocket not connected');
      return false;
    }
  }

  // Force reconnect
  forceReconnect() {
    console.log('🔄 Forcing WebSocket reconnect...');
    this.disconnect();
    this.reconnectAttempts = 0;
    setTimeout(() => this.connect(), 1000);
  }

  // Get detailed status for debugging
  getDetailedStatus() {
    return {
      connected: this.isConnected(),
      connectionState: this.getConnectionState(),
      reconnectAttempts: this.reconnectAttempts,
      lastHeartbeat: this.lastHeartbeat,
      timeSinceHeartbeat: this.lastHeartbeat ? Date.now() - this.lastHeartbeat : null,
      listeners: Array.from(this.listeners.keys()),
      listenerCounts: Object.fromEntries(
        Array.from(this.listeners.entries()).map(([key, set]) => [key, set.size])
      )
    };
  }
}

// Create singleton instance
const webSocketService = new WebSocketService();

// Global error handler for debugging
if (process.env.NODE_ENV === 'development') {
  webSocketService.on('connection', (data) => {
    console.log('🔌 WebSocket connection status:', data);
  });
  
  webSocketService.on('serverError', (data) => {
    console.error('🚨 Server error received:', data);
  });
}

export default webSocketService;
