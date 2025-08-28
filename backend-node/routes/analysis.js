import express from 'express';
import config from '../config/index.js';
import logger from '../utils/logger.js';

const router = express.Router();

// Get Claude analysis for a symbol
router.get('/claude/:symbol', async (req, res) => {
  try {
    const { symbol } = req.params;
    const { force = false } = req.query;
    
    if (!config.CONTRACTS[symbol]) {
      return res.status(404).json({
        success: false,
        error: 'Symbol not found',
        supportedSymbols: Object.keys(config.CONTRACTS)
      });
    }

    // Force refresh if requested
    if (force === 'true') {
      await req.cacheManager.invalidate('CLAUDE_ANALYSIS', symbol);
    }

    const analysis = await req.cacheManager.getClaudeAnalysisWithCache(symbol);
    
    if (analysis.error) {
      return res.status(500).json({
        success: false,
        error: 'Analysis generation failed',
        details: analysis.error
      });
    }

    res.json({
      success: true,
      data: analysis
    });

  } catch (error) {
    logger.error(`Claude analysis error for ${req.params.symbol}:`, error.message);
    res.status(500).json({
      success: false,
      error: 'Failed to get Claude analysis',
      details: config.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

// Get analysis history for a symbol
router.get('/claude/:symbol/history', async (req, res) => {
  try {
    const { symbol } = req.params;
    const { limit = 10 } = req.query;
    
    if (!config.CONTRACTS[symbol]) {
      return res.status(404).json({
        success: false,
        error: 'Symbol not found',
        supportedSymbols: Object.keys(config.CONTRACTS)
      });
    }

    const { default: claudeService } = await import('../services/claude.js');
    const history = await claudeService.getAnalysisHistory(symbol, parseInt(limit));
    
    res.json({
      success: true,
      data: history
    });

  } catch (error) {
    logger.error(`Analysis history error for ${req.params.symbol}:`, error.message);
    res.status(500).json({
      success: false,
      error: 'Failed to get analysis history',
      details: config.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

// Resolve conflict between fundamental and technical analysis
router.post('/resolve-conflict', async (req, res) => {
  try {
    const { symbol, fundamentalBias, technicalSignal } = req.body;
    
    if (!symbol || !fundamentalBias || !technicalSignal) {
      return res.status(400).json({
        success: false,
        error: 'Missing required fields: symbol, fundamentalBias, technicalSignal'
      });
    }

    if (!config.CONTRACTS[symbol]) {
      return res.status(404).json({
        success: false,
        error: 'Symbol not found',
        supportedSymbols: Object.keys(config.CONTRACTS)
      });
    }

    // Get current market data
    const { default: marketDataService } = await import('../services/marketData.js');
    const marketData = await marketDataService.getCurrentPrice(symbol);

    const { default: claudeService } = await import('../services/claude.js');
    const resolution = await claudeService.resolveConflict(
      symbol,
      fundamentalBias,
      technicalSignal,
      marketData
    );

    res.json({
      success: true,
      data: resolution
    });

  } catch (error) {
    logger.error('Conflict resolution error:', error.message);
    res.status(500).json({
      success: false,
      error: 'Failed to resolve conflict',
      details: config.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

// Test Claude API connection
router.get('/claude/test', async (req, res) => {
  try {
    const { default: claudeService } = await import('../services/claude.js');
    const testResult = await claudeService.testConnection();
    
    res.json({
      success: true,
      data: testResult
    });

  } catch (error) {
    logger.error('Claude API test error:', error.message);
    res.status(500).json({
      success: false,
      error: 'Claude API test failed',
      details: error.message
    });
  }
});

// Get cached analysis if valid (fast response)
router.get('/claude/:symbol/cached', async (req, res) => {
  try {
    const { symbol } = req.params;
    const { max_age = 15 } = req.query; // Default 15 minutes
    
    if (!config.CONTRACTS[symbol]) {
      return res.status(404).json({
        success: false,
        error: 'Symbol not found',
        supportedSymbols: Object.keys(config.CONTRACTS)
      });
    }

    const { default: claudeService } = await import('../services/claude.js');
    const cachedAnalysis = await claudeService.getCachedAnalysisIfValid(symbol, parseInt(max_age));
    
    if (cachedAnalysis) {
      res.json({
        success: true,
        data: cachedAnalysis,
        cached: true,
        age_minutes: Math.floor((Date.now() - new Date(cachedAnalysis.timestamp).getTime()) / 60000)
      });
    } else {
      res.json({
        success: false,
        error: 'No valid cached analysis found',
        message: `Analysis for ${symbol} is either missing or older than ${max_age} minutes`,
        needs_refresh: true
      });
    }

  } catch (error) {
    logger.error(`Cached analysis error for ${req.params.symbol}:`, error.message);
    res.status(500).json({
      success: false,
      error: 'Failed to get cached analysis',
      details: config.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

// Generate fresh analysis with real data
router.post('/claude/:symbol/generate', async (req, res) => {
  try {
    const { symbol } = req.params;
    
    if (!config.CONTRACTS[symbol]) {
      return res.status(404).json({
        success: false,
        error: 'Symbol not found',
        supportedSymbols: Object.keys(config.CONTRACTS)
      });
    }

    // Clear existing cache to force fresh analysis
    await req.cacheManager.invalidate('CLAUDE_ANALYSIS', symbol);

    // Get fresh market data
    const { default: marketDataService } = await import('../services/marketData.js');
    const marketData = await marketDataService.getCurrentPrice(symbol);
    const historicalData = await marketDataService.getHistoricalData(symbol, '7d', '1d');

    // Get fresh news data
    const { default: newsService } = await import('../services/news.js');
    const newsData = await newsService.getMarketNews(symbol, 1);

    // Generate Claude analysis with real data
    const { default: claudeService } = await import('../services/claude.js');
    const analysis = await claudeService.generateAnalysis(
      symbol,
      marketData, // Current price data
      newsData.articles?.slice(0, 10), // Recent news articles
      { // Economic context (simplified)
        marketCondition: marketData?.changePercent > 0 ? 'positive' : 'negative',
        volatility: historicalData?.length > 0 ? 'moderate' : 'unknown',
        dataAvailable: true
      }
    );

    res.json({
      success: true,
      data: analysis,
      metadata: {
        marketDataPoints: historicalData?.length || 0,
        newsArticles: newsData.articles?.length || 0,
        generatedAt: new Date().toISOString(),
        cached: false
      }
    });

  } catch (error) {
    logger.error(`Claude analysis generation error for ${req.params.symbol}:`, error.message);
    res.status(500).json({
      success: false,
      error: 'Failed to generate Claude analysis',
      details: config.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

// Generate enhanced analysis with web search
router.post('/claude/:symbol/enhanced', async (req, res) => {
  try {
    const { symbol } = req.params;
    const { useWebSearch = true } = req.body;
    
    if (!config.CONTRACTS[symbol]) {
      return res.status(404).json({
        success: false,
        error: 'Symbol not found',
        supportedSymbols: Object.keys(config.CONTRACTS)
      });
    }

    // Clear existing cache to force fresh analysis
    await req.cacheManager.invalidate('CLAUDE_ANALYSIS', symbol);

    // Get fresh market data (our fast pipeline)
    const { default: marketDataService } = await import('../services/marketData.js');
    const marketData = await marketDataService.getCurrentPrice(symbol);

    // Get fresh news data (our curated sources)
    const { default: newsService } = await import('../services/news.js');
    const newsData = await newsService.getMarketNews(symbol, 1);

    // Generate enhanced Claude analysis with web search
    const { default: claudeService } = await import('../services/claude.js');
    const analysis = await claudeService.generateEnhancedAnalysis(
      symbol,
      marketData, // Our real-time price data
      newsData.articles?.slice(0, 5), // Our curated news
      { // Economic context
        marketCondition: marketData?.changePercent > 0 ? 'positive' : 'negative',
        volatility: 'moderate',
        dataAvailable: true
      },
      useWebSearch // Enable/disable web search
    );

    res.json({
      success: true,
      data: analysis,
      metadata: {
        ourMarketData: !!marketData,
        ourNewsArticles: newsData.articles?.length || 0,
        webSearchUsed: useWebSearch,
        analysisType: 'enhanced_hybrid',
        generatedAt: new Date().toISOString(),
        costNote: useWebSearch ? 'Web search adds ~$0.03 per analysis' : 'No web search cost'
      }
    });

  } catch (error) {
    logger.error(`Enhanced Claude analysis error for ${req.params.symbol}:`, error.message);
    res.status(500).json({
      success: false,
      error: 'Failed to generate enhanced Claude analysis',
      details: config.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

// Compare standard vs enhanced analysis
router.post('/claude/:symbol/compare', async (req, res) => {
  try {
    const { symbol } = req.params;
    
    if (!config.CONTRACTS[symbol]) {
      return res.status(404).json({
        success: false,
        error: 'Symbol not found',
        supportedSymbols: Object.keys(config.CONTRACTS)
      });
    }

    // Get market data once
    const { default: marketDataService } = await import('../services/marketData.js');
    const marketData = await marketDataService.getCurrentPrice(symbol);
    
    const { default: newsService } = await import('../services/news.js');
    const newsData = await newsService.getMarketNews(symbol, 1);
    
    const economicData = {
      marketCondition: marketData?.changePercent > 0 ? 'positive' : 'negative',
      volatility: 'moderate'
    };

    const { default: claudeService } = await import('../services/claude.js');

    // Generate both analyses in parallel
    const [standardAnalysis, enhancedAnalysis] = await Promise.all([
      claudeService.generateAnalysis(symbol, marketData, newsData.articles?.slice(0, 5), economicData),
      claudeService.generateEnhancedAnalysis(symbol, marketData, newsData.articles?.slice(0, 5), economicData, true)
    ]);

    res.json({
      success: true,
      data: {
        standard: standardAnalysis,
        enhanced: enhancedAnalysis,
        comparison: {
          biasMatch: standardAnalysis.fundamental_bias === enhancedAnalysis.fundamental_bias,
          confidenceDiff: Math.abs((enhancedAnalysis.confidence || 0) - (standardAnalysis.confidence || 0)),
          webSearchValue: 'Enhanced analysis includes latest web data'
        }
      },
      metadata: {
        standardCost: 'Token cost only',
        enhancedCost: 'Token cost + ~$0.03 web search',
        recommendation: 'Use enhanced for high-stakes decisions'
      }
    });

  } catch (error) {
    logger.error(`Analysis comparison error for ${req.params.symbol}:`, error.message);
    res.status(500).json({
      success: false,
      error: 'Failed to compare analyses',
      details: config.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

// Get technical analysis for a symbol
router.get('/technical/:symbol', async (req, res) => {
  try {
    const { symbol } = req.params;
    const { timeframe = '1d' } = req.query;
    
    if (!config.CONTRACTS[symbol]) {
      return res.status(404).json({
        success: false,
        error: 'Symbol not found',
        supportedSymbols: Object.keys(config.CONTRACTS)
      });
    }

    // Get market data for technical analysis
    const { default: marketDataService } = await import('../services/marketData.js');
    const marketData = await marketDataService.getCurrentPrice(symbol);
    const historicalData = await marketDataService.getHistoricalData(symbol, '30d', timeframe);

    // Generate technical analysis
    const { default: technicalService } = await import('../services/technical.js');
    const analysis = await technicalService.generateTechnicalAnalysis(
      symbol,
      marketData,
      historicalData,
      timeframe
    );

    res.json({
      success: true,
      data: analysis
    });

  } catch (error) {
    logger.error(`Technical analysis error for ${req.params.symbol}:`, error.message);
    res.status(500).json({
      success: false,
      error: 'Failed to get technical analysis',
      details: config.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

// Trigger fresh analysis for a symbol
router.post('/trigger/:symbol', async (req, res) => {
  try {
    const { symbol } = req.params;
    const { analysis_type = 'both' } = req.query;
    
    if (!config.CONTRACTS[symbol]) {
      return res.status(404).json({
        success: false,
        error: 'Symbol not found',
        supportedSymbols: Object.keys(config.CONTRACTS)
      });
    }

    // Clear cache to force fresh analysis
    await req.cacheManager.invalidate('CLAUDE_ANALYSIS', symbol);

    const results = {};

    // Generate fundamental analysis if requested
    if (analysis_type === 'fundamental' || analysis_type === 'both') {
      try {
        const { default: marketDataService } = await import('../services/marketData.js');
        const { default: newsService } = await import('../services/news.js');
        const { default: claudeService } = await import('../services/claude.js');

        const marketData = await marketDataService.getCurrentPrice(symbol);
        const newsData = await newsService.getMarketNews(symbol, 1);
        
        const fundamentalAnalysis = await claudeService.generateAnalysis(
          symbol,
          marketData,
          newsData.articles?.slice(0, 3),
          { marketCondition: marketData?.changePercent > 0 ? 'positive' : 'negative' }
        );
        
        results.fundamental = fundamentalAnalysis;
      } catch (error) {
        results.fundamental = { error: error.message };
      }
    }

    // Generate technical analysis if requested
    if (analysis_type === 'technical' || analysis_type === 'both') {
      try {
        const { default: marketDataService } = await import('../services/marketData.js');
        const { default: technicalService } = await import('../services/technical.js');

        const marketData = await marketDataService.getCurrentPrice(symbol);
        const historicalData = await marketDataService.getHistoricalData(symbol, '30d', '1d');
        
        const technicalAnalysis = await technicalService.generateTechnicalAnalysis(
          symbol,
          marketData,
          historicalData,
          '1d'
        );
        
        results.technical = technicalAnalysis;
      } catch (error) {
        results.technical = { error: error.message };
      }
    }

    res.json({
      success: true,
      data: {
        symbol: symbol,
        analysis_type: analysis_type,
        results: results,
        triggered_at: new Date().toISOString()
      }
    });

  } catch (error) {
    logger.error(`Analysis trigger error for ${req.params.symbol}:`, error.message);
    res.status(500).json({
      success: false,
      error: 'Failed to trigger analysis',
      details: config.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

// Analyze selected news articles
router.post('/claude/:symbol/selected-articles', async (req, res) => {
  try {
    const { symbol } = req.params;
    const { articles = [], prompt = null } = req.body;
    
    if (!config.CONTRACTS[symbol]) {
      return res.status(404).json({
        success: false,
        error: 'Symbol not found',
        supportedSymbols: Object.keys(config.CONTRACTS)
      });
    }

    if (!Array.isArray(articles) || articles.length === 0) {
      return res.status(400).json({
        success: false,
        error: 'At least one article must be provided'
      });
    }

    // Estimate token count (rough approximation: 1 token ≈ 4 characters)
    const totalText = articles.reduce((acc, article) => {
      return acc + (article.title || '') + ' ' + (article.content || '');
    }, '');
    const estimatedTokens = Math.ceil(totalText.length / 4);
    
    // Check token limit (Claude API limit is around 8000 tokens for input)
    const maxTokens = 8000;
    if (estimatedTokens > maxTokens) {
      return res.status(400).json({
        success: false,
        error: `Selected articles exceed token limit (${estimatedTokens} > ${maxTokens})`,
        estimatedTokens: estimatedTokens,
        maxTokens: maxTokens
      });
    }

    // Get current market data for context
    const { default: marketDataService } = await import('../services/marketData.js');
    const marketData = await marketDataService.getCurrentPrice(symbol);

    // Generate Claude analysis with selected articles
    const { default: claudeService } = await import('../services/claude.js');
    const analysis = await claudeService.generateAnalysis(
      symbol,
      marketData, // Current price data
      articles, // User-selected articles
      { // Economic context
        marketCondition: marketData?.changePercent > 0 ? 'positive' : 'negative',
        volatility: 'moderate',
        dataAvailable: true,
        customPrompt: prompt // Include custom prompt if provided
      }
    );

    // Save to analysis history with custom flag
    try {
      const { default: claudeAnalysisModel } = await import('../database/models.js');
      await claudeAnalysisModel.claudeAnalysis.create({
        symbol: symbol,
        analysis: analysis,
        confidence: analysis.confidence || 0.5,
        bias: analysis.fundamental_bias || 'Neutral',
        analysis_type: 'selected_articles',
        is_custom: true,
        article_count: articles.length,
        estimated_tokens: estimatedTokens
      });
    } catch (dbError) {
      logger.debug('Failed to save custom analysis to database:', dbError.message);
    }

    res.json({
      success: true,
      data: analysis,
      metadata: {
        articlesAnalyzed: articles.length,
        estimatedTokens: estimatedTokens,
        tokenUsage: `${Math.round((estimatedTokens/maxTokens)*100)}%`,
        customPromptUsed: !!prompt,
        generatedAt: new Date().toISOString(),
        analysisType: 'selected_articles'
      }
    });

  } catch (error) {
    logger.error(`Selected articles analysis error for ${req.params.symbol}:`, error.message);
    res.status(500).json({
      success: false,
      error: 'Failed to analyze selected articles',
      details: config.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

export default router;