import yahooFinance from 'yahoo-finance2';
import config from '../config/index.js';
import logger from '../utils/logger.js';
import { marketData } from '../database/models.js';

class MarketDataFetcher {
  constructor() {
    this.isAvailable = true;
    this.supportedSymbols = Object.keys(config.CONTRACTS);
  }

  async getCurrentPrice(symbol) {
    try {
      logger.debug(`Fetching current price for ${symbol}...`);
      
      const quote = await yahooFinance.quote(symbol);
      
      if (!quote || !quote.regularMarketPrice) {
        logger.warn(`No price data available for ${symbol}`);
        return null;
      }

      const priceData = {
        symbol: symbol,
        price: quote.regularMarketPrice,
        change: quote.regularMarketChange || 0,
        changePercent: quote.regularMarketChangePercent || 0,
        volume: quote.regularMarketVolume || 0,
        previousClose: quote.regularMarketPreviousClose || 0,
        open: quote.regularMarketOpen || 0,
        high: quote.regularMarketDayHigh || 0,
        low: quote.regularMarketDayLow || 0,
        timestamp: new Date(),
        marketState: quote.marketState || 'UNKNOWN'
      };

      logger.debug(`✅ Current price for ${symbol}: $${priceData.price}`);
      return priceData;

    } catch (error) {
      logger.error(`❌ Failed to fetch current price for ${symbol}:`, error.message);
      throw error;
    }
  }

  async getHistoricalData(symbol, period = '30d', interval = '1d') {
    try {
      // Validate and fix interval - Yahoo Finance only supports 1d, 1wk, 1mo for historical data
      const validIntervals = ['1d', '1wk', '1mo'];
      if (!validIntervals.includes(interval)) {
        logger.warn(`Invalid interval ${interval}, using 1d instead`);
        interval = '1d';
      }
      
      logger.debug(`Fetching historical data for ${symbol} (${period}, ${interval})...`);
      
      const queryOptions = {
        period1: this.getPeriodStart(period),
        period2: new Date(),
        interval: interval
      };

      const result = await yahooFinance.historical(symbol, queryOptions);
      
      if (!result || result.length === 0) {
        logger.warn(`No historical data available for ${symbol}`);
        return [];
      }

      // Transform data to our format
      const transformedData = result.map(item => ({
        symbol: symbol,
        timestamp: item.date,
        open: item.open,
        high: item.high,
        low: item.low,
        close: item.close,
        volume: item.volume || 0,
        time_interval: interval
      }));

      logger.info(`✅ Retrieved ${transformedData.length} historical data points for ${symbol}`);
      
      // Store in database (optional if database is available)
      if (transformedData.length > 0) {
        try {
          await marketData.bulkInsert(transformedData);
          logger.debug(`Saved ${transformedData.length} data points to database`);
        } catch (dbError) {
          logger.warn(`Database storage failed, continuing with data: ${dbError.message}`);
        }
      }

      return transformedData;

    } catch (error) {
      logger.error(`❌ Failed to fetch historical data for ${symbol}:`, error.message);
      throw error;
    }
  }

  async getMultipleQuotes(symbols) {
    try {
      logger.debug(`Fetching quotes for ${symbols.length} symbols...`);
      
      const quotes = await yahooFinance.quote(symbols);
      const results = {};

      // Handle single symbol response
      if (!Array.isArray(quotes)) {
        const symbol = symbols[0];
        results[symbol] = this.transformQuote(symbol, quotes);
        return results;
      }

      // Handle multiple symbols response
      quotes.forEach((quote, index) => {
        const symbol = symbols[index];
        results[symbol] = this.transformQuote(symbol, quote);
      });

      logger.info(`✅ Retrieved quotes for ${Object.keys(results).length} symbols`);
      return results;

    } catch (error) {
      logger.error(`❌ Failed to fetch multiple quotes:`, error.message);
      throw error;
    }
  }

  transformQuote(symbol, quote) {
    if (!quote) return null;

    return {
      symbol: symbol,
      price: quote.regularMarketPrice || 0,
      change: quote.regularMarketChange || 0,
      changePercent: quote.regularMarketChangePercent || 0,
      volume: quote.regularMarketVolume || 0,
      previousClose: quote.regularMarketPreviousClose || 0,
      open: quote.regularMarketOpen || 0,
      high: quote.regularMarketDayHigh || 0,
      low: quote.regularMarketDayLow || 0,
      timestamp: new Date(),
      marketState: quote.marketState || 'UNKNOWN',
      currency: quote.currency || 'USD'
    };
  }

  getPeriodStart(period) {
    const now = new Date();
    const periodMap = {
      '1d': 1,
      '5d': 5,
      '1mo': 30,
      '3mo': 90,
      '6mo': 180,
      '1y': 365,
      '2y': 730,
      '5y': 1825,
      '10y': 3650,
      'ytd': this.getDaysSinceYearStart(),
      'max': 7300 // ~20 years
    };

    const days = periodMap[period] || 30;
    const startDate = new Date(now);
    startDate.setDate(startDate.getDate() - days);
    
    return startDate;
  }

  getDaysSinceYearStart() {
    const now = new Date();
    const yearStart = new Date(now.getFullYear(), 0, 1);
    const diff = now - yearStart;
    return Math.floor(diff / (1000 * 60 * 60 * 24));
  }

  async getLatestPriceFromDB(symbol) {
    try {
      return await marketData.getLatestPrice(symbol);
    } catch (error) {
      logger.error(`Error getting latest price from DB for ${symbol}:`, error.message);
      return null;
    }
  }

  async getHistoricalFromDB(symbol, interval = '1d', limit = 100) {
    try {
      return await marketData.getHistoricalData(symbol, interval, limit);
    } catch (error) {
      logger.error(`Error getting historical data from DB for ${symbol}:`, error.message);
      return [];
    }
  }

  async updateAllPrices() {
    logger.info('📈 Updating prices for all supported symbols...');
    
    try {
      const quotes = await this.getMultipleQuotes(this.supportedSymbols);
      const updatePromises = [];

      for (const [symbol, quote] of Object.entries(quotes)) {
        if (quote && quote.price > 0) {
          // Save current price as market data point
          const dataPoint = {
            symbol: symbol,
            timestamp: new Date(),
            open: quote.open,
            high: quote.high,
            low: quote.low,
            close: quote.price,
            volume: quote.volume,
            time_interval: '1m'
          };

          updatePromises.push(marketData.create(dataPoint).catch(err => {
            logger.debug(`Price update for ${symbol} skipped (duplicate):`, err.message);
          }));
        }
      }

      await Promise.allSettled(updatePromises);
      logger.info(`✅ Price updates completed for ${this.supportedSymbols.length} symbols`);
      
      return quotes;

    } catch (error) {
      logger.error('❌ Failed to update all prices:', error.message);
      throw error;
    }
  }

  async getMarketSummary() {
    try {
      const quotes = await this.getMultipleQuotes(this.supportedSymbols);
      const summary = {
        timestamp: new Date(),
        symbols: {},
        marketOverview: {
          totalSymbols: this.supportedSymbols.length,
          activeMarkets: 0,
          totalVolume: 0
        }
      };

      for (const [symbol, quote] of Object.entries(quotes)) {
        if (quote) {
          summary.symbols[symbol] = {
            name: config.CONTRACTS[symbol]?.name || symbol,
            price: quote.price,
            change: quote.change,
            changePercent: quote.changePercent,
            volume: quote.volume,
            marketState: quote.marketState
          };

          if (quote.marketState === 'REGULAR') {
            summary.marketOverview.activeMarkets++;
          }
          
          summary.marketOverview.totalVolume += quote.volume || 0;
        }
      }

      return summary;

    } catch (error) {
      logger.error('❌ Failed to get market summary:', error.message);
      throw error;
    }
  }

  isHealthy() {
    return this.isAvailable;
  }
}

export default new MarketDataFetcher();