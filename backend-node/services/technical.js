import logger from '../utils/logger.js';

class TechnicalAnalyzer {
  constructor() {
    this.isAvailable = true;
  }

  /**
   * Generate basic technical analysis for a symbol
   * This is a simplified implementation that can be enhanced later
   */
  async generateTechnicalAnalysis(symbol, marketData, historicalData, timeframe = '1d') {
    try {
      if (!marketData) {
        throw new Error('Market data required for technical analysis');
      }

      const analysis = {
        symbol: symbol,
        timeframe: timeframe,
        timestamp: new Date().toISOString(),
        signal: 'HOLD',
        confidence: 0.5,
        primary_pattern: 'Consolidation',
        entry_price: marketData.close || marketData.price,
        reasoning: 'Basic technical analysis based on current market conditions',
        
        // Basic indicators (simplified calculations)
        indicators: {
          RSI: this.calculateRSI(historicalData),
          MACD: this.calculateMACD(historicalData),
          EMA_20: this.calculateEMA(historicalData, 20),
          EMA_50: this.calculateEMA(historicalData, 50)
        },
        
        // Support and resistance levels (basic calculation)
        support_levels: this.calculateSupportLevels(marketData, historicalData),
        resistance_levels: this.calculateResistanceLevels(marketData, historicalData),
        
        // Risk management
        stop_loss: this.calculateStopLoss(marketData),
        take_profit: this.calculateTakeProfit(marketData),
        risk_reward: {
          ratio: '1:2'
        }
      };

      // Determine signal based on basic rules
      analysis.signal = this.determineSignal(analysis.indicators, marketData);
      analysis.confidence = this.calculateConfidence(analysis.indicators);

      logger.info(`✅ Generated technical analysis for ${symbol}: ${analysis.signal} (${(analysis.confidence * 100).toFixed(0)}%)`);
      
      return analysis;

    } catch (error) {
      logger.error(`❌ Failed to generate technical analysis for ${symbol}:`, error.message);
      
      // Return fallback analysis
      return {
        symbol: symbol,
        timeframe: timeframe,
        timestamp: new Date().toISOString(),
        signal: 'HOLD',
        confidence: 0.0,
        primary_pattern: 'Analysis unavailable',
        entry_price: marketData?.close || marketData?.price || 0,
        reasoning: `Technical analysis failed: ${error.message}`,
        error: true,
        indicators: {},
        support_levels: [],
        resistance_levels: [],
        stop_loss: null,
        take_profit: null,
        risk_reward: { ratio: 'N/A' }
      };
    }
  }

  /**
   * Calculate RSI (Relative Strength Index) - simplified
   */
  calculateRSI(historicalData) {
    if (!historicalData || historicalData.length < 14) {
      return 50; // Neutral RSI when insufficient data
    }
    
    try {
      const closes = historicalData.slice(-14).map(d => d.Close || d.close || 0);
      let gains = 0;
      let losses = 0;
      
      for (let i = 1; i < closes.length; i++) {
        const change = closes[i] - closes[i - 1];
        if (change > 0) {
          gains += change;
        } else {
          losses += Math.abs(change);
        }
      }
      
      const avgGain = gains / 13;
      const avgLoss = losses / 13;
      
      if (avgLoss === 0) return 100;
      
      const rs = avgGain / avgLoss;
      const rsi = 100 - (100 / (1 + rs));
      
      return Math.round(rsi * 10) / 10;
    } catch (error) {
      logger.warn('RSI calculation failed:', error.message);
      return 50;
    }
  }

  /**
   * Calculate MACD - simplified
   */
  calculateMACD(historicalData) {
    if (!historicalData || historicalData.length < 26) {
      return 0;
    }
    
    try {
      const closes = historicalData.slice(-26).map(d => d.Close || d.close || 0);
      const ema12 = this.calculateEMAFromArray(closes, 12);
      const ema26 = this.calculateEMAFromArray(closes, 26);
      
      return Math.round((ema12 - ema26) * 100) / 100;
    } catch (error) {
      logger.warn('MACD calculation failed:', error.message);
      return 0;
    }
  }

  /**
   * Calculate EMA (Exponential Moving Average)
   */
  calculateEMA(historicalData, period) {
    if (!historicalData || historicalData.length < period) {
      return null;
    }
    
    try {
      const closes = historicalData.slice(-period).map(d => d.Close || d.close || 0);
      return this.calculateEMAFromArray(closes, period);
    } catch (error) {
      logger.warn(`EMA${period} calculation failed:`, error.message);
      return null;
    }
  }

  /**
   * Helper function to calculate EMA from array
   */
  calculateEMAFromArray(values, period) {
    const k = 2 / (period + 1);
    let ema = values[0];
    
    for (let i = 1; i < values.length; i++) {
      ema = (values[i] * k) + (ema * (1 - k));
    }
    
    return Math.round(ema * 100) / 100;
  }

  /**
   * Calculate basic support levels
   */
  calculateSupportLevels(marketData, historicalData) {
    if (!marketData) return [];
    
    const currentPrice = marketData.close || marketData.price || 0;
    const low = marketData.low || currentPrice;
    
    return [
      Math.round((low * 0.98) * 100) / 100,
      Math.round((low * 0.95) * 100) / 100
    ];
  }

  /**
   * Calculate basic resistance levels
   */
  calculateResistanceLevels(marketData, historicalData) {
    if (!marketData) return [];
    
    const currentPrice = marketData.close || marketData.price || 0;
    const high = marketData.high || currentPrice;
    
    return [
      Math.round((high * 1.02) * 100) / 100,
      Math.round((high * 1.05) * 100) / 100
    ];
  }

  /**
   * Calculate stop loss level
   */
  calculateStopLoss(marketData) {
    if (!marketData) return null;
    
    const currentPrice = marketData.close || marketData.price || 0;
    const low = marketData.low || currentPrice;
    
    // Set stop loss 2% below recent low
    return Math.round((low * 0.98) * 100) / 100;
  }

  /**
   * Calculate take profit level
   */
  calculateTakeProfit(marketData) {
    if (!marketData) return null;
    
    const currentPrice = marketData.close || marketData.price || 0;
    const high = marketData.high || currentPrice;
    
    // Set take profit 4% above recent high (2:1 risk/reward)
    return Math.round((high * 1.04) * 100) / 100;
  }

  /**
   * Determine trading signal based on indicators
   */
  determineSignal(indicators, marketData) {
    try {
      const rsi = indicators.RSI || 50;
      const macd = indicators.MACD || 0;
      const ema20 = indicators.EMA_20;
      const ema50 = indicators.EMA_50;
      const currentPrice = marketData?.close || marketData?.price || 0;

      let bullishSignals = 0;
      let bearishSignals = 0;

      // RSI signals
      if (rsi < 30) bullishSignals++; // Oversold
      if (rsi > 70) bearishSignals++; // Overbought

      // MACD signals
      if (macd > 0) bullishSignals++;
      if (macd < 0) bearishSignals++;

      // EMA signals
      if (ema20 && ema50 && currentPrice > ema20 && ema20 > ema50) {
        bullishSignals++;
      } else if (ema20 && ema50 && currentPrice < ema20 && ema20 < ema50) {
        bearishSignals++;
      }

      // Determine final signal
      if (bullishSignals > bearishSignals + 1) return 'BUY';
      if (bearishSignals > bullishSignals + 1) return 'SELL';
      return 'HOLD';
      
    } catch (error) {
      logger.warn('Signal determination failed:', error.message);
      return 'HOLD';
    }
  }

  /**
   * Calculate confidence level based on indicators alignment
   */
  calculateConfidence(indicators) {
    try {
      const rsi = indicators.RSI || 50;
      const macd = indicators.MACD || 0;
      
      let confidence = 0.5; // Base confidence
      
      // RSI confidence adjustments
      if (rsi < 20 || rsi > 80) confidence += 0.2; // Strong oversold/overbought
      else if (rsi < 30 || rsi > 70) confidence += 0.1; // Moderate levels
      
      // MACD confidence adjustments
      if (Math.abs(macd) > 1) confidence += 0.1; // Strong MACD signal
      
      // Cap confidence at reasonable levels
      return Math.min(0.85, Math.max(0.3, confidence));
      
    } catch (error) {
      logger.warn('Confidence calculation failed:', error.message);
      return 0.5;
    }
  }

  /**
   * Check if technical analysis service is healthy
   */
  isHealthy() {
    return this.isAvailable;
  }
}

export default new TechnicalAnalyzer();