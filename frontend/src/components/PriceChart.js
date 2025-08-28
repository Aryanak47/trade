import React from 'react';
import {
  Card,
  CardContent,
  CardHeader,
  Typography,
  Box,
  CircularProgress
} from '@mui/material';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer
} from 'recharts';
import { format } from 'date-fns';

const PriceChart = ({ 
  title, 
  data = [], 
  loading = false, 
  height = 300,
  showVolume = false 
}) => {
  console.log('PriceChart render - Title:', title, 'Data length:', data?.length, 'Loading:', loading);
  const formatXAxisLabel = (tickItem) => {
    if (!tickItem) return '';
    const date = new Date(tickItem);
    return format(date, 'MMM dd HH:mm');
  };

  const formatTooltipLabel = (label) => {
    if (!label) return '';
    const date = new Date(label);
    return format(date, 'MMM dd, yyyy HH:mm');
  };

  const CustomTooltip = ({ active, payload, label }) => {
    if (active && payload && payload.length) {
      return (
        <Box sx={{
          backgroundColor: 'background.paper',
          border: '1px solid #2d3748',
          borderRadius: 1,
          p: 1.5,
          boxShadow: 2
        }}>
          <Typography variant="body2" color="text.secondary">
            {formatTooltipLabel(label)}
          </Typography>
          {payload.map((entry, index) => (
            <Typography 
              key={index} 
              variant="body2" 
              sx={{ color: entry.color, fontWeight: 'bold' }}
            >
              {entry.name}: ${entry.value?.toFixed(2)}
            </Typography>
          ))}
        </Box>
      );
    }
    return null;
  };

  if (loading) {
    return (
      <Card sx={{ height: height + 100 }}>
        <CardHeader title={title} />
        <CardContent>
          <Box sx={{ 
            display: 'flex', 
            justifyContent: 'center', 
            alignItems: 'center', 
            height: height 
          }}>
            <CircularProgress />
          </Box>
        </CardContent>
      </Card>
    );
  }

  if (!data || data.length === 0) {
    console.log('PriceChart: No data available. Data:', data);
    return (
      <Card sx={{ height: height + 100 }}>
        <CardHeader title={title} />
        <CardContent>
          <Box sx={{ 
            display: 'flex', 
            justifyContent: 'center', 
            alignItems: 'center', 
            height: height,
            flexDirection: 'column'
          }}>
            <Typography color="text.secondary">No data available</Typography>
            <Typography variant="caption" color="text.secondary" sx={{ mt: 1 }}>
              Data length: {data ? data.length : 'undefined'} | Type: {typeof data}
            </Typography>
          </Box>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card sx={{ height: height + 100 }}>
      <CardHeader 
        title={title}
        titleTypographyProps={{ variant: 'h6', fontWeight: 'bold' }}
      />
      <CardContent sx={{ pt: 0 }}>
        <ResponsiveContainer width="100%" height={height}>
          <LineChart data={data}>
            <CartesianGrid strokeDasharray="3 3" stroke="#2d3748" />
            <XAxis 
              dataKey="timestamp"
              tickFormatter={formatXAxisLabel}
              stroke="#718096"
              fontSize={12}
            />
            <YAxis 
              stroke="#718096"
              fontSize={12}
              domain={['dataMin - 1', 'dataMax + 1']}
            />
            <Tooltip content={<CustomTooltip />} />
            <Line
              type="monotone"
              dataKey="Close"
              stroke="#00bcd4"
              strokeWidth={2}
              dot={false}
              activeDot={{ r: 4, stroke: '#00bcd4', strokeWidth: 2 }}
            />
          </LineChart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
  );
};

export default PriceChart;