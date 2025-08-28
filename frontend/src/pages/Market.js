import React, { useState, useEffect } from 'react';
import {
  Grid,
  Typography,
  Box,
  Card,
  CardContent,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  Chip,
  Button,
  FormControl,
  InputLabel,
  Select,
  MenuItem
} from '@mui/material';
import {
  TrendingUp,
  TrendingDown,
  Remove as FlatIcon,
  Refresh as RefreshIcon
} from '@mui/icons-material';
import { useTradingContext } from '../services/TradingContext';
import PriceChart from '../components/PriceChart';

const Market = () => {
  const {
    quotes,
    contracts,
    selectedContract,
    setSelectedContract,
    getHistoricalData,
    refreshData
  } = useTradingContext();

  const [chartData, setChartData] = useState([]);
  const [chartLoading, setChartLoading] = useState(false);
  const [chartPeriod, setChartPeriod] = useState('7');
  const [chartInterval, setChartInterval] = useState('1d');

  useEffect(() => {
    loadChartData();
  }, [selectedContract, chartPeriod, chartInterval]);

  const loadChartData = async () => {
    if (!selectedContract) return;
    
    setChartLoading(true);
    try {
      console.log('🔄 Loading chart data for:', selectedContract, chartPeriod, chartInterval);
      const dataArray = await getHistoricalData(selectedContract, parseInt(chartPeriod), chartInterval);
      console.log('📊 Received data type:', typeof dataArray, 'Is array:', Array.isArray(dataArray));
      console.log('📊 Data length:', Array.isArray(dataArray) ? dataArray.length : 'Not an array');
      
      if (Array.isArray(dataArray)) {
        console.log('📊 First few data points:', dataArray.slice(0, 2));
      } else {
        console.error('❌ Expected array but got:', dataArray);
        setChartData([]);
        return;
      }
      
      if (dataArray.length === 0) {
        console.warn('⚠️ Empty data array received');
        setChartData([]);
        return;
      }
      
      const formattedData = dataArray.map((item, index) => {
        const formatted = {
          timestamp: item.Datetime || item.Date || item.timestamp,
          Close: item.Close || item.close,
          High: item.High || item.high,
          Low: item.Low || item.low,
          Open: item.Open || item.open,
          Volume: item.Volume || item.volume
        };
        if (index < 2) console.log(`📝 Formatting item ${index}:`, item, '-> result:', formatted);
        return formatted;
      });
      
      console.log('✅ Final formatted data length:', formattedData.length);
      console.log('📈 Ready to display chart with data:', formattedData.slice(0, 2));
      setChartData(formattedData);
    } catch (err) {
      console.error('Error loading chart data:', err);
      console.error('Error details:', err.message, err.stack);
      setChartData([]);
    } finally {
      setChartLoading(false);
    }
  };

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

  return (
    <Box>
      {/* Header */}
      <Box sx={{ mb: 3, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Typography variant="h4" fontWeight="bold">
          Market Data
        </Typography>
        <Button 
          variant="outlined" 
          startIcon={<RefreshIcon />}
          onClick={refreshData}
        >
          Refresh
        </Button>
      </Box>

      <Grid container spacing={3}>
        {/* Chart Section */}
        <Grid item xs={12} lg={8}>
          <Card>
            <CardContent>
              {/* Chart Controls */}
              <Box sx={{ mb: 2, display: 'flex', gap: 2, alignItems: 'center' }}>
                <FormControl size="small" sx={{ minWidth: 120 }}>
                  <InputLabel>Contract</InputLabel>
                  <Select
                    value={selectedContract}
                    label="Contract"
                    onChange={(e) => setSelectedContract(e.target.value)}
                  >
                    {contracts.map((contract) => (
                      <MenuItem key={contract.symbol} value={contract.symbol}>
                        {contract.symbol} - {contract.name}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>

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

              <PriceChart
                title={`${selectedContract} Price Chart`}
                data={chartData}
                loading={chartLoading}
                height={450}
              />
            </CardContent>
          </Card>
        </Grid>

        {/* Current Quote */}
        <Grid item xs={12} lg={4}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Current Quote - {selectedContract}
              </Typography>
              
              {quotes[selectedContract] ? (
                <Box>
                  <Typography variant="h3" fontWeight="bold" color="primary.main">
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
                        />
                      </Box>
                    );
                  })()}

                  <Box sx={{ mt: 3 }}>
                    <Typography variant="body2" color="text.secondary">
                      <strong>Previous Close:</strong> {formatPrice(quotes[selectedContract].previous_close)}
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      <strong>Day High:</strong> {formatPrice(quotes[selectedContract].day_high)}
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      <strong>Day Low:</strong> {formatPrice(quotes[selectedContract].day_low)}
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      <strong>Volume:</strong> {quotes[selectedContract].volume?.toLocaleString()}
                    </Typography>
                  </Box>
                </Box>
              ) : (
                <Typography color="text.secondary">
                  No quote data available for {selectedContract}
                </Typography>
              )}
            </CardContent>
          </Card>
        </Grid>

        {/* All Quotes Table */}
        <Grid item xs={12}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                All Futures Contracts
              </Typography>
              
              <TableContainer component={Paper} sx={{ backgroundColor: 'transparent' }}>
                <Table>
                  <TableHead>
                    <TableRow>
                      <TableCell><strong>Symbol</strong></TableCell>
                      <TableCell><strong>Name</strong></TableCell>
                      <TableCell align="right"><strong>Price</strong></TableCell>
                      <TableCell align="right"><strong>Change</strong></TableCell>
                      <TableCell align="right"><strong>Change %</strong></TableCell>
                      <TableCell align="right"><strong>Volume</strong></TableCell>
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
                            <Typography fontWeight="bold" color="primary.main">
                              {contract.symbol}
                            </Typography>
                          </TableCell>
                          <TableCell>{contract.name}</TableCell>
                          <TableCell align="right">
                            {quote ? formatPrice(quote.price) : 'N/A'}
                          </TableCell>
                          <TableCell align="right">
                            <Typography color={getTrendColor(priceChange.trend) + '.main'}>
                              {priceChange.change}
                            </Typography>
                          </TableCell>
                          <TableCell align="right">
                            <Typography color={getTrendColor(priceChange.trend) + '.main'}>
                              {priceChange.changePercent}%
                            </Typography>
                          </TableCell>
                          <TableCell align="right">
                            {quote?.volume?.toLocaleString() || 'N/A'}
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
      </Grid>
    </Box>
  );
};

export default Market;