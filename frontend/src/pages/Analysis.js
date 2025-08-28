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
  Alert
} from '@mui/material';
import {
  ExpandMore as ExpandMoreIcon,
  Psychology as PsychologyIcon,
  TrendingUp as TrendingUpIcon,
  Analytics as AnalyticsIcon,
  Refresh as RefreshIcon
} from '@mui/icons-material';
import { useTradingContext } from '../services/TradingContext';
import apiService from '../services/api';
import TimeframeSelector from '../components/TimeframeSelector';

const Analysis = () => {
  const {
    contracts,
    selectedContract,
    setSelectedContract
  } = useTradingContext();

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [fundamentalData, setFundamentalData] = useState(null);
  const [technicalData, setTechnicalData] = useState(null);
  const [timeframe, setTimeframe] = useState('1d');
  const [lastUpdated, setLastUpdated] = useState(null);
  const [cacheStatus, setCacheStatus] = useState('unknown');

  // Analysis will only be loaded when user clicks analyze button
  // Removed auto-loading to prevent rate limiting

  const loadAnalysisData = async () => {
    if (!selectedContract || loading) return;
    
    setLoading(true);
    setError(null);
    
    try {
      console.log(`Loading analysis for ${selectedContract}`);
      
      const [fundamentalResult, technicalResult] = await Promise.allSettled([
        apiService.getFundamentalAnalysis(selectedContract),
        apiService.getTechnicalAnalysis(selectedContract, timeframe)
      ]);
      
      // Handle fundamental analysis result
      if (fundamentalResult.status === 'fulfilled') {
        console.log('Fundamental analysis result:', fundamentalResult.value);
        // The axios interceptor already extracts the data
        const fundamentalValue = fundamentalResult.value;
        setFundamentalData(fundamentalValue);
        setCacheStatus(fundamentalValue?.cache_status || 'fresh');
      } else {
        console.error('Fundamental analysis failed:', fundamentalResult.reason);
        setFundamentalData({
          fundamental_bias: 'Neutral',
          confidence: 0,
          primary_driver: 'Analysis failed to load',
          reasoning: fundamentalResult.reason?.message || 'Unknown error',
          timestamp: new Date().toISOString(),
          error: true
        });
      }
      
      // Handle technical analysis result
      if (technicalResult.status === 'fulfilled') {
        console.log('Technical analysis result:', technicalResult.value);
        // The axios interceptor already extracts the data
        const technicalValue = technicalResult.value;
        setTechnicalData(technicalValue);
      } else {
        console.error('Technical analysis failed:', technicalResult.reason);
        setTechnicalData({
          signal: 'HOLD',
          confidence: 0,
          reasoning: technicalResult.reason?.message || 'Unknown error',
          timestamp: new Date().toISOString(),
          error: true
        });
      }
      
      setLastUpdated(new Date());
      
    } catch (err) {
      setError(err.message);
      console.error('Error loading analysis:', err);
      
      // Set fallback data
      setFundamentalData({
        fundamental_bias: 'Neutral',
        confidence: 0,
        primary_driver: 'System error',
        reasoning: 'Failed to connect to analysis service',
        timestamp: new Date().toISOString(),
        error: true
      });
      
      setTechnicalData({
        signal: 'HOLD',
        confidence: 0,
        reasoning: 'Failed to connect to analysis service',
        timestamp: new Date().toISOString(),
        error: true
      });
      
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
            Market Analysis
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
          
          <TimeframeSelector
            value={timeframe}
            onChange={setTimeframe}
            label="Analysis Timeframe"
            showDescription={true}
          />
          <Button 
            variant="outlined" 
            startIcon={<RefreshIcon />}
            onClick={triggerNewAnalysis}
            disabled={loading}
          >
            {loading ? 'Loading...' : 'Refresh Analysis'}
          </Button>
        </Box>
      </Box>

      {/* Error Alert */}
      {error && (
        <Alert severity="error" sx={{ mb: 3 }}>
          {error}
        </Alert>
      )}

      {/* Loading State */}
      {loading && (
        <Box sx={{ display: 'flex', justifyContent: 'center', my: 4 }}>
          <CircularProgress />
        </Box>
      )}

      <Grid container spacing={3}>
        {/* Analysis Summary Cards */}
        <Grid item xs={12} md={6}>
          <Card>
            <CardHeader
              title="Fundamental Analysis"
              avatar={<PsychologyIcon color="primary" />}
            />
            <CardContent>
              {fundamentalData ? (
                <Box>
                  <Box sx={{ display: 'flex', gap: 2, mb: 2, flexWrap: 'wrap' }}>
                    <Chip
                      label={fundamentalData.fundamental_bias || 'No Bias'}
                      color={fundamentalData.error ? 'error' : getBiasColor(fundamentalData.fundamental_bias)}
                      variant="outlined"
                    />
                    <Chip
                      label={`${((fundamentalData.confidence || 0) * 100).toFixed(0)}% Confidence`}
                      color={fundamentalData.error ? 'error' : 'info'}
                      variant="outlined"
                    />
                    {fundamentalData.api_status && (
                      <Chip
                        label={fundamentalData.api_status === 'available' ? '🤖 Claude AI' : 
                               fundamentalData.api_status === 'unavailable' ? '❌ API Issue' :
                               fundamentalData.api_status === 'cached' ? '⚡ Cached' : '❓ Unknown'}
                        color={fundamentalData.api_status === 'available' ? 'success' : 'warning'}
                        size="small"
                      />
                    )}
                  </Box>
                  
                  <Typography variant="body2" color="text.secondary" gutterBottom>
                    <strong>Primary Driver:</strong> {fundamentalData.primary_driver || 'N/A'}
                  </Typography>
                  
                  <Typography variant="body2" color="text.secondary" gutterBottom>
                    <strong>Last Updated:</strong> {formatTimestamp(fundamentalData.timestamp)}
                  </Typography>
                  
                  {fundamentalData.reasoning && (
                    <Typography variant="body2" sx={{ mt: 2, fontStyle: fundamentalData.error ? 'italic' : 'normal' }}>
                      {fundamentalData.reasoning}
                    </Typography>
                  )}
                  
                  {fundamentalData.error && (
                    <Alert severity="warning" sx={{ mt: 2 }}>
                      Analysis service temporarily unavailable. Showing fallback data.
                    </Alert>
                  )}
                </Box>
              ) : (
                <Box>
                  {loading ? (
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                      <CircularProgress size={20} />
                      <Typography color="text.secondary">
                        Loading fundamental analysis...
                      </Typography>
                    </Box>
                  ) : (
                    <Box>
                      <Typography color="text.secondary" gutterBottom>
                        No fundamental analysis available.
                      </Typography>
                      <Typography variant="body2" color="text.secondary">
                        Click "Refresh Analysis" to generate Claude AI analysis.
                      </Typography>
                    </Box>
                  )}
                </Box>
              )}
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} md={6}>
          <Card>
            <CardHeader
              title="Technical Analysis"
              avatar={<TrendingUpIcon color="secondary" />}
            />
            <CardContent>
              {technicalData ? (
                <Box>
                  <Box sx={{ display: 'flex', gap: 2, mb: 2 }}>
                    <Chip
                      label={technicalData.signal || 'No Signal'}
                      color={getSignalColor(technicalData.signal)}
                      variant="outlined"
                    />
                    <Chip
                      label={`${((technicalData.confidence || 0) * 100).toFixed(0)}% Confidence`}
                      color="info"
                      variant="outlined"
                    />
                  </Box>
                  
                  <Typography variant="body2" color="text.secondary" gutterBottom>
                    <strong>Primary Pattern:</strong> {technicalData.primary_pattern || 'N/A'}
                  </Typography>
                  
                  <Typography variant="body2" color="text.secondary" gutterBottom>
                    <strong>Entry Price:</strong> ${technicalData.entry_price?.toFixed(2) || 'N/A'}
                  </Typography>
                  
                  <Typography variant="body2" color="text.secondary" gutterBottom>
                    <strong>Last Updated:</strong> {formatTimestamp(technicalData.timestamp)}
                  </Typography>
                  
                  {technicalData.reasoning && (
                    <Typography variant="body2" sx={{ mt: 2 }}>
                      {technicalData.reasoning}
                    </Typography>
                  )}
                </Box>
              ) : (
                <Typography color="text.secondary">
                  {loading ? 'Loading technical analysis...' : 'No technical analysis available. Click "Refresh Analysis" to generate.'}
                </Typography>
              )}
            </CardContent>
          </Card>
        </Grid>

        {/* Detailed Analysis */}
        <Grid item xs={12}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <AnalyticsIcon />
                Detailed Analysis for {selectedContract}
              </Typography>

              {/* Technical Details */}
              <Accordion defaultExpanded={!!technicalData}>
                <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                  <Typography variant="h6">Technical Analysis Details</Typography>
                </AccordionSummary>
                <AccordionDetails>
                  {technicalData ? (
                    <Box>
                      {/* Technical Indicators */}
                      {technicalData.indicators && (
                        <Box sx={{ mb: 3 }}>
                          <Typography variant="subtitle1" fontWeight="bold" gutterBottom>
                            Technical Indicators
                          </Typography>
                          <TableContainer component={Paper} sx={{ backgroundColor: 'transparent' }}>
                            <Table size="small">
                              <TableHead>
                                <TableRow>
                                  <TableCell><strong>Indicator</strong></TableCell>
                                  <TableCell><strong>Value</strong></TableCell>
                                  <TableCell><strong>Interpretation</strong></TableCell>
                                </TableRow>
                              </TableHead>
                              <TableBody>
                                <TableRow>
                                  <TableCell>RSI</TableCell>
                                  <TableCell>{technicalData.indicators.RSI?.toFixed(1)}</TableCell>
                                  <TableCell>
                                    {technicalData.indicators.RSI < 30 ? 'Oversold' : 
                                     technicalData.indicators.RSI > 70 ? 'Overbought' : 'Neutral'}
                                  </TableCell>
                                </TableRow>
                                <TableRow>
                                  <TableCell>MACD</TableCell>
                                  <TableCell>{technicalData.indicators.MACD?.toFixed(2)}</TableCell>
                                  <TableCell>
                                    {technicalData.indicators.MACD > 0 ? 'Bullish' : 'Bearish'}
                                  </TableCell>
                                </TableRow>
                                <TableRow>
                                  <TableCell>EMA 20</TableCell>
                                  <TableCell>${technicalData.indicators.EMA_20?.toFixed(2)}</TableCell>
                                  <TableCell>Short-term trend</TableCell>
                                </TableRow>
                                <TableRow>
                                  <TableCell>EMA 50</TableCell>
                                  <TableCell>${technicalData.indicators.EMA_50?.toFixed(2)}</TableCell>
                                  <TableCell>Medium-term trend</TableCell>
                                </TableRow>
                              </TableBody>
                            </Table>
                          </TableContainer>
                        </Box>
                      )}

                      {/* Support and Resistance */}
                      {(technicalData.support_levels || technicalData.resistance_levels) && (
                        <Box sx={{ mb: 3 }}>
                          <Typography variant="subtitle1" fontWeight="bold" gutterBottom>
                            Key Levels
                          </Typography>
                          <Grid container spacing={2}>
                            {technicalData.support_levels && technicalData.support_levels.length > 0 && (
                              <Grid item xs={6}>
                                <Typography variant="body2" fontWeight="bold" color="success.main">
                                  Support Levels:
                                </Typography>
                                {technicalData.support_levels.map((level, index) => (
                                  <Typography key={index} variant="body2">
                                    ${level.toFixed(2)}
                                  </Typography>
                                ))}
                              </Grid>
                            )}
                            {technicalData.resistance_levels && technicalData.resistance_levels.length > 0 && (
                              <Grid item xs={6}>
                                <Typography variant="body2" fontWeight="bold" color="error.main">
                                  Resistance Levels:
                                </Typography>
                                {technicalData.resistance_levels.map((level, index) => (
                                  <Typography key={index} variant="body2">
                                    ${level.toFixed(2)}
                                  </Typography>
                                ))}
                              </Grid>
                            )}
                          </Grid>
                        </Box>
                      )}

                      {/* Risk Management */}
                      {technicalData.risk_reward && (
                        <Box>
                          <Typography variant="subtitle1" fontWeight="bold" gutterBottom>
                            Risk/Reward Analysis
                          </Typography>
                          <Typography variant="body2">
                            Risk/Reward Ratio: {technicalData.risk_reward.ratio || 'N/A'}
                          </Typography>
                          <Typography variant="body2">
                            Stop Loss: ${technicalData.stop_loss?.toFixed(2) || 'N/A'}
                          </Typography>
                          <Typography variant="body2">
                            Take Profit: ${technicalData.take_profit?.toFixed(2) || 'N/A'}
                          </Typography>
                        </Box>
                      )}
                    </Box>
                  ) : (
                    <Typography color="text.secondary">
                      No detailed technical analysis available.
                    </Typography>
                  )}
                </AccordionDetails>
              </Accordion>

              {/* Fundamental Details */}
              <Accordion>
                <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                  <Typography variant="h6">Fundamental Analysis Details</Typography>
                </AccordionSummary>
                <AccordionDetails>
                  {fundamentalData ? (
                    <Box>
                      {/* Key Factors */}
                      {fundamentalData.key_factors && (
                        <Box sx={{ mb: 3 }}>
                          <Typography variant="subtitle1" fontWeight="bold" gutterBottom>
                            Key Factors
                          </Typography>
                          {fundamentalData.key_factors.map((factor, index) => (
                            <Chip
                              key={index}
                              label={factor}
                              size="small"
                              sx={{ mr: 1, mb: 1 }}
                              variant="outlined"
                            />
                          ))}
                        </Box>
                      )}

                      {/* News Impact */}
                      {fundamentalData.news_impact && (
                        <Box sx={{ mb: 3 }}>
                          <Typography variant="subtitle1" fontWeight="bold" gutterBottom>
                            News Impact Analysis
                          </Typography>
                          <Typography variant="body2">
                            {fundamentalData.news_impact}
                          </Typography>
                        </Box>
                      )}

                      {/* Risk Assessment */}
                      {fundamentalData.risk_assessment && (
                        <Box>
                          <Typography variant="subtitle1" fontWeight="bold" gutterBottom>
                            Risk Assessment
                          </Typography>
                          <Typography variant="body2">
                            {fundamentalData.risk_assessment}
                          </Typography>
                        </Box>
                      )}
                    </Box>
                  ) : (
                    <Typography color="text.secondary">
                      No detailed fundamental analysis available.
                    </Typography>
                  )}
                </AccordionDetails>
              </Accordion>
            </CardContent>
          </Card>
        </Grid>
      </Grid>
    </Box>
  );
};

export default Analysis;