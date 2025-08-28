import React from 'react';
import {
  AppBar,
  Toolbar,
  Typography,
  Box,
  Chip,
  IconButton,
  Badge
} from '@mui/material';
import {
  Notifications as NotificationsIcon,
  Settings as SettingsIcon
} from '@mui/icons-material';
import { useTradingContext } from '../services/TradingContext';

const Header = () => {
  const { 
    getActiveSignalsCount, 
    selectedContract 
  } = useTradingContext();

  const signalsCount = getActiveSignalsCount();

  return (
    <AppBar 
      position="static" 
      elevation={0}
      sx={{ 
        backgroundColor: 'background.paper',
        borderBottom: '1px solid #2d3748'
      }}
    >
      <Toolbar>
        <Typography variant="h6" component="div" sx={{ flexGrow: 1, color: 'text.primary' }}>
          Claude AI Futures Trading
        </Typography>
        
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
          {/* Selected Contract */}
          <Chip
            label={selectedContract}
            variant="outlined"
            color="primary"
            size="small"
          />

          {/* Active Signals Count */}
          {signalsCount > 0 && (
            <Chip
              label={`${signalsCount} Active Signals`}
              color="warning"
              size="small"
            />
          )}


          {/* Notifications */}
          <IconButton color="inherit" size="small">
            <Badge badgeContent={signalsCount} color="error">
              <NotificationsIcon sx={{ color: 'text.secondary' }} />
            </Badge>
          </IconButton>

          {/* Settings */}
          <IconButton color="inherit" size="small">
            <SettingsIcon sx={{ color: 'text.secondary' }} />
          </IconButton>
        </Box>
      </Toolbar>
    </AppBar>
  );
};

export default Header;