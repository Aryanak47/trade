import React from 'react';
import {
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Box,
  Typography
} from '@mui/material';

const TimeframeSelector = ({ 
  value = '1d', 
  onChange, 
  label = 'Timeframe',
  size = 'small',
  showDescription = false
}) => {
  const timeframes = [
    { value: '1m', label: '1 Minute', description: 'Scalping & quick trades' },
    { value: '5m', label: '5 Minutes', description: 'Day trading' },
    { value: '15m', label: '15 Minutes', description: 'Short-term analysis' },
    { value: '1h', label: '1 Hour', description: 'Swing trading' },
    { value: '4h', label: '4 Hours', description: 'Position trading' },
    { value: '1d', label: '1 Day', description: 'Long-term analysis' }
  ];

  const getDescription = (timeframe) => {
    const tf = timeframes.find(t => t.value === timeframe);
    return tf ? tf.description : '';
  };

  return (
    <Box>
      <FormControl size={size} sx={{ minWidth: 120 }}>
        <InputLabel>{label}</InputLabel>
        <Select
          value={value}
          label={label}
          onChange={(e) => onChange(e.target.value)}
        >
          {timeframes.map((timeframe) => (
            <MenuItem key={timeframe.value} value={timeframe.value}>
              {timeframe.label}
            </MenuItem>
          ))}
        </Select>
      </FormControl>
      
      {showDescription && value && (
        <Typography variant="caption" color="text.secondary" sx={{ mt: 0.5, display: 'block' }}>
          {getDescription(value)}
        </Typography>
      )}
    </Box>
  );
};

export default TimeframeSelector;