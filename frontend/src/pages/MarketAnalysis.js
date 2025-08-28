import React, { useState, useEffect } from 'react';
import {
  Grid,
  Typography,
  Box,
  Card,
  CardContent,
  CardHeader,
  Button,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Chip,
  Accordion,
  AccordionSummary,
  AccordionDetails,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  CircularProgress,
  Alert,
  Divider
} from '@mui/material';
import {
  TrendingUp,
  TrendingDown,
  Remove as FlatIcon,
  Refresh as RefreshIcon,
  ExpandMore as ExpandMoreIcon,
  Psychology as PsychologyIcon,
  TrendingUp as TrendingUpIcon,
  Analytics as AnalyticsIcon
} from '@mui/icons-material';
import { useTradingContext } from '../services/TradingContext';
import PriceChart from '../components/PriceChart';
import TimeframeSelector from '../components/TimeframeSelector';
import apiService from '../services/api';


const MarketAnalysis = () => {
  const {
    quotes,
    contracts,
    selectedContract,
    setSelectedContract,
    getHistoricalData,
    refreshData
  } = useTradingContext();

  // Chart state
  const [chartData, setChartData] = useState([]);
  const [chartLoading, setChartLoading] = useState(false);
  const [chartPeriod, setChartPeriod] = useState('7');
  const [chartInterval, setChartInterval] = useState('1d');

  // Analysis state
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [fundamentalData, setFundamentalData] = useState(null);
  const [technicalData, setTechnicalData] = useState(null);
  const [timeframe, setTimeframe] = useState('1d');
  const [lastUpdated, setLastUpdated] = useState(null);
  const [cacheStatus, setCacheStatus] = useState('unknown');


  // Load chart data when contract or chart settings change
  useEffect(() => {
    loadChartData();
  }, [selectedContract, chartPeriod, chartInterval]);

  const loadChartData = async () => {
    if (!selectedContract) return;
    
    setChartLoading(true);
    try {
      const dataArray = await getHistoricalData(selectedContract, parseInt(chartPeriod), chartInterval);
      
      if (Array.isArray(dataArray) && dataArray.length > 0) {
        const formattedData = dataArray.map((item) => ({
          timestamp: item.Datetime || item.Date || item.timestamp,
          Close: item.Close || item.close,
          High: item.High || item.high,
          Low: item.Low || item.low,
          Open: item.Open || item.open,
          Volume: item.Volume || item.volume
        }));
        
        setChartData(formattedData);
      } else {
        setChartData([]);
      }
    } catch (err) {
      console.error('Error loading chart data:', err);
      setChartData([]);
    } finally {
      setChartLoading(false);
    }
  };

  const loadAnalysisData = async () => {
    if (!selectedContract || loading) return;
    
    setLoading(true);
    setError(null);
    
    try {
      // Load technical analysis automatically (it's fast and doesn't use Claude API)
      const technicalResult = await Promise.allSettled([
        apiService.getTechnicalAnalysis(selectedContract, timeframe)
      ]);
      
      // Handle technical analysis result
      if (technicalResult[0].status === 'fulfilled') {
        const technicalValue = technicalResult[0].value;
        setTechnicalData(technicalValue);
      } else {
        setTechnicalData({
          signal: 'HOLD',
          confidence: 0,
          reasoning: technicalResult[0].reason?.message || 'Unknown error',
          timestamp: new Date().toISOString(),
          error: true
        });
      }

      // For fundamental analysis, try to get cached data only (no fresh generation)
      try {
        const cachedFundamental = await apiService.getFundamentalAnalysis(selectedContract);
        if (cachedFundamental && !cachedFundamental.error) {
          setFundamentalData(cachedFundamental);
          setCacheStatus(cachedFundamental?.cache_status || 'cached');
        } else {
          // No cached data available - show prompt to generate
          setFundamentalData(null);
        }
      } catch (fundamentalError) {
        // No cached data or API error - show prompt to generate
        setFundamentalData(null);
        // No cached fundamental analysis available
      }
      
      setLastUpdated(new Date());
      
    } catch (err) {
      setError(err.message);
      console.error('Error loading analysis:', err);
      
      // Set fallback technical data
      setTechnicalData({
        signal: 'HOLD',
        confidence: 0,
        reasoning: 'Failed to connect to technical analysis service',
        timestamp: new Date().toISOString(),
        error: true
      });
      
      // Leave fundamental as null so it shows "Click Analyze" message
      setFundamentalData(null);
    } finally {
      setLoading(false);
    }
  };

  const triggerNewAnalysis = async () => {
    if (!selectedContract || loading) return;
    
    setLoading(true);
    try {
      await apiService.triggerAnalysis(selectedContract, 'both');
      await loadAnalysisData();
    } catch (err) {
      setError(err.message);
      console.error('Error triggering analysis:', err);
    } finally {
      setLoading(false);
    }
  };

  // Utility functions from Market.js
  const formatPrice = (price) => {
    if (typeof price !== 'number') return 'N/A';
    return `$${price.toFixed(2)}`;
  };

  const getPriceChange = (quote) => {
    if (!quote || typeof quote.change !== 'number') return { change: 0, changePercent: 0, trend: 'flat' };
    
    const change = quote.change;
    const changePercent = quote.changePercent || 0;
    
    return {
      change: change.toFixed(2),
      changePercent: typeof changePercent === 'number' ? changePercent.toFixed(2) : '0.00',
      trend: change > 0 ? 'up' : change < 0 ? 'down' : 'flat'
    };
  };

  const getTrendIcon = (trend) => {
    switch (trend) {
      case 'up': return <TrendingUp color="success" />;
      case 'down': return <TrendingDown color="error" />;
      default: return <FlatIcon color="action" />;
    }
  };

  const getTrendColor = (trend) => {
    switch (trend) {
      case 'up': return 'success';
      case 'down': return 'error';
      default: return 'default';
    }
  };

  // Utility functions from Analysis.js
  const getBiasColor = (bias) => {
    if (!bias) return 'default';
    if (bias.toLowerCase().includes('bullish')) return 'success';
    if (bias.toLowerCase().includes('bearish')) return 'error';
    return 'warning';
  };

  const getSignalColor = (signal) => {
    if (!signal) return 'default';
    if (signal === 'BUY') return 'success';
    if (signal === 'SELL') return 'error';
    return 'warning';
  };

  const formatTimestamp = (timestamp) => {
    if (!timestamp) return 'N/A';
    return new Date(timestamp).toLocaleString();
  };


  return (
    <Box>
      {/* Header */}
      <Box sx={{ mb: 3, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Box>
          <Typography variant="h4" fontWeight="bold">
            Market Data & Analysis
          </Typography>
          {lastUpdated && (
            <Typography variant="body2" color="text.secondary">
              Last updated: {lastUpdated.toLocaleTimeString()} 
              {cacheStatus && (
                <Chip 
                  size="small" 
                  label={cacheStatus === 'fresh' ? '🔄 Fresh' : 
                         cacheStatus === 'cached' ? '⚡ Cached' : 
                         cacheStatus === 'database_cached' ? '💾 DB Cache' : '❓ Unknown'}
                  color={cacheStatus === 'fresh' ? 'success' : 'info'}
                  sx={{ ml: 1 }}
                />
              )}
            </Typography>
          )}
        </Box>
        <Box sx={{ display: 'flex', gap: 2, alignItems: 'center' }}>
          <FormControl size="small" sx={{ minWidth: 200 }}>
            <InputLabel>Select Contract</InputLabel>
            <Select
              value={selectedContract}
              label="Select Contract"
              onChange={(e) => setSelectedContract(e.target.value)}
            >
              {contracts.map((contract) => (
                <MenuItem key={contract.symbol} value={contract.symbol}>
                  {contract.symbol} - {contract.name}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
          
          <Button 
            variant="outlined" 
            startIcon={<RefreshIcon />}
            onClick={refreshData}
          >
            Refresh Data
          </Button>
        </Box>
      </Box>

      {/* Combined Market Data and Analysis */}
      <Grid container spacing={3}>
        {/* Left Column - Chart and Current Quote */}
        <Grid item xs={12} lg={8}>
          {/* Chart Section */}
          <Card sx={{ mb: 3 }}>
            <CardContent>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                <Typography variant="h6" sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  📈 Price Chart - {selectedContract}
                </Typography>
                <Box sx={{ display: 'flex', gap: 2, alignItems: 'center' }}>
                  <FormControl size="small" sx={{ minWidth: 100 }}>
                    <InputLabel>Period</InputLabel>
                    <Select
                      value={chartPeriod}
                      label="Period"
                      onChange={(e) => setChartPeriod(e.target.value)}
                    >
                      <MenuItem value="1">1 Day</MenuItem>
                      <MenuItem value="7">7 Days</MenuItem>
                      <MenuItem value="30">30 Days</MenuItem>
                      <MenuItem value="90">90 Days</MenuItem>
                    </Select>
                  </FormControl>

                  <FormControl size="small" sx={{ minWidth: 100 }}>
                    <InputLabel>Interval</InputLabel>
                    <Select
                      value={chartInterval}
                      label="Interval"
                      onChange={(e) => setChartInterval(e.target.value)}
                    >
                      <MenuItem value="1m">1 Min</MenuItem>
                      <MenuItem value="5m">5 Min</MenuItem>
                      <MenuItem value="15m">15 Min</MenuItem>
                      <MenuItem value="1h">1 Hour</MenuItem>
                      <MenuItem value="1d">1 Day</MenuItem>
                    </Select>
                  </FormControl>
                </Box>
              </Box>

              <PriceChart
                title={`${selectedContract} Price Chart`}
                data={chartData}
                loading={chartLoading}
                height={400}
              />
            </CardContent>
          </Card>

          {/* Analysis Cards Row */}
          <Grid container spacing={2}>
            <Grid item xs={12} md={6}>
              <Card sx={{ height: '100%' }}>
                <CardHeader
                  title="Fundamental Analysis"
                  avatar={<PsychologyIcon color="primary" />}
                  sx={{ pb: 1 }}
                />
                <CardContent sx={{ pt: 0 }}>
                  {fundamentalData ? (
                    <Box>
                      <Box sx={{ display: 'flex', gap: 1, mb: 2, flexWrap: 'wrap' }}>
                        <Chip
                          label={fundamentalData.fundamental_bias || 'No Bias'}
                          color={fundamentalData.error ? 'error' : getBiasColor(fundamentalData.fundamental_bias)}
                          variant="outlined"
                          size="small"
                        />
                        <Chip
                          label={`${((fundamentalData.confidence || 0) * 100).toFixed(0)}%`}
                          color={fundamentalData.error ? 'error' : 'info'}
                          variant="outlined"
                          size="small"
                        />
                      </Box>
                      
                      <Typography variant="body2" color="text.secondary" gutterBottom>
                        <strong>Driver:</strong> {(fundamentalData.primary_driver || 'N/A').substring(0, 60)}...
                      </Typography>
                      
                      {fundamentalData.reasoning && (
                        <Typography variant="body2" sx={{ fontSize: '0.8rem', mt: 1 }}>
                          {fundamentalData.reasoning.substring(0, 150)}...
                        </Typography>
                      )}
                    </Box>
                  ) : (
                    <Box>
                      <Typography color="text.secondary" variant="body2">
                        Click "Analyze Market" to generate Claude AI analysis.
                      </Typography>
                    </Box>
                  )}
                </CardContent>
              </Card>
            </Grid>

            <Grid item xs={12} md={6}>
              <Card sx={{ height: '100%' }}>
                <CardHeader
                  title="Technical Analysis"
                  avatar={<TrendingUpIcon color="secondary" />}
                  sx={{ pb: 1 }}
                />
                <CardContent sx={{ pt: 0 }}>
                  {technicalData ? (
                    <Box>
                      <Box sx={{ display: 'flex', gap: 1, mb: 2, flexWrap: 'wrap' }}>
                        <Chip
                          label={technicalData.signal || 'No Signal'}
                          color={getSignalColor(technicalData.signal)}
                          variant="outlined"
                          size="small"
                        />
                        <Chip
                          label={`${((technicalData.confidence || 0) * 100).toFixed(0)}%`}
                          color="info"
                          variant="outlined"
                          size="small"
                        />
                      </Box>
                      
                      <Typography variant="body2" color="text.secondary" gutterBottom>
                        <strong>Pattern:</strong> {technicalData.primary_pattern || 'N/A'}
                      </Typography>
                      
                      <Typography variant="body2" color="text.secondary" gutterBottom>
                        <strong>Entry:</strong> ${technicalData.entry_price?.toFixed(2) || 'N/A'}
                      </Typography>
                      
                      {technicalData.reasoning && (
                        <Typography variant="body2" sx={{ fontSize: '0.8rem', mt: 1 }}>
                          {technicalData.reasoning.substring(0, 100)}...
                        </Typography>
                      )}
                    </Box>
                  ) : (
                    <Typography color="text.secondary" variant="body2">
                      No technical analysis available.
                    </Typography>
                  )}
                </CardContent>
              </Card>
            </Grid>
          </Grid>
        </Grid>

        {/* Right Column - Current Quote and Analysis Controls */}
        <Grid item xs={12} lg={4}>
          {/* Current Quote */}
          <Card sx={{ mb: 3 }}>
            <CardContent>
              <Typography variant="h6" gutterBottom sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                💰 Current Quote
              </Typography>
              
              {quotes[selectedContract] ? (
                <Box>
                  <Typography variant="h2" fontWeight="bold" color="primary.main" sx={{ fontSize: '2rem' }}>
                    {formatPrice(quotes[selectedContract].price)}
                  </Typography>
                  
                  {(() => {
                    const priceChange = getPriceChange(quotes[selectedContract]);
                    return (
                      <Box sx={{ display: 'flex', alignItems: 'center', mt: 1, gap: 1 }}>
                        {getTrendIcon(priceChange.trend)}
                        <Chip
                          label={`${priceChange.change} (${priceChange.changePercent}%)`}
                          color={getTrendColor(priceChange.trend)}
                          variant="outlined"
                          size="small"
                        />
                      </Box>
                    );
                  })()}

                  <Divider sx={{ my: 2 }} />

                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                      <Typography variant="body2" color="text.secondary">Previous Close</Typography>
                      <Typography variant="body2" fontWeight="bold">{formatPrice(quotes[selectedContract].previous_close)}</Typography>
                    </Box>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                      <Typography variant="body2" color="text.secondary">Day High</Typography>
                      <Typography variant="body2" fontWeight="bold" color="success.main">{formatPrice(quotes[selectedContract].day_high)}</Typography>
                    </Box>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                      <Typography variant="body2" color="text.secondary">Day Low</Typography>
                      <Typography variant="body2" fontWeight="bold" color="error.main">{formatPrice(quotes[selectedContract].day_low)}</Typography>
                    </Box>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                      <Typography variant="body2" color="text.secondary">Volume</Typography>
                      <Typography variant="body2" fontWeight="bold">{quotes[selectedContract].volume?.toLocaleString() || 'N/A'}</Typography>
                    </Box>
                  </Box>
                </Box>
              ) : (
                <Typography color="text.secondary">
                  No quote data available
                </Typography>
              )}
            </CardContent>
          </Card>

          {/* Analysis Controls */}
          <Card sx={{ mb: 3 }}>
            <CardContent>
              <Typography variant="h6" gutterBottom sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                🧠 AI Analysis Controls
              </Typography>
              
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                <TimeframeSelector
                  value={timeframe}
                  onChange={setTimeframe}
                  label="Analysis Timeframe"
                  showDescription={false}
                  size="small"
                />
                
                <Button 
                  variant="contained"
                  startIcon={<AnalyticsIcon />}
                  onClick={loadAnalysisData}
                  disabled={loading}
                  fullWidth
                  sx={{ py: 1.5 }}
                >
                  {loading ? 'Analyzing...' : 'Analyze Market'}
                </Button>
                
                <Button 
                  variant="outlined" 
                  startIcon={<RefreshIcon />}
                  onClick={triggerNewAnalysis}
                  disabled={loading}
                  fullWidth
                  size="small"
                >
                  {loading ? 'Loading...' : 'Fresh Analysis'}
                </Button>

                {lastUpdated && (
                  <Box sx={{ mt: 1 }}>
                    <Typography variant="caption" color="text.secondary" display="block">
                      Last updated: {lastUpdated.toLocaleTimeString()}
                    </Typography>
                    {cacheStatus && (
                      <Chip 
                        size="small" 
                        label={cacheStatus === 'fresh' ? '🔄 Fresh' : 
                               cacheStatus === 'cached' ? '⚡ Cached' : 
                               cacheStatus === 'database_cached' ? '💾 DB Cache' : '❓ Unknown'}
                        color={cacheStatus === 'fresh' ? 'success' : 'info'}
                        sx={{ mt: 0.5, fontSize: '0.7rem' }}
                      />
                    )}
                  </Box>
                )}
              </Box>

              {/* Error Alert */}
              {error && (
                <Alert severity="error" sx={{ mt: 2, fontSize: '0.8rem' }}>
                  {error}
                </Alert>
              )}

              {/* Loading State */}
              {loading && (
                <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 2, mt: 2, py: 2 }}>
                  <CircularProgress size={20} />
                  <Typography variant="body2" color="text.secondary">
                    Generating analysis...
                  </Typography>
                </Box>
              )}
            </CardContent>
          </Card>

          {/* Quick Stats */}
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                📊 Market Overview
              </Typography>
              
              <TableContainer component={Paper} sx={{ backgroundColor: 'transparent' }}>
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell><strong>Contract</strong></TableCell>
                      <TableCell align="right"><strong>Price</strong></TableCell>
                      <TableCell align="center"><strong>Trend</strong></TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {contracts.map((contract) => {
                      const quote = quotes[contract.symbol];
                      const priceChange = quote ? getPriceChange(quote) : { change: 0, changePercent: 0, trend: 'flat' };
                      
                      return (
                        <TableRow 
                          key={contract.symbol}
                          hover
                          sx={{ 
                            cursor: 'pointer',
                            backgroundColor: selectedContract === contract.symbol ? 'action.selected' : 'transparent'
                          }}
                          onClick={() => setSelectedContract(contract.symbol)}
                        >
                          <TableCell>
                            <Box>
                              <Typography variant="body2" fontWeight="bold" color="primary.main">
                                {contract.symbol}
                              </Typography>
                              <Typography variant="caption" color="text.secondary">
                                {contract.name}
                              </Typography>
                            </Box>
                          </TableCell>
                          <TableCell align="right">
                            <Box>
                              <Typography variant="body2" fontWeight="bold">
                                {quote ? formatPrice(quote.price) : 'N/A'}
                              </Typography>
                              <Typography variant="caption" color={getTrendColor(priceChange.trend) + '.main'}>
                                {priceChange.changePercent}%
                              </Typography>
                            </Box>
                          </TableCell>
                          <TableCell align="center">
                            {getTrendIcon(priceChange.trend)}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </TableContainer>
            </CardContent>
          </Card>
        </Grid>

        {/* Full Width Detailed Analysis Section */}
        {technicalData && (
          <Grid item xs={12}>
            <Card>
              <CardContent>
                <Typography variant="h6" gutterBottom sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <AnalyticsIcon />
                  Detailed Analysis for {selectedContract}
                </Typography>

                <Grid container spacing={2}>
                  {/* Technical Details Accordion */}
                  <Grid item xs={12} md={6}>
                    <Accordion defaultExpanded={!!technicalData}>
                      <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                        <Typography variant="subtitle1" fontWeight="bold">Technical Analysis Details</Typography>
                      </AccordionSummary>
                      <AccordionDetails>
                        {technicalData ? (
                          <Box>
                            {/* Technical Indicators */}
                            {technicalData.indicators && (
                              <Box sx={{ mb: 2 }}>
                                <Typography variant="subtitle2" fontWeight="bold" gutterBottom>
                                  Technical Indicators
                                </Typography>
                                <TableContainer component={Paper} sx={{ backgroundColor: 'transparent' }}>
                                  <Table size="small">
                                    <TableHead>
                                      <TableRow>
                                        <TableCell><strong>Indicator</strong></TableCell>
                                        <TableCell><strong>Value</strong></TableCell>
                                        <TableCell><strong>Signal</strong></TableCell>
                                      </TableRow>
                                    </TableHead>
                                    <TableBody>
                                      <TableRow>
                                        <TableCell>RSI</TableCell>
                                        <TableCell>{technicalData.indicators.RSI?.toFixed(1)}</TableCell>
                                        <TableCell>
                                          <Chip
                                            size="small"
                                            label={technicalData.indicators.RSI < 30 ? 'Oversold' : 
                                                   technicalData.indicators.RSI > 70 ? 'Overbought' : 'Neutral'}
                                            color={technicalData.indicators.RSI < 30 ? 'success' : 
                                                   technicalData.indicators.RSI > 70 ? 'error' : 'default'}
                                            variant="outlined"
                                          />
                                        </TableCell>
                                      </TableRow>
                                      <TableRow>
                                        <TableCell>MACD</TableCell>
                                        <TableCell>{technicalData.indicators.MACD?.toFixed(2)}</TableCell>
                                        <TableCell>
                                          <Chip
                                            size="small"
                                            label={technicalData.indicators.MACD > 0 ? 'Bullish' : 'Bearish'}
                                            color={technicalData.indicators.MACD > 0 ? 'success' : 'error'}
                                            variant="outlined"
                                          />
                                        </TableCell>
                                      </TableRow>
                                    </TableBody>
                                  </Table>
                                </TableContainer>
                              </Box>
                            )}

                            {/* Key Levels */}
                            {(technicalData.support_levels || technicalData.resistance_levels) && (
                              <Box>
                                <Typography variant="subtitle2" fontWeight="bold" gutterBottom>
                                  Key Price Levels
                                </Typography>
                                <Grid container spacing={2}>
                                  {technicalData.support_levels && technicalData.support_levels.length > 0 && (
                                    <Grid item xs={6}>
                                      <Typography variant="body2" fontWeight="bold" color="success.main">
                                        Support:
                                      </Typography>
                                      {technicalData.support_levels.slice(0, 2).map((level, index) => (
                                        <Chip
                                          key={index}
                                          label={`$${level.toFixed(2)}`}
                                          size="small"
                                          variant="outlined"
                                          color="success"
                                          sx={{ mr: 0.5, mb: 0.5 }}
                                        />
                                      ))}
                                    </Grid>
                                  )}
                                  {technicalData.resistance_levels && technicalData.resistance_levels.length > 0 && (
                                    <Grid item xs={6}>
                                      <Typography variant="body2" fontWeight="bold" color="error.main">
                                        Resistance:
                                      </Typography>
                                      {technicalData.resistance_levels.slice(0, 2).map((level, index) => (
                                        <Chip
                                          key={index}
                                          label={`$${level.toFixed(2)}`}
                                          size="small"
                                          variant="outlined"
                                          color="error"
                                          sx={{ mr: 0.5, mb: 0.5 }}
                                        />
                                      ))}
                                    </Grid>
                                  )}
                                </Grid>
                              </Box>
                            )}
                          </Box>
                        ) : (
                          <Typography color="text.secondary" variant="body2">
                            No detailed technical analysis available.
                          </Typography>
                        )}
                      </AccordionDetails>
                    </Accordion>
                  </Grid>

                  {/* Fundamental Details Accordion */}
                  <Grid item xs={12} md={6}>
                    <Accordion defaultExpanded={!!fundamentalData}>
                      <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                        <Typography variant="subtitle1" fontWeight="bold">Fundamental Analysis Details</Typography>
                      </AccordionSummary>
                      <AccordionDetails>
                        {fundamentalData ? (
                          <Box>
                            {/* Key Data Points */}
                            {fundamentalData.key_data_points && fundamentalData.key_data_points.length > 0 && (
                              <Box sx={{ mb: 2 }}>
                                <Typography variant="subtitle2" fontWeight="bold" gutterBottom>
                                  Key Data Points
                                </Typography>
                                <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
                                  {fundamentalData.key_data_points.slice(0, 6).map((dataPoint, index) => (
                                    <Chip
                                      key={index}
                                      label={typeof dataPoint === 'string' ? dataPoint : `${dataPoint.metric}: ${dataPoint.value}${dataPoint.unit ? ' ' + dataPoint.unit : ''}`}
                                      size="small"
                                      variant="outlined"
                                      color="primary"
                                    />
                                  ))}
                                </Box>
                              </Box>
                            )}

                            {/* Catalysts */}
                            {fundamentalData.catalysts && fundamentalData.catalysts.length > 0 && (
                              <Box sx={{ mb: 2 }}>
                                <Typography variant="subtitle2" fontWeight="bold" gutterBottom>
                                  Market Catalysts
                                </Typography>
                                <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
                                  {fundamentalData.catalysts.slice(0, 4).map((catalyst, index) => (
                                    <Chip
                                      key={index}
                                      label={catalyst}
                                      size="small"
                                      variant="outlined"
                                      color="secondary"
                                    />
                                  ))}
                                </Box>
                              </Box>
                            )}

                            {/* Risk Factors */}
                            {fundamentalData.risk_factors && fundamentalData.risk_factors.length > 0 && (
                              <Box sx={{ mb: 2 }}>
                                <Typography variant="subtitle2" fontWeight="bold" gutterBottom>
                                  Risk Factors
                                </Typography>
                                <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
                                  {fundamentalData.risk_factors.slice(0, 4).map((risk, index) => (
                                    <Chip
                                      key={index}
                                      label={risk}
                                      size="small"
                                      variant="outlined"
                                      color="warning"
                                    />
                                  ))}
                                </Box>
                              </Box>
                            )}

                            {/* Detailed Reasoning */}
                            {fundamentalData.reasoning && (
                              <Box>
                                <Typography variant="subtitle2" fontWeight="bold" gutterBottom>
                                  Detailed Analysis
                                </Typography>
                                <Typography variant="body2" sx={{ fontSize: '0.85rem', lineHeight: 1.6 }}>
                                  {fundamentalData.reasoning}
                                </Typography>
                              </Box>
                            )}

                            {/* API Status */}
                            {fundamentalData.api_status && (
                              <Box sx={{ mt: 2, pt: 2, borderTop: 1, borderColor: 'divider' }}>
                                <Chip
                                  label={fundamentalData.api_status === 'available' ? '🤖 Claude AI Active' : 
                                         fundamentalData.api_status === 'unavailable' ? '❌ API Issue' :
                                         fundamentalData.api_status === 'cached' ? '⚡ Cached Data' : '❓ Unknown'}
                                  color={fundamentalData.api_status === 'available' ? 'success' : 'warning'}
                                  size="small"
                                />
                                <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 1 }}>
                                  Analysis updated: {formatTimestamp(fundamentalData.timestamp)}
                                </Typography>
                              </Box>
                            )}
                          </Box>
                        ) : (
                          <Box>
                            <Typography color="text.secondary" variant="body2" gutterBottom>
                              No fundamental analysis data available.
                            </Typography>
                            <Typography color="text.secondary" variant="body2" sx={{ fontSize: '0.8rem', fontStyle: 'italic' }}>
                              Click "Analyze Market" or "Fresh Analysis" to generate Claude AI fundamental analysis with market drivers, risk factors, and news impact.
                            </Typography>
                          </Box>
                        )}
                      </AccordionDetails>
                    </Accordion>
                  </Grid>
                </Grid>
              </CardContent>
            </Card>
          </Grid>
        )}
      </Grid>
    </Box>
  );
};

export default MarketAnalysis;