import pg from 'pg';
import config from '../config/index.js';
import logger from '../utils/logger.js';

const { Pool } = pg;

class DatabaseManager {
  constructor() {
    this.pool = null;
    this.isConnected = false;
  }

  async connect() {
    try {
      this.pool = new Pool({
        connectionString: config.DATABASE_URL,
        max: 20,
        idleTimeoutMillis: 30000,
        connectionTimeoutMillis: 10000,
      });

      // Test connection
      const client = await this.pool.connect();
      await client.query('SELECT NOW()');
      client.release();

      this.isConnected = true;
      logger.info('✅ PostgreSQL connected successfully');
      
      // Initialize tables
      await this.initializeTables();
      
    } catch (error) {
      logger.error('❌ Database connection failed:', error.message);
      throw error;
    }
  }

  async initializeTables() {
    try {
      logger.info('📋 Initializing database tables...');
      
      const client = await this.pool.connect();
      
      // Create tables
      await client.query(`
        CREATE TABLE IF NOT EXISTS market_data (
          id SERIAL PRIMARY KEY,
          symbol VARCHAR(10) NOT NULL,
          timestamp TIMESTAMPTZ NOT NULL,
          open DECIMAL(15,6),
          high DECIMAL(15,6),
          low DECIMAL(15,6),
          close DECIMAL(15,6),
          volume BIGINT,
          time_interval VARCHAR(5),
          created_at TIMESTAMPTZ DEFAULT NOW(),
          UNIQUE(symbol, timestamp, time_interval)
        );
      `);
      
      // Add time_interval column if it doesn't exist (for existing tables)
      await client.query(`
        ALTER TABLE market_data 
        ADD COLUMN IF NOT EXISTS time_interval VARCHAR(5);
      `);
      
      // Drop existing constraint and recreate with time_interval
      await client.query(`
        ALTER TABLE market_data 
        DROP CONSTRAINT IF EXISTS market_data_symbol_timestamp_time_interval_key;
      `);
      
      await client.query(`
        ALTER TABLE market_data 
        ADD CONSTRAINT market_data_symbol_timestamp_time_interval_key
        UNIQUE (symbol, timestamp, time_interval);
      `);

      await client.query(`
        CREATE TABLE IF NOT EXISTS claude_analysis (
          id SERIAL PRIMARY KEY,
          symbol VARCHAR(10) NOT NULL,
          analysis JSONB NOT NULL,
          confidence DECIMAL(3,2),
          bias VARCHAR(20),
          timestamp TIMESTAMPTZ DEFAULT NOW(),
          created_at TIMESTAMPTZ DEFAULT NOW()
        );
      `);
      
      // Add missing columns if they don't exist (for existing tables)
      await client.query(`
        ALTER TABLE claude_analysis 
        ADD COLUMN IF NOT EXISTS analysis JSONB;
      `);
      
      await client.query(`
        ALTER TABLE claude_analysis 
        ADD COLUMN IF NOT EXISTS bias VARCHAR(20);
      `);
      
      await client.query(`
        ALTER TABLE claude_analysis 
        ADD COLUMN IF NOT EXISTS confidence DECIMAL(3,2);
      `);
      
      await client.query(`
        ALTER TABLE claude_analysis 
        ADD COLUMN IF NOT EXISTS analysis_type VARCHAR(20);
      `);

      await client.query(`
        CREATE TABLE IF NOT EXISTS news_articles (
          id SERIAL PRIMARY KEY,
          title TEXT NOT NULL,
          content TEXT,
          url TEXT UNIQUE,
          source VARCHAR(100),
          published_at TIMESTAMPTZ,
          sentiment_score DECIMAL(3,2),
          relevance_score DECIMAL(3,2),
          importance_score DECIMAL(3,2),
          symbols TEXT[],
          created_at TIMESTAMPTZ DEFAULT NOW()
        );
      `);
      
      // Add importance_score column if it doesn't exist (for existing tables)
      await client.query(`
        ALTER TABLE news_articles 
        ADD COLUMN IF NOT EXISTS importance_score DECIMAL(3,2);
      `);

      await client.query(`
        CREATE TABLE IF NOT EXISTS cache_entries (
          cache_key VARCHAR(255) PRIMARY KEY,
          data JSONB NOT NULL,
          cache_type VARCHAR(50) NOT NULL,
          symbol VARCHAR(10),
          source VARCHAR(100),
          created_at TIMESTAMPTZ DEFAULT NOW(),
          expires_at TIMESTAMPTZ NOT NULL
        );
      `);

      await client.query(`
        CREATE TABLE IF NOT EXISTS trading_signals (
          id SERIAL PRIMARY KEY,
          symbol VARCHAR(10) NOT NULL,
          signal_type VARCHAR(20) NOT NULL,
          direction VARCHAR(10) NOT NULL,
          strength DECIMAL(3,2),
          price DECIMAL(15,6),
          metadata JSONB,
          timestamp TIMESTAMPTZ DEFAULT NOW()
        );
      `);

      // Create indexes
      await client.query(`
        CREATE INDEX IF NOT EXISTS idx_market_data_symbol_timestamp 
        ON market_data(symbol, timestamp DESC);
      `);

      await client.query(`
        CREATE INDEX IF NOT EXISTS idx_claude_analysis_symbol_timestamp 
        ON claude_analysis(symbol, timestamp DESC);
      `);

      await client.query(`
        CREATE INDEX IF NOT EXISTS idx_news_articles_published_at 
        ON news_articles(published_at DESC);
      `);

      await client.query(`
        CREATE INDEX IF NOT EXISTS idx_cache_entries_expires_at 
        ON cache_entries(expires_at);
      `);

      client.release();
      logger.info('✅ Database tables initialized successfully');
      
    } catch (error) {
      logger.error('❌ Database table initialization failed:', error.message);
      throw error;
    }
  }

  async query(text, params = []) {
    if (!this.isConnected) {
      throw new Error('Database not connected');
    }
    
    const start = Date.now();
    try {
      const result = await this.pool.query(text, params);
      const duration = Date.now() - start;
      logger.debug(`Query executed in ${duration}ms: ${text.substring(0, 100)}...`);
      return result;
    } catch (error) {
      logger.error('Database query error:', error.message);
      throw error;
    }
  }

  async transaction(callback) {
    const client = await this.pool.connect();
    
    try {
      await client.query('BEGIN');
      const result = await callback(client);
      await client.query('COMMIT');
      return result;
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  async close() {
    if (this.pool) {
      await this.pool.end();
      this.isConnected = false;
      logger.info('Database connection closed');
    }
  }

  isHealthy() {
    return this.isConnected;
  }
}

// Create singleton instance
const dbManager = new DatabaseManager();

export const connectDatabase = () => dbManager.connect();
export const getDatabase = () => dbManager;
export { dbManager as default };