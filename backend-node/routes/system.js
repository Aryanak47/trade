import express from 'express';
import config from '../config/index.js';
import logger from '../utils/logger.js';
import { getTaskStatus } from '../services/scheduler.js';

const router = express.Router();

// Get system status
router.get('/status', async (req, res) => {
  try {
    // Get cached health data
    const healthData = await req.cacheManager.get('SYSTEM_HEALTH');
    
    const status = {
      system: 'Claude AI Futures Trading System',
      version: '1.0.0',
      environment: config.NODE_ENV,
      uptime: process.uptime(),
      timestamp: new Date().toISOString(),
      memory: process.memoryUsage(),
      connections: req.wsManager ? req.wsManager.getConnectionCount() : 0,
      cache: req.cacheManager.getCacheInfo(),
      tasks: getTaskStatus(),
      cached: !!healthData
    };

    if (healthData) {
      status.historical = healthData;
    }

    res.json({
      success: true,
      data: status
    });

  } catch (error) {
    logger.error('System status error:', error.message);
    res.status(500).json({
      success: false,
      error: 'Failed to get system status',
      details: error.message
    });
  }
});

// Get configuration info
router.get('/config', (req, res) => {
  try {
    // Only return safe config values
    const safeConfig = {
      host: config.HOST,
      port: config.PORT,
      environment: config.NODE_ENV,
      logLevel: config.LOG_LEVEL,
      updateIntervals: {
        priceUpdate: config.PRICE_UPDATE_INTERVAL,
        newsUpdate: config.NEWS_UPDATE_INTERVAL,
        claudeAnalysis: config.CLAUDE_ANALYSIS_INTERVAL,
        economicCalendar: config.ECONOMIC_CALENDAR_INTERVAL
      },
      supportedContracts: Object.keys(config.CONTRACTS),
      technicalConfig: config.TECHNICAL_CONFIG,
      riskManagement: config.RISK_MANAGEMENT,
      cacheSettings: config.CACHE
    };

    res.json({
      success: true,
      data: safeConfig
    });

  } catch (error) {
    logger.error('Config info error:', error.message);
    res.status(500).json({
      success: false,
      error: 'Failed to get configuration',
      details: error.message
    });
  }
});

export default router;