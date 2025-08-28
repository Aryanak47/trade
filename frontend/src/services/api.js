// Enhanced API service for communicating with the backend
import axios from 'axios';

const API_BASE_URL = process.env.REACT_APP_API_URL || 'http://localhost:8001/api/v1';

// Create axios instance with default config
const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor
apiClient.interceptors.request.use(
  (config) => {
    console.log(`API Request: ${config.method?.toUpperCase()} ${config.url}`);
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response interceptor with enhanced error handling
apiClient.interceptors.response.use(
  (response) => {
    console.log('API Interceptor - Raw response:', response.data);
    // Handle successful responses - extract data if it exists
    if (response.data && (response.data.success === true || response.data.status === 'success')) {
      const extracted = response.data.data !== undefined ? response.data.data : response.data;
      console.log('API Interceptor - Extracted data:', typeof extracted, Array.isArray(extracted) ? `Array[${extracted.length}]` : extracted);
      return extracted;
    }
    console.log('API Interceptor - Returning raw data:', response.data);
    return response.data;
  },
  (error) => {
    console.error('API Error:', error);
    
    // Handle different types of errors
    if (error.response) {
      // Server responded with error status
      const errorMessage = error.response.data?.detail || 
                          error.response.data?.message || 
                          error.response.statusText || 
                          'Server error';
      throw new Error(`${error.response.status}: ${errorMessage}`);
    } else if (error.request) {
      // Network error
      throw new Error('Network error - unable to reach server. Make sure the backend is running on port 8001.');
    } else {
      // Other error
      throw new Error(error.message || 'Unknown error occurred');
    }
  }
);

export const apiService = {
  // Market Data
  getQuotes: async (symbols) => {
    try {
      // If no symbols provided, get quotes for all supported contracts only
      if (!symbols || symbols.length === 0) {
        const supportedSymbols = ['CL=F', 'GC=F', 'ES=F']; // Only supported symbols
        const response = await apiClient.get('/market/quotes', { 
          params: { symbols: supportedSymbols.join(',') } 
        });
        return response;
      }
      
      if (symbols && symbols.length === 1) {
        // Use single price endpoint for individual symbols
        const response = await apiClient.get(`/market/price/${symbols[0]}`);
        return [response]; // Wrap in array for consistency (response is already extracted by interceptor)
      }
      
      // For multiple symbols
      const response = await apiClient.get('/market/quotes', { 
        params: { symbols: symbols.join(',') } 
      });
      return response;
    } catch (error) {
      console.error('Error fetching quotes:', error);
      throw error;
    }
  },

  getContracts: async () => {
    try {
      const response = await apiClient.get('/market/contracts');
      return response;
    } catch (error) {
      console.error('Error fetching contracts:', error);
      // Return fallback contracts that match our Node.js backend
      return [
        { symbol: 'CL=F', name: 'Crude Oil WTI', category: 'Energy' },
        { symbol: 'GC=F', name: 'Gold', category: 'Metals' },
        { symbol: 'ES=F', name: 'S&P 500 E-mini', category: 'Equity Index' }
      ];
    }
  },

  getHistoricalData: async (symbol, period = '30d', interval = '1d') => {
    try {
      const response = await apiClient.get(`/market/historical/${symbol}`, {
        params: { period, interval }
      });
      console.log('Raw API response for historical data:', response);
      return response;
    } catch (error) {
      console.error('Error fetching historical data:', error);
      throw error;
    }
  },

  // Analysis with smart caching (15-minute cache)
  getFundamentalAnalysis: async (symbol) => {
    try {
      // First check for valid cached analysis (fast response)
      const cachedResponse = await apiClient.get(`/analysis/claude/${symbol}/cached`);
      if (cachedResponse.success) {
        // Using cached analysis
        return cachedResponse.data;
      }
    } catch (cacheError) {
      // No valid cache, will generate fresh analysis
    }

    try {
      // Generate fresh analysis if no valid cache
      const response = await apiClient.post(`/analysis/claude/${symbol}/generate`);
      return response;
    } catch (error) {
      console.warn(`Fresh Claude analysis for ${symbol} failed:`, error.message);
      
      // Return fallback analysis instead of throwing
      return {
        symbol: symbol,
        fundamental_bias: 'Neutral',
        primary_driver: 'Claude analysis temporarily unavailable',
        sentiment_score: 0.0,
        confidence: 0.0,
        time_horizon: 'unknown',
        reasoning: `Claude analysis failed: ${error.message}`,
        timestamp: new Date().toISOString(),
        api_status: 'unavailable',
        cached: false
      };
    }
  },

  // Get enhanced Claude analysis with web search
  getEnhancedAnalysis: async (symbol, useWebSearch = true) => {
    try {
      const response = await apiClient.post(`/analysis/claude/${symbol}/enhanced`, { useWebSearch });
      return response;
    } catch (error) {
      console.error(`Enhanced analysis for ${symbol} failed:`, error);
      throw error;
    }
  },

  // Compare standard vs enhanced analysis
  getAnalysisComparison: async (symbol) => {
    try {
      const response = await apiClient.post(`/analysis/claude/${symbol}/compare`);
      return response;
    } catch (error) {
      console.error(`Analysis comparison for ${symbol} failed:`, error);
      throw error;
    }
  },

  getTechnicalAnalysis: async (symbol, timeframe = '1h') => {
    try {
      return await apiClient.get(`/analysis/technical/${symbol}`, {
        params: { timeframe }
      });
    } catch (error) {
      console.error('Error fetching technical analysis:', error);
      throw error;
    }
  },

  getCombinedAnalysis: async () => {
    try {
      return await apiClient.get('/analysis/combined');
    } catch (error) {
      console.error('Error fetching combined analysis:', error);
      throw error;
    }
  },

  // News and Sentiment with fallback
  getNews: async (symbol, hours = 24, limit = 50) => {
    try {
      const params = { hours, limit };
      if (symbol) {
        // Get news for specific symbol
        const response = await apiClient.get(`/news/symbol/${symbol}`, { params });
        return response;
      } else {
        // Get general news
        const response = await apiClient.get('/news/', { params });
        return response;
      }
    } catch (error) {
      console.warn(`News data for ${symbol} failed:`, error.message);
      
      // Return fallback news structure
      return {
        articles: [],
        summary: {
          total_articles: 0,
          bullish_articles: 0,
          bearish_articles: 0,  
          neutral_articles: 0,
          avg_sentiment: 0,
          weighted_sentiment: 0,
          last_updated: new Date().toISOString()
        },
        cache_status: 'unavailable',
        error: error.message
      };
    }
  },

  getSentiment: async (symbol) => {
    try {
      return await apiClient.get(`/sentiment/${symbol}`);
    } catch (error) {
      console.error('Error fetching sentiment:', error);
      throw error;
    }
  },

  // Trading Signals
  getTradingSignals: async () => {
    try {
      return await apiClient.get('/signals');
    } catch (error) {
      console.error('Error fetching trading signals:', error);
      return [];
    }
  },

  getWatchlist: async () => {
    try {
      return await apiClient.get('/watchlist');
    } catch (error) {
      console.error('Error fetching watchlist:', error);
      return [];
    }
  },

  // System Health with fallback
  getSystemStatus: async () => {
    try {
      return await apiClient.get('/system/status');
    } catch (error) {
      console.error('Error fetching system status:', error);
      throw error;
    }
  },

  getSystemHealth: async () => {
    try {
      // Use the root health endpoint that we know works
      const response = await axios.get('http://localhost:8001/health');
      return response.data;
    } catch (error) {
      console.error('Error fetching system health:', error);
      return {
        status: 'error',
        message: 'Unable to connect to backend',
        error: error.message
      };
    }
  },

  // Manual triggers
  triggerAnalysis: async (symbol, analysisType = 'both') => {
    try {
      return await apiClient.post(`/analysis/trigger/${symbol}`, {}, {
        params: { analysis_type: analysisType }
      });
    } catch (error) {
      console.error('Error triggering analysis:', error);
      throw error;
    }
  },

  refreshSystem: async () => {
    try {
      return await apiClient.post('/system/refresh');
    } catch (error) {
      console.error('Error refreshing system:', error);
      throw error;
    }
  },

  // Enhanced News Analysis APIs
  sendCustomAnalysis: async (symbol, customNewsData, customPrompt = null) => {
    try {
      return await apiClient.post('/analysis/custom', {
        symbol,
        custom_news_data: customNewsData,
        custom_prompt: customPrompt
      });
    } catch (error) {
      console.error('Error sending custom analysis:', error);
      throw error;
    }
  },

  getAnalysisHistory: async (limit = 10) => {
    try {
      const response = await apiClient.get('/analysis/history', { params: { limit } });
      return response;
    } catch (error) {
      console.warn('Analysis history unavailable:', error.message);
      return [];
    }
  },

  // Utility methods
  testConnection: async () => {
    try {
      const response = await axios.get('http://localhost:8001/health');
      return response.data.status === 'healthy';
    } catch (error) {
      return false;
    }
  },

  // Position sizing
  calculatePositionSize: async (symbol, accountBalance, riskPercentage, entryPrice, stopLoss) => {
    try {
      return await apiClient.post('/position/calculate', {
        symbol,
        account_balance: accountBalance,
        risk_percentage: riskPercentage,
        entry_price: entryPrice,
        stop_loss: stopLoss
      });
    } catch (error) {
      console.error('Error calculating position size:', error);
      throw error;
    }
  },

  // Analyze selected articles
  analyzeSelectedArticles: async (symbol, selectedArticles, customPrompt = null) => {
    try {
      const response = await apiClient.post(`/analysis/claude/${symbol}/selected-articles`, {
        articles: selectedArticles,
        prompt: customPrompt
      });
      return response;
    } catch (error) {
      console.error('Error analyzing selected articles:', error);
      
      // Check if it's a token limit error
      if (error.message && error.message.includes('token limit')) {
        throw new Error(error.message);
      }
      
      // Return fallback response for other errors
      return {
        success: false,
        error: error.message || 'Analysis failed',
        data: {
          symbol: symbol,
          fundamental_bias: 'Neutral',
          primary_driver: 'Analysis unavailable',
          sentiment_score: 0.0,
          confidence: 0.0,
          time_horizon: 'unknown',
          reasoning: `Selected articles analysis failed: ${error.message}`,
          timestamp: new Date().toISOString(),
          api_status: 'error'
        }
      };
    }
  },

  // Statistics
  getOverviewStats: async () => {
    try {
      return await apiClient.get('/stats/overview');
    } catch (error) {
      console.error('Error fetching overview stats:', error);
      return {
        contracts_monitored: 0,
        analysis_count: 0,
        last_update: new Date().toISOString()
      };
    }
  }
};

export { apiClient };
export default apiService;