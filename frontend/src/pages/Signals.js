import React, { useState } from 'react';
import {
  Grid,
  Typography,
  Box,
  Card,
  CardContent,
  CardHeader,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  Chip,
  Button,
  Alert,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Accordion,
  AccordionSummary,
  AccordionDetails
} from '@mui/material';
import {
  TrendingUp as BuyIcon,
  TrendingDown as SellIcon,
  Remove as HoldIcon,
  Calculate as CalculatorIcon,
  ExpandMore as ExpandMoreIcon,
  Refresh as RefreshIcon
} from '@mui/icons-material';
import { useTradingContext } from '../services/TradingContext';
import apiService from '../services/api';

const Signals = () => {
  const {
    signals,
    watchlist,
    contracts,
    refreshData
  } = useTradingContext();

  const [calculatorOpen, setCalculatorOpen] = useState(false);
  const [calculatorData, setCalculatorData] = useState({
    symbol: '',
    accountBalance: 10000,
    riskPercentage: 2,
    entryPrice: '',
    stopLoss: ''
  });
  const [positionResult, setPositionResult] = useState(null);
  const [calculating, setCalculating] = useState(false);

  const getSignalIcon = (signal) => {
    switch (signal) {
      case 'BUY': return <BuyIcon color="success" />;
      case 'SELL': return <SellIcon color="error" />;
      default: return <HoldIcon color="action" />;
    }
  };

  const getSignalColor = (signal) => {
    switch (signal) {
      case 'BUY': return 'success';
      case 'SELL': return 'error';
      default: return 'warning';
    }
  };

  const getBiasColor = (bias) => {
    if (!bias) return 'default';
    if (bias.toLowerCase().includes('bullish')) return 'success';
    if (bias.toLowerCase().includes('bearish')) return 'error';
    return 'warning';
  };

  const formatTimestamp = (timestamp) => {
    if (!timestamp) return 'N/A';
    return new Date(timestamp).toLocaleString();
  };

  const calculatePosition = async () => {
    if (!calculatorData.symbol || !calculatorData.entryPrice || !calculatorData.stopLoss) {
      alert('Please fill in all required fields');
      return;
    }

    setCalculating(true);
    try {
      const result = await apiService.calculatePositionSize(
        calculatorData.symbol,
        calculatorData.accountBalance,
        calculatorData.riskPercentage,
        parseFloat(calculatorData.entryPrice),
        parseFloat(calculatorData.stopLoss)
      );
      setPositionResult(result.data);
    } catch (err) {
      console.error('Error calculating position:', err);
      alert('Error calculating position: ' + err.message);
    } finally {
      setCalculating(false);
    }
  };

  const openCalculator = (symbol, signal) => {
    setCalculatorData(prev => ({
      ...prev,
      symbol: symbol,
      entryPrice: signal?.entry_price || '',
      stopLoss: signal?.stop_loss || ''
    }));
    setPositionResult(null);
    setCalculatorOpen(true);
  };

  const signalsList = Object.entries(signals).map(([symbol, signal]) => ({
    symbol,
    ...signal
  }));

  return (
    <Box>
      {/* Header */}
      <Box sx={{ mb: 3, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Typography variant="h4" fontWeight="bold">
          Trading Signals
        </Typography>
        <Button 
          variant="outlined" 
          startIcon={<RefreshIcon />}
          onClick={refreshData}
        >
          Refresh Signals
        </Button>
      </Box>

      <Grid container spacing={3}>
        {/* Active Signals */}
        <Grid item xs={12}>
          <Card>
            <CardHeader
              title="Active Trading Signals"
              subheader={`${signalsList.length} active signals`}
            />
            <CardContent>
              {signalsList.length > 0 ? (
                <TableContainer component={Paper} sx={{ backgroundColor: 'transparent' }}>
                  <Table>
                    <TableHead>
                      <TableRow>
                        <TableCell><strong>Symbol</strong></TableCell>
                        <TableCell><strong>Signal</strong></TableCell>
                        <TableCell><strong>Confidence</strong></TableCell>
                        <TableCell><strong>Entry Price</strong></TableCell>
                        <TableCell><strong>Stop Loss</strong></TableCell>
                        <TableCell><strong>Take Profit</strong></TableCell>
                        <TableCell><strong>Generated</strong></TableCell>
                        <TableCell><strong>Actions</strong></TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {signalsList.map((signal) => (
                        <TableRow key={signal.symbol}>
                          <TableCell>
                            <Typography fontWeight="bold" color="primary.main">
                              {signal.symbol}
                            </Typography>
                          </TableCell>
                          <TableCell>
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                              {getSignalIcon(signal.signal)}
                              <Chip
                                label={signal.signal || 'HOLD'}
                                color={getSignalColor(signal.signal)}
                                size="small"
                              />
                            </Box>
                          </TableCell>
                          <TableCell>
                            <Chip
                              label={`${((signal.confidence || 0) * 100).toFixed(0)}%`}
                              color="info"
                              variant="outlined"
                              size="small"
                            />
                          </TableCell>
                          <TableCell>
                            ${signal.entry_price?.toFixed(2) || 'N/A'}
                          </TableCell>
                          <TableCell>
                            ${signal.stop_loss?.toFixed(2) || 'N/A'}
                          </TableCell>
                          <TableCell>
                            ${signal.take_profit?.toFixed(2) || 'N/A'}
                          </TableCell>
                          <TableCell>
                            {formatTimestamp(signal.timestamp)}
                          </TableCell>
                          <TableCell>
                            <Button
                              size="small"
                              variant="outlined"
                              startIcon={<CalculatorIcon />}
                              onClick={() => openCalculator(signal.symbol, signal)}
                            >
                              Calculate
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableContainer>
              ) : (
                <Alert severity="info">
                  No active trading signals. The system will generate signals when both fundamental and technical analysis align.
                </Alert>
              )}
            </CardContent>
          </Card>
        </Grid>

        {/* Fundamental Watchlist */}
        <Grid item xs={12}>
          <Card>
            <CardHeader
              title="Fundamental Watchlist"
              subheader="Contracts with strong fundamental bias (waiting for technical confirmation)"
            />
            <CardContent>
              {watchlist.length > 0 ? (
                <TableContainer component={Paper} sx={{ backgroundColor: 'transparent' }}>
                  <Table>
                    <TableHead>
                      <TableRow>
                        <TableCell><strong>Symbol</strong></TableCell>
                        <TableCell><strong>Fundamental Bias</strong></TableCell>
                        <TableCell><strong>Confidence</strong></TableCell>
                        <TableCell><strong>Primary Driver</strong></TableCell>
                        <TableCell><strong>Last Analysis</strong></TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {watchlist.map((item) => (
                        <TableRow key={item.symbol}>
                          <TableCell>
                            <Typography fontWeight="bold" color="primary.main">
                              {item.symbol}
                            </Typography>
                          </TableCell>
                          <TableCell>
                            <Chip
                              label={item.bias || 'Neutral'}
                              color={getBiasColor(item.bias)}
                              size="small"
                            />
                          </TableCell>
                          <TableCell>
                            <Chip
                              label={`${((item.confidence || 0) * 100).toFixed(0)}%`}
                              color="info"
                              variant="outlined"
                              size="small"
                            />
                          </TableCell>
                          <TableCell>{item.primary_driver || 'N/A'}</TableCell>
                          <TableCell>{formatTimestamp(item.timestamp)}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableContainer>
              ) : (
                <Alert severity="info">
                  No contracts currently on the fundamental watchlist.
                </Alert>
              )}
            </CardContent>
          </Card>
        </Grid>

        {/* Signal Details */}
        {signalsList.length > 0 && (
          <Grid item xs={12}>
            <Card>
              <CardContent>
                <Typography variant="h6" gutterBottom>
                  Signal Details & Analysis
                </Typography>

                {signalsList.map((signal) => (
                  <Accordion key={signal.symbol}>
                    <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, width: '100%' }}>
                        <Typography variant="h6">{signal.symbol}</Typography>
                        {getSignalIcon(signal.signal)}
                        <Chip
                          label={signal.signal}
                          color={getSignalColor(signal.signal)}
                          size="small"
                        />
                        <Box sx={{ flexGrow: 1 }} />
                        <Typography variant="body2" color="text.secondary">
                          {((signal.confidence || 0) * 100).toFixed(0)}% confidence
                        </Typography>
                      </Box>
                    </AccordionSummary>
                    <AccordionDetails>
                      <Grid container spacing={3}>
                        <Grid item xs={12} md={6}>
                          <Typography variant="subtitle1" fontWeight="bold" gutterBottom>
                            Signal Information
                          </Typography>
                          <Typography variant="body2" gutterBottom>
                            <strong>Entry Price:</strong> ${signal.entry_price?.toFixed(2) || 'N/A'}
                          </Typography>
                          <Typography variant="body2" gutterBottom>
                            <strong>Stop Loss:</strong> ${signal.stop_loss?.toFixed(2) || 'N/A'}
                          </Typography>
                          <Typography variant="body2" gutterBottom>
                            <strong>Take Profit:</strong> ${signal.take_profit?.toFixed(2) || 'N/A'}
                          </Typography>
                          <Typography variant="body2" gutterBottom>
                            <strong>Risk/Reward:</strong> {signal.risk_reward_ratio?.toFixed(2) || 'N/A'}
                          </Typography>
                        </Grid>
                        <Grid item xs={12} md={6}>
                          <Typography variant="subtitle1" fontWeight="bold" gutterBottom>
                            Analysis
                          </Typography>
                          <Typography variant="body2" gutterBottom>
                            <strong>Reasoning:</strong> {signal.reasoning || 'N/A'}
                          </Typography>
                          <Typography variant="body2" gutterBottom>
                            <strong>Primary Pattern:</strong> {signal.primary_pattern || 'N/A'}
                          </Typography>
                          <Typography variant="body2" gutterBottom>
                            <strong>Generated:</strong> {formatTimestamp(signal.timestamp)}
                          </Typography>
                        </Grid>
                      </Grid>

                      {signal.fundamental_bias && (
                        <Box sx={{ mt: 2, p: 2, backgroundColor: 'action.hover', borderRadius: 1 }}>
                          <Typography variant="subtitle2" fontWeight="bold" gutterBottom>
                            Fundamental Support
                          </Typography>
                          <Chip
                            label={signal.fundamental_bias}
                            color={getBiasColor(signal.fundamental_bias)}
                            size="small"
                            sx={{ mr: 1 }}
                          />
                          {signal.fundamental_driver && (
                            <Typography variant="body2" sx={{ mt: 1 }}>
                              <strong>Driver:</strong> {signal.fundamental_driver}
                            </Typography>
                          )}
                        </Box>
                      )}
                    </AccordionDetails>
                  </Accordion>
                ))}
              </CardContent>
            </Card>
          </Grid>
        )}
      </Grid>

      {/* Position Size Calculator Dialog */}
      <Dialog open={calculatorOpen} onClose={() => setCalculatorOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Position Size Calculator</DialogTitle>
        <DialogContent>
          <Grid container spacing={2} sx={{ mt: 1 }}>
            <Grid item xs={12}>
              <FormControl fullWidth>
                <InputLabel>Symbol</InputLabel>
                <Select
                  value={calculatorData.symbol}
                  label="Symbol"
                  onChange={(e) => setCalculatorData(prev => ({ ...prev, symbol: e.target.value }))}
                >
                  {contracts.map((contract) => (
                    <MenuItem key={contract.symbol} value={contract.symbol}>
                      {contract.symbol} - {contract.name}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Grid>
            
            <Grid item xs={6}>
              <TextField
                fullWidth
                label="Account Balance"
                type="number"
                value={calculatorData.accountBalance}
                onChange={(e) => setCalculatorData(prev => ({ ...prev, accountBalance: parseFloat(e.target.value) }))}
              />
            </Grid>
            
            <Grid item xs={6}>
              <TextField
                fullWidth
                label="Risk Percentage"
                type="number"
                value={calculatorData.riskPercentage}
                onChange={(e) => setCalculatorData(prev => ({ ...prev, riskPercentage: parseFloat(e.target.value) }))}
                InputProps={{ endAdornment: '%' }}
              />
            </Grid>
            
            <Grid item xs={6}>
              <TextField
                fullWidth
                label="Entry Price"
                type="number"
                value={calculatorData.entryPrice}
                onChange={(e) => setCalculatorData(prev => ({ ...prev, entryPrice: e.target.value }))}
              />
            </Grid>
            
            <Grid item xs={6}>
              <TextField
                fullWidth
                label="Stop Loss"
                type="number"
                value={calculatorData.stopLoss}
                onChange={(e) => setCalculatorData(prev => ({ ...prev, stopLoss: e.target.value }))}
              />
            </Grid>

            {positionResult && (
              <Grid item xs={12}>
                <Box sx={{ p: 2, backgroundColor: 'action.hover', borderRadius: 1 }}>
                  <Typography variant="h6" gutterBottom>Calculation Result</Typography>
                  <Typography variant="body2">
                    <strong>Position Size:</strong> {positionResult.position_size} contracts
                  </Typography>
                  <Typography variant="body2">
                    <strong>Risk Amount:</strong> ${positionResult.risk_amount?.toFixed(2)}
                  </Typography>
                  <Typography variant="body2">
                    <strong>Total Value:</strong> ${positionResult.total_value?.toFixed(2)}
                  </Typography>
                  <Typography variant="body2">
                    <strong>Margin Required:</strong> ${positionResult.margin_required?.toFixed(2)}
                  </Typography>
                </Box>
              </Grid>
            )}
          </Grid>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setCalculatorOpen(false)}>Cancel</Button>
          <Button 
            onClick={calculatePosition} 
            variant="contained"
            disabled={calculating}
          >
            {calculating ? 'Calculating...' : 'Calculate'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default Signals;