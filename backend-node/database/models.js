import { getDatabase } from './connection.js';
import logger from '../utils/logger.js';

class BaseModel {
  constructor(tableName) {
    this.tableName = tableName;
    this.db = getDatabase();
  }

  async create(data) {
    const keys = Object.keys(data);
    const values = Object.values(data);
    const placeholders = keys.map((_, index) => `$${index + 1}`).join(', ');
    const columns = keys.join(', ');

    const query = `
      INSERT INTO ${this.tableName} (${columns}) 
      VALUES (${placeholders}) 
      RETURNING *
    `;

    try {
      const result = await this.db.query(query, values);
      return result.rows[0];
    } catch (error) {
      logger.error(`Error creating ${this.tableName}:`, error.message);
      throw error;
    }
  }

  async findById(id) {
    const query = `SELECT * FROM ${this.tableName} WHERE id = $1`;
    
    try {
      const result = await this.db.query(query, [id]);
      return result.rows[0] || null;
    } catch (error) {
      logger.error(`Error finding ${this.tableName} by ID:`, error.message);
      throw error;
    }
  }

  async findBy(conditions, limit = null, orderBy = 'created_at DESC') {
    const keys = Object.keys(conditions);
    const values = Object.values(conditions);
    const whereClause = keys.map((key, index) => `${key} = $${index + 1}`).join(' AND ');
    
    let query = `SELECT * FROM ${this.tableName}`;
    if (whereClause) {
      query += ` WHERE ${whereClause}`;
    }
    query += ` ORDER BY ${orderBy}`;
    if (limit) {
      query += ` LIMIT ${limit}`;
    }

    try {
      const result = await this.db.query(query, values);
      return result.rows;
    } catch (error) {
      logger.error(`Error finding ${this.tableName}:`, error.message);
      throw error;
    }
  }

  async update(id, data) {
    const keys = Object.keys(data);
    const values = Object.values(data);
    const setClause = keys.map((key, index) => `${key} = $${index + 2}`).join(', ');

    const query = `
      UPDATE ${this.tableName} 
      SET ${setClause}, updated_at = NOW() 
      WHERE id = $1 
      RETURNING *
    `;

    try {
      const result = await this.db.query(query, [id, ...values]);
      return result.rows[0];
    } catch (error) {
      logger.error(`Error updating ${this.tableName}:`, error.message);
      throw error;
    }
  }

  async delete(id) {
    const query = `DELETE FROM ${this.tableName} WHERE id = $1 RETURNING *`;
    
    try {
      const result = await this.db.query(query, [id]);
      return result.rows[0];
    } catch (error) {
      logger.error(`Error deleting ${this.tableName}:`, error.message);
      throw error;
    }
  }
}

class MarketDataModel extends BaseModel {
  constructor() {
    super('market_data');
  }

  async getLatestPrice(symbol) {
    const query = `
      SELECT * FROM ${this.tableName} 
      WHERE symbol = $1 
      ORDER BY timestamp DESC 
      LIMIT 1
    `;
    
    try {
      const result = await this.db.query(query, [symbol]);
      return result.rows[0] || null;
    } catch (error) {
      logger.error(`Error getting latest price for ${symbol}:`, error.message);
      throw error;
    }
  }

  async getHistoricalData(symbol, interval = '1d', limit = 100) {
    const query = `
      SELECT * FROM ${this.tableName} 
      WHERE symbol = $1 AND time_interval = $2 
      ORDER BY timestamp DESC 
      LIMIT $3
    `;
    
    try {
      const result = await this.db.query(query, [symbol, interval, limit]);
      return result.rows.reverse(); // Return in chronological order
    } catch (error) {
      logger.error(`Error getting historical data for ${symbol}:`, error.message);
      throw error;
    }
  }

  async bulkInsert(dataArray) {
    if (!dataArray || dataArray.length === 0) return;

    const values = [];
    const placeholders = [];
    let paramIndex = 1;

    dataArray.forEach((data, index) => {
      const rowPlaceholders = [
        `$${paramIndex++}`, `$${paramIndex++}`, `$${paramIndex++}`,
        `$${paramIndex++}`, `$${paramIndex++}`, `$${paramIndex++}`,
        `$${paramIndex++}`, `$${paramIndex++}`
      ];
      placeholders.push(`(${rowPlaceholders.join(', ')})`);
      
      values.push(
        data.symbol, data.timestamp, data.open, data.high,
        data.low, data.close, data.volume, data.time_interval
      );
    });

    const query = `
      INSERT INTO ${this.tableName} 
      (symbol, timestamp, open, high, low, close, volume, time_interval) 
      VALUES ${placeholders.join(', ')} 
      ON CONFLICT (symbol, timestamp, time_interval) DO UPDATE SET
        open = EXCLUDED.open,
        high = EXCLUDED.high,
        low = EXCLUDED.low,
        close = EXCLUDED.close,
        volume = EXCLUDED.volume
      RETURNING *
    `;

    try {
      const result = await this.db.query(query, values);
      return result.rows;
    } catch (error) {
      logger.error(`Error bulk inserting market data:`, error.message);
      throw error;
    }
  }
}

class ClaudeAnalysisModel extends BaseModel {
  constructor() {
    super('claude_analysis');
  }

  async getLatestAnalysis(symbol) {
    const query = `
      SELECT * FROM ${this.tableName} 
      WHERE symbol = $1 
      ORDER BY timestamp DESC 
      LIMIT 1
    `;
    
    try {
      const result = await this.db.query(query, [symbol]);
      return result.rows[0] || null;
    } catch (error) {
      logger.error(`Error getting latest analysis for ${symbol}:`, error.message);
      throw error;
    }
  }

  async getAnalysisHistory(symbol, limit = 10) {
    const query = `
      SELECT * FROM ${this.tableName} 
      WHERE symbol = $1 
      ORDER BY timestamp DESC 
      LIMIT $2
    `;
    
    try {
      const result = await this.db.query(query, [symbol, limit]);
      return result.rows;
    } catch (error) {
      logger.error(`Error getting analysis history for ${symbol}:`, error.message);
      throw error;
    }
  }
}

class NewsArticleModel extends BaseModel {
  constructor() {
    super('news_articles');
  }

  async getRecentNews(limit = 50, hoursBack = 24) {
    const query = `
      SELECT * FROM ${this.tableName} 
      WHERE published_at > NOW() - INTERVAL '${hoursBack} hours'
      ORDER BY published_at DESC 
      LIMIT $1
    `;
    
    try {
      const result = await this.db.query(query, [limit]);
      return result.rows;
    } catch (error) {
      logger.error(`Error getting recent news:`, error.message);
      throw error;
    }
  }

  async getNewsForSymbol(symbol, limit = 20) {
    const query = `
      SELECT * FROM ${this.tableName} 
      WHERE $1 = ANY(symbols)
      ORDER BY published_at DESC 
      LIMIT $2
    `;
    
    try {
      const result = await this.db.query(query, [symbol, limit]);
      return result.rows;
    } catch (error) {
      logger.error(`Error getting news for ${symbol}:`, error.message);
      throw error;
    }
  }
}

class CacheEntryModel extends BaseModel {
  constructor() {
    super('cache_entries');
  }

  async get(cacheKey) {
    const query = `
      SELECT * FROM ${this.tableName} 
      WHERE cache_key = $1 AND expires_at > NOW()
    `;
    
    try {
      const result = await this.db.query(query, [cacheKey]);
      return result.rows[0] || null;
    } catch (error) {
      logger.error(`Error getting cache entry:`, error.message);
      throw error;
    }
  }

  async set(cacheKey, data, cacheType, expiresAt, symbol = null, source = null) {
    const query = `
      INSERT INTO ${this.tableName} 
      (cache_key, data, cache_type, expires_at, symbol, source)
      VALUES ($1, $2, $3, $4, $5, $6)
      ON CONFLICT (cache_key) DO UPDATE SET
        data = EXCLUDED.data,
        expires_at = EXCLUDED.expires_at,
        created_at = NOW()
      RETURNING *
    `;
    
    try {
      const result = await this.db.query(query, [
        cacheKey, JSON.stringify(data), cacheType, expiresAt, symbol, source
      ]);
      return result.rows[0];
    } catch (error) {
      logger.error(`Error setting cache entry:`, error.message);
      throw error;
    }
  }

  async cleanup() {
    const query = `DELETE FROM ${this.tableName} WHERE expires_at <= NOW()`;
    
    try {
      const result = await this.db.query(query);
      return result.rowCount;
    } catch (error) {
      logger.error(`Error cleaning up cache entries:`, error.message);
      throw error;
    }
  }
}

class TradingSignalModel extends BaseModel {
  constructor() {
    super('trading_signals');
  }

  async getLatestSignals(symbol = null, limit = 10) {
    let query = `SELECT * FROM ${this.tableName}`;
    const params = [];
    
    if (symbol) {
      query += ` WHERE symbol = $1`;
      params.push(symbol);
    }
    
    query += ` ORDER BY timestamp DESC LIMIT $${params.length + 1}`;
    params.push(limit);
    
    try {
      const result = await this.db.query(query, params);
      return result.rows;
    } catch (error) {
      logger.error(`Error getting latest signals:`, error.message);
      throw error;
    }
  }
}

// Export model instances
export const marketData = new MarketDataModel();
export const claudeAnalysis = new ClaudeAnalysisModel();
export const newsArticle = new NewsArticleModel();
export const cacheEntry = new CacheEntryModel();
export const tradingSignal = new TradingSignalModel();