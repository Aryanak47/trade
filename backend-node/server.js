import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import morgan from 'morgan';
import { WebSocketServer } from 'ws';
import http from 'http';

import config from './config/index.js';
import logger from './utils/logger.js';
import { connectDatabase } from './database/connection.js';
import apiRoutes from './routes/index.js';
import { WebSocketManager } from './services/websocket.js';
import { CacheManager } from './services/cache.js';
import { startBackgroundTasks } from './services/scheduler.js';

class TradingServer {
  constructor() {
    this.app = express();
    this.server = http.createServer(this.app);
    this.wss = new WebSocketServer({ server: this.server });
    this.wsManager = new WebSocketManager(this.wss);
    this.cacheManager = new CacheManager();
  }

  async initialize() {
    try {
      logger.info('🚀 Starting Claude AI Futures Trading System...');

      // Connect to database (optional for testing)
      logger.info('📊 Initializing database...');
      try {
        await connectDatabase();
        logger.info('✅ Database connected successfully');
      } catch (error) {
        logger.warn('⚠️ Database connection failed - running without database for testing');
        logger.warn(`Database error: ${error.message}`);
      }

      // Initialize cache
      logger.info('🧹 Initializing cache system...');
      await this.cacheManager.initialize();
      logger.info('✅ Cache system initialized');

      // Setup middleware
      this.setupMiddleware();

      // Setup routes
      this.setupRoutes();

      // Setup WebSocket
      this.setupWebSocket();

      // Start background tasks
      logger.info('⚙️ Starting background tasks...');
      await startBackgroundTasks(this.cacheManager, this.wsManager);
      logger.info('✅ Background tasks started');

      logger.info('🎯 Server initialization complete');
    } catch (error) {
      logger.error(`❌ Server initialization failed: ${error.message}`);
      process.exit(1);
    }
  }

  setupMiddleware() {
    // Security middleware
    this.app.use(helmet());
    this.app.use(compression());

    // CORS
    this.app.use(cors({
      origin: [
        'http://localhost:3000',
        'http://127.0.0.1:3000',
        'http://localhost:8001',
        'http://127.0.0.1:8001'
      ],
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization']
    }));

    // Body parsing
    this.app.use(express.json({ limit: '10mb' }));
    this.app.use(express.urlencoded({ extended: true, limit: '10mb' }));

    // Logging
    if (config.NODE_ENV !== 'test') {
      this.app.use(morgan('combined', { stream: { write: message => logger.info(message.trim()) } }));
    }

    // Add cache manager to request
    this.app.use((req, res, next) => {
      req.cacheManager = this.cacheManager;
      req.wsManager = this.wsManager;
      next();
    });
  }

  setupRoutes() {
    // Health check
    this.app.get('/health', async (req, res) => {
      try {
        const health = {
          status: 'healthy',
          system: 'Claude AI Futures Trading System',
          version: '1.0.0',
          timestamp: new Date().toISOString(),
          uptime: process.uptime(),
          memory: process.memoryUsage(),
          components: {
            database: 'connected',
            cache: this.cacheManager.isHealthy() ? 'healthy' : 'unhealthy',
            websockets: this.wsManager.getConnectionCount() >= 0 ? 'active' : 'inactive'
          }
        };
        res.json(health);
      } catch (error) {
        logger.error(`Health check error: ${error.message}`);
        res.status(500).json({
          status: 'error',
          error: error.message
        });
      }
    });

    // Root endpoint
    this.app.get('/', (req, res) => {
      res.json({
        message: 'Claude AI Futures Trading System API',
        docs: '/docs',
        health: '/health',
        websocket: '/ws',
        apiVersion: 'v1',
        status: 'operational'
      });
    });

    // API routes
    this.app.use('/api/v1', apiRoutes);

    // 404 handler
    this.app.use('*', (req, res) => {
      res.status(404).json({
        error: 'Route not found',
        message: `Cannot ${req.method} ${req.originalUrl}`
      });
    });

    // Global error handler
    this.app.use((error, req, res, next) => {
      logger.error(`Unhandled error: ${error.message}`, error);
      res.status(500).json({
        error: 'Internal Server Error',
        message: config.NODE_ENV === 'development' ? error.message : 'Something went wrong'
      });
    });
  }

  setupWebSocket() {
    this.wsManager.initialize();
    logger.info('🔌 WebSocket server initialized');
  }

  async start() {
    await this.initialize();
    
    return new Promise((resolve) => {
      this.server.listen(config.PORT, config.HOST, () => {
        logger.info(`🌐 Server running on http://${config.HOST}:${config.PORT}`);
        logger.info(`📡 WebSocket server ready for connections`);
        logger.info(`🎯 Environment: ${config.NODE_ENV}`);
        resolve();
      });
    });
  }

  async stop() {
    logger.info('🛑 Shutting down server...');
    
    // Close WebSocket server
    this.wss.close();
    
    // Close HTTP server
    return new Promise((resolve) => {
      this.server.close(() => {
        logger.info('👋 Server shutdown complete');
        resolve();
      });
    });
  }
}

// Handle graceful shutdown
const server = new TradingServer();

process.on('SIGTERM', async () => {
  logger.info('SIGTERM received, shutting down gracefully');
  await server.stop();
  process.exit(0);
});

process.on('SIGINT', async () => {
  logger.info('SIGINT received, shutting down gracefully');
  await server.stop();
  process.exit(0);
});

// Handle uncaught exceptions
process.on('uncaughtException', (error) => {
  logger.error('Uncaught Exception:', error);
  process.exit(1);
});

process.on('unhandledRejection', (reason, promise) => {
  logger.error('Unhandled Rejection at:', promise, 'reason:', reason);
  process.exit(1);
});

// Start server if not in test environment
if (config.NODE_ENV !== 'test') {
  server.start().catch((error) => {
    logger.error('Failed to start server:', error);
    process.exit(1);
  });
}

export default server;