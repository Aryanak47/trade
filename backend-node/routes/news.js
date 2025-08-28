import express from 'express';
import config from '../config/index.js';
import logger from '../utils/logger.js';

const router = express.Router();

// Get recent news
router.get('/', async (req, res) => {
  try {
    const { limit = 50, hours = 24 } = req.query;
    
    const { default: newsService } = await import('../services/news.js');
    const newsData = await newsService.getRecentNews(parseInt(limit), parseInt(hours));
    
    res.json({
      success: true,
      data: {
        articles: newsData,
        summary: {
          totalArticles: newsData.length,
          timeframe: `${hours} hours`,
          lastUpdated: new Date().toISOString()
        }
      }
    });

  } catch (error) {
    logger.error('Recent news error:', error.message);
    res.status(500).json({
      success: false,
      error: 'Failed to get recent news',
      details: config.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

// Get news for specific symbol
router.get('/symbol/:symbol', async (req, res) => {
  try {
    const { symbol } = req.params;
    const { days = 1 } = req.query;
    
    if (!config.CONTRACTS[symbol]) {
      return res.status(404).json({
        success: false,
        error: 'Symbol not found',
        supportedSymbols: Object.keys(config.CONTRACTS)
      });
    }

    const { default: newsService } = await import('../services/news.js');
    const newsData = await newsService.getMarketNews(symbol, parseInt(days));
    
    res.json({
      success: true,
      data: newsData
    });

  } catch (error) {
    logger.error(`News error for ${req.params.symbol}:`, error.message);
    res.status(500).json({
      success: false,
      error: 'Failed to get symbol news',
      details: config.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

// Refresh news data
router.post('/refresh', async (req, res) => {
  try {
    const { default: newsService } = await import('../services/news.js');
    const newsData = await newsService.fetchAllNews();
    
    res.json({
      success: true,
      message: 'News data refreshed successfully',
      data: newsData.summary
    });

  } catch (error) {
    logger.error('News refresh error:', error.message);
    res.status(500).json({
      success: false,
      error: 'Failed to refresh news data',
      details: config.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

export default router;