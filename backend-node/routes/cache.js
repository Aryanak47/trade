import express from 'express';
import logger from '../utils/logger.js';

const router = express.Router();

// Get cache statistics
router.get('/stats', (req, res) => {
  try {
    const stats = req.cacheManager.getCacheInfo();
    
    res.json({
      success: true,
      data: stats
    });

  } catch (error) {
    logger.error('Cache stats error:', error.message);
    res.status(500).json({
      success: false,
      error: 'Failed to get cache stats',
      details: error.message
    });
  }
});

// Clear specific cache
router.delete('/clear', (req, res) => {
  try {
    const { cacheType, symbol, pattern } = req.query;
    
    const result = req.cacheManager.invalidate(cacheType, symbol, pattern);
    
    res.json({
      success: true,
      message: 'Cache cleared successfully',
      data: {
        removedCount: result
      }
    });

  } catch (error) {
    logger.error('Cache clear error:', error.message);
    res.status(500).json({
      success: false,
      error: 'Failed to clear cache',
      details: error.message
    });
  }
});

export default router;