import redis from 'redis';
import config from '../config/index.js';
import logger from '../utils/logger.js';

class RedisCache {
  constructor() {
    this.client = null;
    this.isAvailable = false;
    this.initialize();
  }

  async initialize() {
    try {
      if (!config.REDIS_URL) {
        logger.warn('⚠️ Redis URL not provided - using PostgreSQL cache only');
        return;
      }

      this.client = redis.createClient({
        url: config.REDIS_URL,
        retry_strategy: (options) => {
          if (options.error && options.error.code === 'ECONNREFUSED') {
            return new Error('Redis server connection refused');
          }
          if (options.total_retry_time > 1000 * 60 * 60) {
            return new Error('Retry time exhausted');
          }
          return Math.min(options.attempt * 100, 3000);
        }
      });

      await this.client.connect();
      this.isAvailable = true;
      logger.info('✅ Redis cache connected successfully');

    } catch (error) {
      logger.error('❌ Redis cache connection failed:', error.message);
      this.isAvailable = false;
    }
  }

  async getCachedAnalysis(symbol) {
    if (!this.isAvailable) return null;

    try {
      const cacheKey = `claude_analysis:${symbol}`;
      const cached = await this.client.get(cacheKey);
      
      if (cached) {
        const analysis = JSON.parse(cached);
        logger.info(`✅ Redis cache hit for ${symbol}`);
        return analysis;
      }
      
      return null;
    } catch (error) {
      logger.error(`Redis get error for ${symbol}:`, error.message);
      return null;
    }
  }

  async setCachedAnalysis(symbol, analysis, ttlMinutes = 15) {
    if (!this.isAvailable) return false;

    try {
      const cacheKey = `claude_analysis:${symbol}`;
      const ttlSeconds = ttlMinutes * 60;
      
      await this.client.setEx(cacheKey, ttlSeconds, JSON.stringify({
        ...analysis,
        cached_at: new Date().toISOString(),
        cache_source: 'redis'
      }));
      
      logger.info(`✅ Cached analysis for ${symbol} (TTL: ${ttlMinutes}min)`);
      return true;
    } catch (error) {
      logger.error(`Redis set error for ${symbol}:`, error.message);
      return false;
    }
  }

  async invalidateCache(symbol) {
    if (!this.isAvailable) return false;

    try {
      const cacheKey = `claude_analysis:${symbol}`;
      await this.client.del(cacheKey);
      logger.info(`🗑️ Invalidated cache for ${symbol}`);
      return true;
    } catch (error) {
      logger.error(`Redis delete error for ${symbol}:`, error.message);
      return false;
    }
  }

  async getCacheStats() {
    if (!this.isAvailable) return null;

    try {
      const info = await this.client.info('memory');
      const keyCount = await this.client.dbSize();
      
      return {
        connected: true,
        keys: keyCount,
        memory_info: info,
        uptime: await this.client.info('server')
      };
    } catch (error) {
      logger.error('Redis stats error:', error.message);
      return { connected: false, error: error.message };
    }
  }

  isHealthy() {
    return this.isAvailable;
  }
}

export default new RedisCache();