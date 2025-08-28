import NodeCache from 'node-cache';
import crypto from 'crypto';
import config from '../config/index.js';
import logger from '../utils/logger.js';
import { cacheEntry } from '../database/models.js';

const CacheType = {
  MARKET_DATA: 'market_data',
  NEWS_ARTICLES: 'news_articles',
  CLAUDE_ANALYSIS: 'claude_analysis',
  TECHNICAL_SIGNALS: 'technical_signals',
  ECONOMIC_EVENTS: 'economic_events',
  SENTIMENT_DATA: 'sentiment_data',
  PRICE_QUOTES: 'price_quotes'
};

class CacheManager {
  constructor() {
    this.memoryCache = new NodeCache({
      stdTTL: 300, // 5 minutes default
      checkperiod: 60, // Check for expired keys every 60 seconds
      useClones: false,
      maxKeys: config.CACHE.maxKeys || 10000
    });

    this.stats = {
      hits: 0,
      misses: 0,
      sets: 0,
      evictions: 0,
      backgroundRefreshes: 0
    };

    this.isInitialized = false;
    this.setupEventListeners();
  }

  async initialize() {
    try {
      logger.info('🧹 Initializing cache system...');
      
      // Start cleanup scheduler
      this.startCleanupScheduler();
      
      this.isInitialized = true;
      logger.info('✅ Cache system initialized successfully');
      
    } catch (error) {
      logger.error('❌ Cache system initialization failed:', error.message);
      throw error;
    }
  }

  setupEventListeners() {
    this.memoryCache.on('set', (key, value) => {
      this.stats.sets++;
      logger.debug(`Cache SET: ${key}`);
    });

    this.memoryCache.on('del', (key, value) => {
      this.stats.evictions++;
      logger.debug(`Cache DEL: ${key}`);
    });

    this.memoryCache.on('expired', (key, value) => {
      this.stats.evictions++;
      logger.debug(`Cache EXPIRED: ${key}`);
    });
  }

  generateCacheKey(cacheType, symbol = null, params = {}) {
    const keyParts = [cacheType];
    
    if (symbol) {
      keyParts.push(symbol);
    }

    // Add sorted parameters for consistency
    const sortedParams = Object.keys(params).sort();
    for (const key of sortedParams) {
      keyParts.push(`${key}:${params[key]}`);
    }

    const keyString = keyParts.join('|');
    return crypto.createHash('md5').update(keyString).digest('hex').substring(0, 16);
  }

  getTTL(cacheType, symbol = null) {
    const baseTTL = config.CACHE.ttl[cacheType.toUpperCase()] || 300;
    
    // Adjust TTL based on market conditions
    const marketState = this.getMarketState(symbol);
    let multiplier = 1.0;

    if (marketState === 'market_closed') {
      multiplier = 2.0; // 2x TTL when markets closed
    } else if (marketState === 'weekend') {
      multiplier = 5.0; // 5x TTL on weekends
    }

    // News and analysis can be cached longer during off-hours
    if ([CacheType.NEWS_ARTICLES, CacheType.CLAUDE_ANALYSIS].includes(cacheType)) {
      if (['market_closed', 'weekend'].includes(marketState)) {
        multiplier = Math.min(multiplier * 1.5, 3.0);
      }
    }

    return Math.floor(baseTTL * multiplier);
  }

  getMarketState(symbol = null) {
    const now = new Date();
    
    // Weekend check
    if (now.getDay() === 0 || now.getDay() === 6) { // Sunday = 0, Saturday = 6
      return 'weekend';
    }

    // Basic market hours check (simplified)
    const hour = now.getHours();
    
    // Most US markets: 9:30 AM - 4:00 PM ET
    // Futures markets are nearly 24/7 but have brief maintenance windows
    if (hour >= 5 && hour <= 17) { // Broad market hours
      return 'market_open';
    } else {
      return 'market_closed';
    }
  }

  async get(cacheType, symbol = null, params = {}) {
    const cacheKey = this.generateCacheKey(cacheType, symbol, params);
    
    try {
      // Try memory cache first
      let cachedData = this.memoryCache.get(cacheKey);
      
      if (cachedData) {
        this.stats.hits++;
        logger.debug(`Cache HIT (memory): ${cacheKey}`);
        return cachedData;
      }

      // Try database cache for persistent data
      if ([CacheType.NEWS_ARTICLES, CacheType.CLAUDE_ANALYSIS].includes(cacheType)) {
        const dbEntry = await cacheEntry.get(cacheKey);
        
        if (dbEntry && dbEntry.data) {
          // Add back to memory cache
          const ttl = this.getTTL(cacheType, symbol);
          this.memoryCache.set(cacheKey, dbEntry.data, ttl);
          
          this.stats.hits++;
          logger.debug(`Cache HIT (database): ${cacheKey}`);
          return dbEntry.data;
        }
      }

      this.stats.misses++;
      logger.debug(`Cache MISS: ${cacheKey}`);
      return null;

    } catch (error) {
      logger.error(`Cache get error for ${cacheKey}:`, error.message);
      this.stats.misses++;
      return null;
    }
  }

  async set(cacheType, data, symbol = null, source = null, params = {}) {
    const cacheKey = this.generateCacheKey(cacheType, symbol, params);
    const ttl = this.getTTL(cacheType, symbol);

    try {
      // Set in memory cache
      this.memoryCache.set(cacheKey, data, ttl);
      
      // Persist important data to database
      if ([CacheType.NEWS_ARTICLES, CacheType.CLAUDE_ANALYSIS, CacheType.ECONOMIC_EVENTS].includes(cacheType)) {
        const expiresAt = new Date(Date.now() + (ttl * 1000));
        await cacheEntry.set(cacheKey, data, cacheType, expiresAt, symbol, source);
      }

      this.stats.sets++;
      logger.debug(`Cache SET: ${cacheKey} (TTL: ${ttl}s)`);
      return true;

    } catch (error) {
      logger.error(`Cache set error for ${cacheKey}:`, error.message);
      return false;
    }
  }

  async invalidate(cacheType = null, symbol = null, pattern = null) {
    let removedCount = 0;

    try {
      if (pattern) {
        // Pattern-based invalidation
        const keys = this.memoryCache.keys();
        const matchingKeys = keys.filter(key => key.includes(pattern));
        
        for (const key of matchingKeys) {
          this.memoryCache.del(key);
          removedCount++;
        }
      } else if (cacheType && symbol) {
        // Specific cache type and symbol
        const keys = this.memoryCache.keys();
        const cacheKeyPattern = this.generateCacheKey(cacheType, symbol);
        const matchingKeys = keys.filter(key => key.startsWith(cacheKeyPattern.substring(0, 10)));
        
        for (const key of matchingKeys) {
          this.memoryCache.del(key);
          removedCount++;
        }
      } else if (cacheType) {
        // All entries of a specific cache type
        const keys = this.memoryCache.keys();
        const matchingKeys = keys.filter(key => key.includes(cacheType));
        
        for (const key of matchingKeys) {
          this.memoryCache.del(key);
          removedCount++;
        }
      } else {
        // Flush all cache
        this.memoryCache.flushAll();
        removedCount = -1; // Indicate full flush
      }

      logger.info(`Cache invalidated: ${removedCount === -1 ? 'ALL' : removedCount} entries`);
      return removedCount;

    } catch (error) {
      logger.error('Cache invalidation error:', error.message);
      return 0;
    }
  }

  async getMarketDataWithCache(symbol, interval = '1h') {
    const cachedData = await this.get(CacheType.MARKET_DATA, symbol, { interval });
    
    if (cachedData) {
      logger.debug(`📊 Using cached market data for ${symbol}`);
      return cachedData;
    }

    // Fetch fresh data
    logger.info(`🔄 Fetching fresh market data for ${symbol}`);
    try {
      const { default: marketDataService } = await import('./marketData.js');
      const marketData = await marketDataService.getHistoricalData(symbol, '30d', '1d');
      
      if (marketData && marketData.length > 0) {
        const dataDict = {
          data: marketData,
          symbol: symbol,
          interval: interval,
          lastUpdated: new Date().toISOString()
        };
        
        await this.set(CacheType.MARKET_DATA, dataDict, symbol, 'yahoo_finance', { interval });
        return dataDict;
      }
      
      return null;

    } catch (error) {
      logger.error(`Error fetching market data for ${symbol}:`, error.message);
      return null;
    }
  }

  async getNewsWithCache(symbol, hours = 4) {
    const cachedNews = await this.get(CacheType.NEWS_ARTICLES, symbol, { hours });
    
    if (cachedNews) {
      logger.debug(`📰 Using cached news for ${symbol}`);
      return cachedNews;
    }

    // Fetch fresh news
    logger.info(`🔄 Fetching fresh news for ${symbol}`);
    try {
      const { default: newsService } = await import('./news.js');
      const newsData = await newsService.getMarketNews(symbol, Math.max(1, Math.floor(hours / 24)));
      
      await this.set(CacheType.NEWS_ARTICLES, newsData, symbol, 'news_fetcher', { hours });
      return newsData;

    } catch (error) {
      logger.error(`Error fetching news for ${symbol}:`, error.message);
      return { articles: [], summary: { totalArticles: 0 } };
    }
  }

  async getClaudeAnalysisWithCache(symbol) {
    const cachedAnalysis = await this.get(CacheType.CLAUDE_ANALYSIS, symbol);
    
    if (cachedAnalysis) {
      logger.debug(`🤖 Using cached Claude analysis for ${symbol}`);
      return cachedAnalysis;
    }

    // Generate fresh analysis
    logger.info(`🔄 Generating fresh Claude analysis for ${symbol}`);
    try {
      const { default: claudeService } = await import('./claude.js');
      
      // Get required data for analysis
      const marketData = await this.getMarketDataWithCache(symbol);
      const newsData = await this.getNewsWithCache(symbol);
      
      const analysis = await claudeService.generateAnalysis(
        symbol,
        marketData?.data?.[marketData.data.length - 1], // Latest market data point
        newsData?.articles?.slice(0, 10), // Recent news
        null // Economic data placeholder
      );
      
      if (analysis && !analysis.error) {
        await this.set(CacheType.CLAUDE_ANALYSIS, analysis, symbol, 'claude_api');
      }
      
      return analysis;

    } catch (error) {
      logger.error(`Error generating Claude analysis for ${symbol}:`, error.message);
      return { error: error.message };
    }
  }

  startCleanupScheduler() {
    // Clean up expired database entries every 5 minutes
    setInterval(async () => {
      try {
        const deletedCount = await cacheEntry.cleanup();
        if (deletedCount > 0) {
          logger.debug(`Cleaned up ${deletedCount} expired database cache entries`);
        }
      } catch (error) {
        logger.error('Cache cleanup error:', error.message);
      }
    }, 5 * 60 * 1000); // 5 minutes

    // Log cache statistics every 10 minutes
    setInterval(() => {
      this.logCacheStats();
    }, 10 * 60 * 1000); // 10 minutes
  }

  logCacheStats() {
    const memoryStats = this.memoryCache.getStats();
    const hitRate = this.stats.hits + this.stats.misses > 0 
      ? (this.stats.hits / (this.stats.hits + this.stats.misses) * 100).toFixed(1)
      : 0;

    logger.info(
      `📊 Cache Stats - Hit Rate: ${hitRate}%, ` +
      `Memory Entries: ${memoryStats.keys}, ` +
      `Hits: ${this.stats.hits}, ` +
      `Misses: ${this.stats.misses}, ` +
      `Sets: ${this.stats.sets}, ` +
      `Evictions: ${this.stats.evictions}`
    );
  }

  getCacheInfo() {
    const memoryStats = this.memoryCache.getStats();
    const totalRequests = this.stats.hits + this.stats.misses;
    const hitRate = totalRequests > 0 ? (this.stats.hits / totalRequests * 100) : 0;

    return {
      memoryEntries: memoryStats.keys,
      hitRatePercent: Math.round(hitRate * 100) / 100,
      totalHits: this.stats.hits,
      totalMisses: this.stats.misses,
      totalSets: this.stats.sets,
      evictions: this.stats.evictions,
      backgroundRefreshes: this.stats.backgroundRefreshes,
      memoryUsage: process.memoryUsage(),
      isHealthy: this.isHealthy()
    };
  }

  isHealthy() {
    return this.isInitialized && this.memoryCache.getStats().keys < config.CACHE.maxKeys;
  }
}

export { CacheManager, CacheType };