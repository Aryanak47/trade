import React from 'react';
import {
  Card,
  CardContent,
  Typography,
  Box,
  Chip
} from '@mui/material';

const StatsCard = ({ 
  title, 
  value, 
  subtitle, 
  icon, 
  color = 'primary',
  trend,
  trendValue,
  loading = false 
}) => {
  const getTrendColor = (trend) => {
    if (trend === 'up') return 'success.main';
    if (trend === 'down') return 'error.main';
    return 'text.secondary';
  };

  const getTrendText = (trend, value) => {
    if (!trend || !value) return null;
    const prefix = trend === 'up' ? '+' : trend === 'down' ? '-' : '';
    return `${prefix}${value}`;
  };

  return (
    <Card sx={{ height: '100%' }}>
      <CardContent>
        <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
          <Box sx={{ flexGrow: 1 }}>
            <Typography variant="body2" color="text.secondary" gutterBottom>
              {title}
            </Typography>
            
            <Typography variant="h4" component="div" fontWeight="bold" color={`${color}.main`}>
              {loading ? '...' : value}
            </Typography>
            
            {subtitle && (
              <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                {subtitle}
              </Typography>
            )}
            
            {trend && trendValue && (
              <Box sx={{ mt: 1 }}>
                <Chip
                  label={getTrendText(trend, trendValue)}
                  size="small"
                  sx={{
                    backgroundColor: getTrendColor(trend),
                    color: 'white',
                    fontWeight: 'bold',
                    fontSize: '0.75rem'
                  }}
                />
              </Box>
            )}
          </Box>
          
          {icon && (
            <Box sx={{ 
              color: `${color}.main`, 
              opacity: 0.7,
              fontSize: '2rem'
            }}>
              {icon}
            </Box>
          )}
        </Box>
      </CardContent>
    </Card>
  );
};

export default StatsCard;