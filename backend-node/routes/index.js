import express from 'express';
import marketRoutes from './market.js';
import analysisRoutes from './analysis.js';
import newsRoutes from './news.js';
import cacheRoutes from './cache.js';
import systemRoutes from './system.js';

const router = express.Router();

// Mount route modules
router.use('/market', marketRoutes);
router.use('/analysis', analysisRoutes);
router.use('/news', newsRoutes);
router.use('/cache', cacheRoutes);
router.use('/system', systemRoutes);

// API Info endpoint
router.get('/', (req, res) => {
  res.json({
    message: 'Claude AI Futures Trading System API v1',
    version: '1.0.0',
    endpoints: {
      market: '/api/v1/market',
      analysis: '/api/v1/analysis',
      news: '/api/v1/news',
      cache: '/api/v1/cache',
      system: '/api/v1/system'
    },
    documentation: '/docs',
    websocket: '/ws',
    timestamp: new Date().toISOString()
  });
});

export default router;