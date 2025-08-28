import React from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import { ThemeProvider, createTheme } from '@mui/material/styles';
import { CssBaseline, Box } from '@mui/material';
import { TradingProvider } from './services/TradingContext';

// Pages
import Dashboard from './pages/Dashboard';
import Market from './pages/Market';
import Analysis from './pages/Analysis';
import MarketAnalysis from './pages/MarketAnalysis';
import Signals from './pages/Signals';
import NewsAnalysisEnhanced from './pages/NewsAnalysisEnhanced';

// Components
import Header from './components/Header';
import Sidebar from './components/Sidebar';

const darkTheme = createTheme({
  palette: {
    mode: 'dark',
    primary: {
      main: '#00bcd4',
      dark: '#0097a7',
      light: '#33c9dc'
    },
    secondary: {
      main: '#ff9800',
      dark: '#f57c00',
      light: '#ffb74d'
    },
    background: {
      default: '#0a0e1a',
      paper: '#1a1f2e'
    },
    text: {
      primary: '#ffffff',
      secondary: '#b0bec5'
    },
    success: {
      main: '#4caf50'
    },
    error: {
      main: '#f44336'
    },
    warning: {
      main: '#ff9800'
    }
  },
  typography: {
    fontFamily: 'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
    h4: {
      fontWeight: 600,
      fontSize: '1.75rem'
    },
    h5: {
      fontWeight: 600,
      fontSize: '1.5rem'
    },
    h6: {
      fontWeight: 600,
      fontSize: '1.25rem'
    },
    body1: {
      fontSize: '0.95rem'
    },
    body2: {
      fontSize: '0.875rem'
    }
  },
  components: {
    MuiCard: {
      styleOverrides: {
        root: {
          backgroundColor: '#1a1f2e',
          border: '1px solid #2d3748',
          borderRadius: 12
        }
      }
    },
    MuiButton: {
      styleOverrides: {
        root: {
          borderRadius: 8,
          textTransform: 'none',
          fontWeight: 600
        }
      }
    },
    MuiChip: {
      styleOverrides: {
        root: {
          borderRadius: 6
        }
      }
    }
  }
});

function App() {
  return (
    <ThemeProvider theme={darkTheme}>
      <CssBaseline />
      <TradingProvider>
        <Router>
          <Box sx={{ display: 'flex', minHeight: '100vh' }}>
            <Sidebar />
            <Box sx={{ flexGrow: 1, display: 'flex', flexDirection: 'column' }}>
              <Header />
              <Box 
                component="main" 
                sx={{ 
                  flexGrow: 1, 
                  p: 3,
                  backgroundColor: 'background.default',
                  overflow: 'auto'
                }}
              >
                <Routes>
                  <Route path="/" element={<Dashboard />} />
                  <Route path="/dashboard" element={<Dashboard />} />
                  <Route path="/market" element={<Market />} />
                  <Route path="/analysis" element={<Analysis />} />
                  <Route path="/market-analysis" element={<MarketAnalysis />} />
                  <Route path="/signals" element={<Signals />} />
                  <Route path="/news" element={<NewsAnalysisEnhanced />} />
                </Routes>
              </Box>
            </Box>
          </Box>
        </Router>
      </TradingProvider>
    </ThemeProvider>
  );
}

export default App;