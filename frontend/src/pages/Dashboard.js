import React, { useState, useEffect } from 'react';
import {
  Box,
  Card,
  CardContent,
  CardHeader,
  Grid,
  Typography,
  CircularProgress,
  Alert,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Chip,
  Button,
  Skeleton,
} from '@mui/material';
import { Refresh as RefreshIcon, Speed as SpeedIcon } from '@mui/icons-material';
import { apiService } from '../services/api';

const Dashboard = () => {
  const [loading, setLoading] = useState(true);
  const [quotes, setQuotes] = useState({});
  const [systemStatus, setSystemStatus] = useState(null);
  const [contracts, setContracts] = useState([]);
  const [error, setError] = useState(null);
  const [lastUpdated, setLastUpdated] = useState(null);

  useEffect(() => {
    loadInitialData();
    // Set up auto-refresh every 30 seconds
    const interval = setInterval(loadMarketData, 30000);
    return () => clearInterval(interval);
  }, []);

  const loadInitialData = async () => {
    await Promise.all([
      loadSystemStatus(),
      loadContracts(),
      loadMarketData()
    ]);
  };

  const loadSystemStatus = async () => {
    try {
      const health = await apiService.getSystemHealth();
      setSystemStatus(health);
    } catch (error) {
      console.error('Error loading system status:', error);
      setError('Failed to load system status');
    }
  };

  const loadContracts = async () => {
    try {
      const contractsData = await apiService.getContracts();
      setContracts(contractsData || []);
    } catch (error) {
      console.error('Error loading contracts:', error);
      // Fallback to default contracts
      setContracts([
        { symbol: 'CL=F', name: 'Crude Oil WTI' },
        { symbol: 'GC=F', name: 'Gold' },
        { symbol: 'ES=F', name: 'S&P 500 E-mini' },
        { symbol: 'NQ=F', name: 'Nasdaq-100 E-mini' },
        { symbol: 'ZN=F', name: '10-Year Treasury Note' },
        { symbol: 'ZC=F', name: 'Corn' },
      ]);
    }
  };

  const loadMarketData = async () => {
    setLoading(true);
    setError(null);
    
    try {
      // Get all quotes for the contracts
      const symbols = contracts.length > 0 ? contracts.map(c => c.symbol) : ['CL=F', 'GC=F', 'ES=F'];
      const quotesData = await apiService.getQuotes(symbols);
      
      // Transform the data to match our expected format
      console.log('Raw quotesData:', quotesData); // Debug log
      
      const formattedQuotes = {};
      // Handle different response structures
      const dataToProcess = quotesData?.data || quotesData;
      
      if (dataToProcess && typeof dataToProcess === 'object') {
        Object.entries(dataToProcess).forEach(([symbol, data]) => {
          if (data && typeof data === 'object' && symbol !== 'status' && symbol !== 'timestamp') {
            formattedQuotes[symbol] = {
              price: data.regularMarketPrice || data.price || 0,
              change: data.regularMarketChange || data.change || 0,
              change_percent: data.regularMarketChangePercent || data.changePercent || 0,
              volume: data.regularMarketVolume || data.volume || 0,
              timestamp: data.timestamp || new Date().toISOString(),
              market_open: data.marketState === 'REGULAR' || data.market_open !== false,
              previous_close: data.regularMarketPreviousClose || data.previousClose || data.previous_close,
              day_high: data.regularMarketDayHigh || data.high || data.day_high,
              day_low: data.regularMarketDayLow || data.low || data.day_low,
            };
          }
        });
      }
      
      console.log('Formatted quotes:', formattedQuotes); // Debug log
      
      setQuotes(formattedQuotes);
      setLastUpdated(new Date());
      
    } catch (error) {
      console.error('Error loading market data:', error);
      setError('Failed to load market data: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  const handleRefresh = async () => {
    await Promise.all([
      loadSystemStatus(),
      loadMarketData()
    ]);
  };

  const formatNumber = (num) => {
    if (typeof num !== 'number' || isNaN(num)) return 'N/A';
    return new Intl.NumberFormat().format(num);
  };

  const formatPrice = (price) => {
    if (typeof price !== 'number' || isNaN(price)) return 'N/A';
    return price.toFixed(2);
  };

  const formatPercent = (percent) => {
    if (typeof percent !== 'number' || isNaN(percent)) return '0.00';
    return percent.toFixed(2);
  };

  const getChangeColor = (change) => {
    if (change > 0) return 'success.main';
    if (change < 0) return 'error.main';
    return 'text.primary';
  };

  const getMarketStateColor = (isOpen) => {
    return isOpen ? 'success' : 'default';
  };

  return (
    <Box sx={{ p: 3 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
        <Typography variant="h4" sx={{ fontWeight: 'bold' }}>
          Trading Dashboard
        </Typography>
        <Button
          variant="outlined"
          startIcon={<RefreshIcon />}
          onClick={handleRefresh}
          disabled={loading}
        >
          Refresh
        </Button>
      </Box>

      {error && (
        <Alert severity="error" sx={{ mb: 3 }} onClose={() => setError(null)}>
          {error}
        </Alert>
      )}

      <Grid container spacing={3}>
        {/* System Status */}
        <Grid item xs={12} md={6} lg={4}>
          <Card>
            <CardHeader title="System Status" />
            <CardContent>
              {systemStatus ? (
                <Box>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 2 }}>
                    <Chip 
                      label={systemStatus.status} 
                      color={systemStatus.status === 'healthy' ? 'success' : 'error'} 
                      size="small" 
                    />
                    <Typography variant="body2" color="text.secondary">
                      v{systemStatus.version}
                    </Typography>
                  </Box>
                  
                  {systemStatus.components && (
                    <Box>
                      <Typography variant="subtitle2" gutterBottom>Components:</Typography>
                      {Object.entries(systemStatus.components).map(([key, value]) => (
                        <Box key={key} sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5 }}>
                          <Typography variant="body2" sx={{ textTransform: 'capitalize' }}>
                            {key.replace('_', ' ')}:
                          </Typography>
                          <Chip 
                            label={value} 
                            size="small" 
                            color={value === 'available' || value === 'connected' || value === 'active' ? 'success' : 'warning'}
                          />
                        </Box>
                      ))}
                    </Box>
                  )}
                </Box>
              ) : (
                <Box sx={{ textAlign: 'center', py: 2 }}>
                  <CircularProgress size={24} />
                  <Typography variant="body2" sx={{ mt: 1 }}>Loading status...</Typography>
                </Box>
              )}
            </CardContent>
          </Card>
        </Grid>

        {/* Quick Stats */}
        <Grid item xs={12} md={6} lg={4}>
          <Card>
            <CardHeader title="Market Overview" />
            <CardContent>
              {Object.keys(quotes).length > 0 ? (
                <Box>
                  <Typography variant="body2" color="text.secondary" gutterBottom>
                    Contracts Monitored: <strong>{Object.keys(quotes).length}</strong>
                  </Typography>
                  <Typography variant="body2" color="text.secondary" gutterBottom>
                    Markets Open: <strong>
                      {Object.values(quotes).filter(q => q.market_open).length} / {Object.keys(quotes).length}
                    </strong>
                  </Typography>
                  <Typography variant="body2" color="text.secondary" gutterBottom>
                    Last Updated: <strong>
                      {lastUpdated ? lastUpdated.toLocaleTimeString() : 'N/A'}
                    </strong>
                  </Typography>
                  <Box sx={{ mt: 2 }}>
                    <Chip 
                      icon={<SpeedIcon />}
                      label="Real-time Data Active" 
                      color="success" 
                      size="small" 
                      variant="outlined"
                    />
                  </Box>
                </Box>
              ) : (
                <Typography variant="body2" color="text.secondary">
                  No market data available
                </Typography>
              )}
            </CardContent>
          </Card>
        </Grid>

        {/* Live Quotes */}
        <Grid item xs={12}>
          <Card>
            <CardHeader 
              title="Live Futures Quotes"
              subheader="Real-time market data from backend API"
            />
            <CardContent>
              {loading && Object.keys(quotes).length === 0 ? (
                <Box>
                  {[...Array(6)].map((_, index) => (
                    <Skeleton key={index} variant="rectangular" height={60} sx={{ mb: 1 }} />
                  ))}
                </Box>
              ) : Object.keys(quotes).length > 0 ? (
                <TableContainer>
                  <Table>
                    <TableHead>
                      <TableRow>
                        <TableCell><strong>Contract</strong></TableCell>
                        <TableCell><strong>Price</strong></TableCell>
                        <TableCell><strong>Change</strong></TableCell>
                        <TableCell><strong>Change %</strong></TableCell>
                        <TableCell><strong>Volume</strong></TableCell>
                        <TableCell><strong>Day Range</strong></TableCell>
                        <TableCell><strong>Status</strong></TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {Object.entries(quotes).map(([symbol, quote]) => {
                        const contractNames = {
                          'CL=F': 'Crude Oil (WTI)',
                          'GC=F': 'Gold',
                          'ES=F': 'S&P 500 E-mini'
                        };
                        const contract = (Array.isArray(contracts) ? contracts.find(c => c.symbol === symbol) : null) || { name: contractNames[symbol] || 'Unknown' };
                        
                        return (
                          <TableRow key={symbol}>
                            <TableCell>
                              <Box>
                                <Typography variant="body1" fontWeight="bold">
                                  {symbol}
                                </Typography>
                                <Typography variant="body2" color="text.secondary">
                                  {contract.name}
                                </Typography>
                              </Box>
                            </TableCell>
                            <TableCell>
                              <Typography variant="h6">
                                ${formatPrice(quote.price)}
                              </Typography>
                            </TableCell>
                            <TableCell>
                              <Typography sx={{ color: getChangeColor(quote.change) }}>
                                {quote.change > 0 ? '+' : ''}{formatPrice(quote.change)}
                              </Typography>
                            </TableCell>
                            <TableCell>
                              <Typography sx={{ color: getChangeColor(quote.change) }}>
                                {quote.change_percent > 0 ? '+' : ''}{formatPercent(quote.change_percent)}%
                              </Typography>
                            </TableCell>
                            <TableCell>
                              <Typography variant="body2">
                                {formatNumber(quote.volume)}
                              </Typography>
                            </TableCell>
                            <TableCell>
                              <Typography variant="body2" color="text.secondary">
                                {quote.day_low && quote.day_high ? 
                                  `${formatPrice(quote.day_low)} - ${formatPrice(quote.day_high)}` : 
                                  'N/A'
                                }
                              </Typography>
                            </TableCell>
                            <TableCell>
                              <Chip
                                label={quote.market_open ? 'Open' : 'Closed'}
                                color={getMarketStateColor(quote.market_open)}
                                size="small"
                                variant="outlined"
                              />
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </TableContainer>
              ) : (
                <Box sx={{ textAlign: 'center', py: 4 }}>
                  <Typography variant="h6" color="text.secondary">
                    No market data available
                  </Typography>
                  <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                    Check backend connection and try refreshing
                  </Typography>
                  <Button 
                    variant="outlined" 
                    onClick={handleRefresh} 
                    sx={{ mt: 2 }}
                    startIcon={<RefreshIcon />}
                  >
                    Retry
                  </Button>
                </Box>
              )}
            </CardContent>
          </Card>
        </Grid>
      </Grid>
    </Box>
  );
};

export default Dashboard;