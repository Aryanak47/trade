import React, { createContext, useContext, useState, useEffect } from 'react';
import apiService from '../services/api';
import webSocketService from '../services/websocket';

const TradingContext = createContext();

export const useTradingContext = () => {
  const context = useContext(TradingContext);
  if (!context) {
    throw new Error('useTradingContext must be used within a TradingProvider');
  }
  return context;
};

export const TradingProvider = ({ children }) => {
  // State management
  const [quotes, setQuotes] = useState({});
  const [contracts, setContracts] = useState([]);
  const [signals, setSignals] = useState({});
  const [watchlist, setWatchlist] = useState([]);
  const [systemStatus, setSystemStatus] = useState(null);
  const [news, setNews] = useState([]);
  const [selectedContract, setSelectedContract] = useState('CL=F');
  const [connectionStatus, setConnectionStatus] = useState('disconnected');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Analysis state
  const [fundamentalAnalysis, setFundamentalAnalysis] = useState({});
  const [technicalAnalysis, setTechnicalAnalysis] = useState({});

  // Initialize data
  useEffect(() => {
    initializeData();
    setupWebSocket();
    
    return () => {
      webSocketService.disconnect();
    };
  }, []);

  const initializeData = async () => {
    try {
      setLoading(true);
      setError(null);

      // Load initial data in parallel
      const [
        quotesResponse,
        contractsResponse,
        signalsResponse,
        watchlistResponse,
        statusResponse,
        newsResponse
      ] = await Promise.allSettled([
        apiService.getQuotes(),
        apiService.getContracts(),
        apiService.getTradingSignals(),
        apiService.getWatchlist(),
        apiService.getSystemStatus(),
        apiService.getNews()
      ]);

      // Process results with better error handling and debug logging
      console.log('TradingContext - API responses:', {
        quotes: quotesResponse,
        contracts: contractsResponse
      });

      if (quotesResponse.status === 'fulfilled') {
        const rawQuotesData = quotesResponse.value?.data || quotesResponse.value;
        console.log('TradingContext - Raw quotes data:', rawQuotesData);
        
        // Map field names to match frontend expectations
        const formattedQuotes = {};
        if (rawQuotesData && typeof rawQuotesData === 'object') {
          Object.entries(rawQuotesData).forEach(([symbol, data]) => {
            if (data && typeof data === 'object') {
              formattedQuotes[symbol] = {
                price: data.price || 0,
                change: data.change || 0,
                changePercent: data.changePercent || 0,
                volume: data.volume || 0,
                timestamp: data.timestamp || new Date().toISOString(),
                marketState: data.marketState || 'UNKNOWN',
                previous_close: data.previousClose || 0,
                day_high: data.high || 0,
                day_low: data.low || 0,
                open: data.open || 0
              };
            }
          });
        }
        console.log('TradingContext - Formatted quotes:', formattedQuotes);
        setQuotes(formattedQuotes);
      }

      if (contractsResponse.status === 'fulfilled') {
        const contractsData = contractsResponse.value?.data || contractsResponse.value || [];
        console.log('TradingContext - Raw contracts data:', contractsData);
        
        // Convert object to array format if needed
        if (contractsData && typeof contractsData === 'object' && !Array.isArray(contractsData)) {
          const contractsArray = Object.entries(contractsData).map(([symbol, data]) => ({
            symbol: symbol,
            name: data.name,
            exchange: data.exchange,
            ...data
          }));
          console.log('TradingContext - Converted contracts to array:', contractsArray);
          setContracts(contractsArray);
        } else {
          setContracts(Array.isArray(contractsData) ? contractsData : []);
        }
      } else {
        // Set fallback contracts if API fails (only supported symbols)
        const fallbackContracts = [
          { symbol: 'CL=F', name: 'Crude Oil WTI' },
          { symbol: 'GC=F', name: 'Gold' },
          { symbol: 'ES=F', name: 'S&P 500 E-mini' }
        ];
        console.log('TradingContext - Using fallback contracts');
        setContracts(fallbackContracts);
      }

      if (signalsResponse.status === 'fulfilled') {
        const signalsData = signalsResponse.value?.data || signalsResponse.value || [];
        setSignals(Array.isArray(signalsData) ? signalsData : {});
      }

      if (watchlistResponse.status === 'fulfilled') {
        const watchlistData = watchlistResponse.value?.data || watchlistResponse.value || [];
        setWatchlist(Array.isArray(watchlistData) ? watchlistData : []);
      }

      if (statusResponse.status === 'fulfilled') {
        setSystemStatus(statusResponse.value?.data || statusResponse.value || null);
      }

      if (newsResponse.status === 'fulfilled') {
        const newsData = newsResponse.value?.data || newsResponse.value || {};
        const articles = newsData?.articles || [];
        setNews(Array.isArray(articles) ? articles : []);
      }

    } catch (err) {
      console.error('Error initializing data:', err);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const setupWebSocket = () => {
    // Connection status
    webSocketService.subscribeToConnection((data) => {
      setConnectionStatus(data.status);
    });

    // Price updates
    webSocketService.subscribeToPriceUpdates((data) => {
      if (data?.symbol && data?.data) {
        setQuotes(prev => ({
          ...prev,
          [data.symbol]: data.data
        }));
      }
    });

    // Signal updates
    webSocketService.subscribeToSignals((data) => {
      if (data?.data) {
        setSignals(data.data);
      } else if (data && typeof data === 'object') {
        setSignals(data);
      }
    });

    // News updates
    webSocketService.subscribeToNews((data) => {
      const articles = data?.data?.articles || data?.articles || [];
      if (Array.isArray(articles) && articles.length > 0) {
        setNews(prev => [...articles, ...prev].slice(0, 50)); // Keep latest 50
      }
    });

    // System status updates
    webSocketService.subscribeToSystemStatus((data) => {
      if (data?.data) {
        setSystemStatus(data.data);
      } else if (data) {
        setSystemStatus(data);
      }
    });

    // Analysis updates
    webSocketService.on('fundamentalAnalysis', (data) => {
      if (data?.symbol && data?.data) {
        setFundamentalAnalysis(prev => ({
          ...prev,
          [data.symbol]: data.data
        }));
      }
    });

    // Technical analysis updates
    webSocketService.on('technicalAnalysis', (data) => {
      if (data?.symbol && data?.data) {
        setTechnicalAnalysis(prev => ({
          ...prev,
          [data.symbol]: data.data
        }));
      }
    });

    // Connect WebSocket
    webSocketService.connect();
  };

  // API methods
  const refreshData = async () => {
    await initializeData();
  };

  const triggerAnalysis = async (symbol, type = 'both') => {
    try {
      const response = await apiService.triggerAnalysis(symbol, type);
      return response;
    } catch (err) {
      console.error('Error triggering analysis:', err);
      throw err;
    }
  };

  const getHistoricalData = async (symbol, days = 30, interval = '1h') => {
    try {
      console.log('TradingContext - getHistoricalData called with:', symbol, days, interval);
      const response = await apiService.getHistoricalData(symbol, days, interval);
      console.log('TradingContext - Raw response:', response);
      console.log('TradingContext - Response type:', typeof response, 'Is array:', Array.isArray(response));
      
      // The backend returns {data: {data: [...], symbol, interval}}
      // The axios interceptor extracts the outer data, so we get {data: [...], symbol, interval}
      if (response && response.data && Array.isArray(response.data)) {
        console.log('TradingContext - Returning response.data array with length:', response.data.length);
        return response.data;
      } else if (Array.isArray(response)) {
        console.log('TradingContext - Returning array with length:', response.length);
        return response;
      } else {
        console.error('TradingContext - Unexpected response format:', response);
        return [];
      }
    } catch (err) {
      console.error('Error getting historical data:', err);
      throw err;
    }
  };

  const getFundamentalAnalysis = async (symbol) => {
    try {
      console.log('TradingContext - getFundamentalAnalysis called with:', symbol);
      const response = await apiService.getFundamentalAnalysis(symbol);
      console.log('TradingContext - Fundamental analysis response:', response);
      
      // The axios interceptor already extracts the data
      const analysisData = response;
      setFundamentalAnalysis(prev => ({
        ...prev,
        [symbol]: analysisData
      }));
      return analysisData;
    } catch (err) {
      console.error('Error getting fundamental analysis:', err);
      throw err;
    }
  };

  const getTechnicalAnalysis = async (symbol, timeframe = '1h') => {
    try {
      console.log('TradingContext - getTechnicalAnalysis called with:', symbol, timeframe);
      const response = await apiService.getTechnicalAnalysis(symbol, timeframe);
      console.log('TradingContext - Technical analysis response:', response);
      
      // The axios interceptor already extracts the data
      const analysisData = response;
      setTechnicalAnalysis(prev => ({
        ...prev,
        [symbol]: analysisData
      }));
      return analysisData;
    } catch (err) {
      console.error('Error getting technical analysis:', err);
      throw err;
    }
  };

  const calculatePositionSize = async (params) => {
    try {
      const response = await apiService.calculatePositionSize(
        params.symbol,
        params.accountBalance,
        params.riskPercentage,
        params.entryPrice,
        params.stopLoss
      );
      return response.data;
    } catch (err) {
      console.error('Error calculating position size:', err);
      throw err;
    }
  };

  // Utility functions
  const getContractBySymbol = (symbol) => {
    return Array.isArray(contracts) ? contracts.find(c => c.symbol === symbol) : null;
  };

  const getQuoteBySymbol = (symbol) => {
    return quotes[symbol];
  };

  const getSignalBySymbol = (symbol) => {
    return signals[symbol];
  };

  const isOnWatchlist = (symbol) => {
    return watchlist.some(item => item.symbol === symbol);
  };

  const getActiveSignalsCount = () => {
    return Object.keys(signals).length;
  };

  const getWatchlistCount = () => {
    return watchlist.length;
  };

  // Context value
  const contextValue = {
    // State
    quotes,
    contracts,
    signals,
    watchlist,
    systemStatus,
    news,
    selectedContract,
    connectionStatus,
    loading,
    error,
    fundamentalAnalysis,
    technicalAnalysis,

    // Actions
    setSelectedContract,
    refreshData,
    triggerAnalysis,
    getHistoricalData,
    getFundamentalAnalysis,
    getTechnicalAnalysis,
    calculatePositionSize,

    // Utilities
    getContractBySymbol,
    getQuoteBySymbol,
    getSignalBySymbol,
    isOnWatchlist,
    getActiveSignalsCount,
    getWatchlistCount,

    // WebSocket status
    isConnected: connectionStatus === 'connected'
  };

  return (
    <TradingContext.Provider value={contextValue}>
      {children}
    </TradingContext.Provider>
  );
};

export default TradingContext;
