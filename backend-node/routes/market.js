import express from 'express';
import config from '../config/index.js';
import logger from '../utils/logger.js';

const router = express.Router();

// Get current market summary
router.get('/summary', async (req, res) => {
  try {
    // Try to get cached summary first
    const cachedSummary = await req.cacheManager.get('MARKET_SUMMARY');
    
    if (cachedSummary) {
      return res.json({
        success: true,
        data: cachedSummary,
        cached: true
      });
    }

    // Generate fresh summary
    const { default: marketDataService } = await import('../services/marketData.js');
    const summary = await marketDataService.getMarketSummary();
    
    // Cache the result
    await req.cacheManager.set('MARKET_SUMMARY', summary, null, 'api');
    
    res.json({
      success: true,
      data: summary,
      cached: false
    });

  } catch (error) {
    logger.error('Market summary error:', error.message);
    res.status(500).json({
      success: false,
      error: 'Failed to get market summary',
      details: config.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

// Get current price for a symbol
router.get('/price/:symbol', async (req, res) => {
  try {
    const { symbol } = req.params;
    
    if (!config.CONTRACTS[symbol]) {
      return res.status(404).json({
        success: false,
        error: 'Symbol not found',
        supportedSymbols: Object.keys(config.CONTRACTS)
      });
    }

    const { default: marketDataService } = await import('../services/marketData.js');
    const priceData = await marketDataService.getCurrentPrice(symbol);
    
    if (!priceData) {
      return res.status(404).json({
        success: false,
        error: 'Price data not available',
        symbol: symbol
      });
    }

    res.json({
      success: true,
      data: priceData
    });

  } catch (error) {
    logger.error(`Price fetch error for ${req.params.symbol}:`, error.message);
    res.status(500).json({
      success: false,
      error: 'Failed to get price data',
      details: config.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

// Get historical data for a symbol
router.get('/historical/:symbol', async (req, res) => {
  try {
    const { symbol } = req.params;
    const { period = '30d', interval = '1h' } = req.query;
    
    if (!config.CONTRACTS[symbol]) {
      return res.status(404).json({
        success: false,
        error: 'Symbol not found',
        supportedSymbols: Object.keys(config.CONTRACTS)
      });
    }

    // Try cached data first
    const cachedData = await req.cacheManager.getMarketDataWithCache(symbol, interval);
    
    if (cachedData) {
      return res.json({
        success: true,
        data: cachedData,
        cached: true
      });
    }

    // Fetch fresh data if no cache
    const { default: marketDataService } = await import('../services/marketData.js');
    const historicalData = await marketDataService.getHistoricalData(symbol, period, interval);
    
    res.json({
      success: true,
      data: {
        data: historicalData,
        symbol: symbol,
        period: period,
        interval: interval,
        lastUpdated: new Date().toISOString()
      },
      cached: false
    });

  } catch (error) {
    logger.error(`Historical data error for ${req.params.symbol}:`, error.message);
    res.status(500).json({
      success: false,
      error: 'Failed to get historical data',
      details: config.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

// Get multiple quotes at once (GET with query params)
router.get('/quotes', async (req, res) => {
  try {
    const { symbols } = req.query;
    
    if (!symbols) {
      return res.status(400).json({
        success: false,
        error: 'Query parameter "symbols" is required (comma-separated)'
      });
    }

    const symbolArray = symbols.split(',').map(s => s.trim());
    
    // Validate symbols
    const invalidSymbols = symbolArray.filter(symbol => !config.CONTRACTS[symbol]);
    if (invalidSymbols.length > 0) {
      return res.status(400).json({
        success: false,
        error: 'Invalid symbols found',
        invalidSymbols: invalidSymbols,
        supportedSymbols: Object.keys(config.CONTRACTS)
      });
    }

    const { default: marketDataService } = await import('../services/marketData.js');
    const quotes = await marketDataService.getMultipleQuotes(symbolArray);
    
    res.json({
      success: true,
      data: quotes
    });

  } catch (error) {
    logger.error('Multiple quotes error:', error.message);
    res.status(500).json({
      success: false,
      error: 'Failed to get quotes',
      details: config.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

// Get multiple quotes at once (POST with body)
router.post('/quotes', async (req, res) => {
  try {
    const { symbols } = req.body;
    
    if (!symbols || !Array.isArray(symbols)) {
      return res.status(400).json({
        success: false,
        error: 'Request body must contain a "symbols" array'
      });
    }

    // Validate symbols
    const invalidSymbols = symbols.filter(symbol => !config.CONTRACTS[symbol]);
    if (invalidSymbols.length > 0) {
      return res.status(400).json({
        success: false,
        error: 'Invalid symbols found',
        invalidSymbols: invalidSymbols,
        supportedSymbols: Object.keys(config.CONTRACTS)
      });
    }

    const { default: marketDataService } = await import('../services/marketData.js');
    const quotes = await marketDataService.getMultipleQuotes(symbols);
    
    res.json({
      success: true,
      data: quotes
    });

  } catch (error) {
    logger.error('Multiple quotes error:', error.message);
    res.status(500).json({
      success: false,
      error: 'Failed to get quotes',
      details: config.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

// Get supported contracts
router.get('/contracts', (req, res) => {
  res.json({
    success: true,
    data: config.CONTRACTS
  });
});

// Get contract info for a specific symbol
router.get('/contracts/:symbol', (req, res) => {
  const { symbol } = req.params;
  
  if (!config.CONTRACTS[symbol]) {
    return res.status(404).json({
      success: false,
      error: 'Contract not found',
      supportedSymbols: Object.keys(config.CONTRACTS)
    });
  }

  res.json({
    success: true,
    data: {
      symbol: symbol,
      ...config.CONTRACTS[symbol]
    }
  });
});

export default router;