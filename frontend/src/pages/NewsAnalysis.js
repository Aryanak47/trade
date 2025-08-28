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
  Paper,
  CircularProgress,
  Alert,
  List,
  ListItem,
  ListItemText,
  Divider,
  TextField,
  Tab,
  Tabs,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  IconButton,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Switch,
  FormControlLabel,
  Tooltip
} from '@mui/material';
import {
  ExpandMore as ExpandMoreIcon,
  Article as ArticleIcon,
  TrendingUp as TrendingUpIcon,
  TrendingDown as TrendingDownIcon,
  Refresh as RefreshIcon,
  Psychology as PsychologyIcon,
  Edit as EditIcon,
  Save as SaveIcon,
  Cancel as CancelIcon,
  Settings as SettingsIcon,
  Source as SourceIcon,
  Analytics as AnalyticsIcon,
  Visibility as VisibilityIcon,
  Send as SendIcon
} from '@mui/icons-material';
import { useTradingContext } from '../services/TradingContext';
import apiService from '../services/api';

const NewsAnalyzer = () => {
  const {
    contracts,
    selectedContract,
    setSelectedContract
  } = useTradingContext();

  // Core state
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [newsData, setNewsData] = useState(null);
  const [filteredNews, setFilteredNews] = useState([]);
  
  // News filtering and analysis
  const [relevanceThreshold, setRelevanceThreshold] = useState(0.3);
  const [sentimentFilter, setSentimentFilter] = useState('all'); // all, positive, negative, neutral
  const [sourceFilter, setSourceFilter] = useState('all');
  const [timeFilter, setTimeFilter] = useState(24); // hours
  
  // Noise reduction settings
  const [enableNoiseReduction, setEnableNoiseReduction] = useState(true);
  const [keywordsOnly, setKeywordsOnly] = useState(true);
  
  // Statistics
  const [newsStats, setNewsStats] = useState({
    total: 0,
    filtered: 0,
    sources: {},
    avgRelevance: 0,
    avgSentiment: 0
  });
  
  // Available sources
  const [availableSources, setAvailableSources] = useState([
    { name: 'MarketAux', enabled: true, priority: 'high' },
    { name: 'NewsAPI', enabled: true, priority: 'medium' },
    { name: 'RSS Feeds', enabled: true, priority: 'medium' },
    { name: 'Economic Calendar', enabled: true, priority: 'high' }
  ]);

  useEffect(() => {
    if (selectedContract) {
      loadContractNews();
    }
  }, [selectedContract]);
  
  useEffect(() => {
    if (newsData) {
      applyNewsFilters();
    }
  }, [newsData, relevanceThreshold, sentimentFilter, sourceFilter, timeFilter, enableNoiseReduction, keywordsOnly]);

  const loadContractNews = async () => {
    if (!selectedContract || loading) return;
    
    setLoading(true);
    setError(null);
    
    try {
      console.log('🔍 NewsAnalyzer - Loading contract-specific news for:', selectedContract);
      
      // Get symbol-specific news data
      const newsResult = await apiService.getNews(selectedContract, 1);
      console.log('📰 NewsAnalyzer - Raw news result:', newsResult);
      
      // Handle both direct data and nested data structure
      const rawNewsData = newsResult?.data || newsResult;
      setNewsData(rawNewsData);
      
      // Calculate initial statistics
      calculateNewsStats(rawNewsData);
      
    } catch (err) {
      setError(err.message);
      console.error('❌ Error loading contract news:', err);
    } finally {
      setLoading(false);
    }
  };
  
  const applyNewsFilters = () => {
    if (!newsData || !newsData.articles) {
      setFilteredNews([]);
      return;
    }
    
    console.log('🔧 Applying news filters with settings:', {
      relevanceThreshold,
      sentimentFilter,
      sourceFilter,
      timeFilter,
      enableNoiseReduction,
      keywordsOnly
    });
    
    let filtered = [...newsData.articles];
    
    // Time filter
    const cutoffTime = new Date(Date.now() - timeFilter * 60 * 60 * 1000);
    filtered = filtered.filter(article => {
      const publishedAt = new Date(article.published_at || article.publishedAt || Date.now());
      return publishedAt >= cutoffTime;
    });
    
    // Relevance threshold filter
    filtered = filtered.filter(article => {
      const relevance = article.relevance_score || 0;
      return relevance >= relevanceThreshold;
    });
    
    // Sentiment filter
    if (sentimentFilter !== 'all') {
      filtered = filtered.filter(article => {
        const sentiment = article.sentiment_score || 0;
        if (sentimentFilter === 'positive') return sentiment > 0.1;
        if (sentimentFilter === 'negative') return sentiment < -0.1;
        if (sentimentFilter === 'neutral') return Math.abs(sentiment) <= 0.1;
        return true;
      });
    }
    
    // Source filter
    if (sourceFilter !== 'all') {
      filtered = filtered.filter(article => {
        const source = article.source || '';
        return source.toLowerCase().includes(sourceFilter.toLowerCase());
      });
    }
    
    // Noise reduction - prioritize high-relevance, high-priority sources
    if (enableNoiseReduction) {
      filtered = filtered.filter(article => {
        // Keep articles with high relevance
        const relevance = article.relevance_score || 0;
        if (relevance > 0.7) return true;
        
        // Keep articles from high-priority sources
        const source = article.source || '';
        if (source.includes('MarketAux') || source.includes('Economic Calendar')) return true;
        
        // Filter out low-relevance noise
        return relevance > 0.2;
      });
    }
    
    // Keywords-only filter - only articles with contract-specific keywords
    if (keywordsOnly && selectedContract) {
      const contractKeywords = getContractKeywords(selectedContract);
      filtered = filtered.filter(article => {
        const text = `${article.headline || ''} ${article.content || ''}`.toLowerCase();
        return contractKeywords.some(keyword => text.includes(keyword.toLowerCase()));
      });
    }
    
    // Sort by relevance and recency
    filtered.sort((a, b) => {
      const scoreA = (a.relevance_score || 0) * 0.7 + 
                    (new Date(a.published_at || 0).getTime() / 1000000000) * 0.3;
      const scoreB = (b.relevance_score || 0) * 0.7 + 
                    (new Date(b.published_at || 0).getTime() / 1000000000) * 0.3;
      return scoreB - scoreA;
    });
    
    console.log(`📊 Filtered ${newsData.articles.length} articles down to ${filtered.length} relevant articles`);
    setFilteredNews(filtered);
    
    // Update statistics
    updateFilteredStats(filtered);
  };
  
  const getContractKeywords = (symbol) => {
    const keywordMap = {
      'CL=F': ['crude', 'oil', 'WTI', 'petroleum', 'energy', 'OPEC', 'refinery', 'gasoline', 'drilling'],
      'GC=F': ['gold', 'precious', 'metals', 'bullion', 'inflation', 'dollar', 'Fed', 'monetary'],
      'ES=F': ['S&P', 'equity', 'stocks', 'market', 'index', 'earnings', 'GDP', 'economy'],
      'NQ=F': ['NASDAQ', 'tech', 'technology', 'growth', 'innovation', 'software', 'internet'],
      'ZN=F': ['treasury', 'bonds', 'yield', 'rates', 'Fed', 'monetary', 'inflation', 'debt'],
      'ZC=F': ['corn', 'grain', 'agriculture', 'harvest', 'weather', 'farming', 'crop']
    };
    return keywordMap[symbol] || [];
  };
  
  const calculateNewsStats = (rawNewsData) => {
    if (!rawNewsData || !rawNewsData.articles) return;
    
    const articles = rawNewsData.articles;
    const sources = {};
    let totalRelevance = 0;
    let totalSentiment = 0;
    
    articles.forEach(article => {
      const source = article.source || 'Unknown';
      sources[source] = (sources[source] || 0) + 1;
      totalRelevance += article.relevance_score || 0;
      totalSentiment += article.sentiment_score || 0;
    });
    
    setNewsStats({
      total: articles.length,
      filtered: articles.length,
      sources,
      avgRelevance: articles.length > 0 ? totalRelevance / articles.length : 0,
      avgSentiment: articles.length > 0 ? totalSentiment / articles.length : 0
    });
  };
  
  const updateFilteredStats = (filtered) => {
    const sources = {};
    let totalRelevance = 0;
    let totalSentiment = 0;
    
    filtered.forEach(article => {
      const source = article.source || 'Unknown';
      sources[source] = (sources[source] || 0) + 1;
      totalRelevance += article.relevance_score || 0;
      totalSentiment += article.sentiment_score || 0;
    });
    
    setNewsStats(prev => ({
      ...prev,
      filtered: filtered.length,
      sources,
      avgRelevance: filtered.length > 0 ? totalRelevance / filtered.length : 0,
      avgSentiment: filtered.length > 0 ? totalSentiment / filtered.length : 0
    }));
  };
  
  const formatNewsForClaude = (newsData) => {
    if (!newsData) return '';
    
    const articles = newsData.articles || [];
    const summary = newsData.summary || {};
    
    let formatted = `=== NEWS ANALYSIS FOR CLAUDE ===\n\n`;
    
    // Add summary
    formatted += `SUMMARY:\n`;
    formatted += `Total Articles: ${summary.total_articles || 0}\n`;
    formatted += `Overall Sentiment: ${(summary.weighted_sentiment || 0).toFixed(3)}\n`;
    formatted += `Bullish: ${summary.bullish_articles || 0}, Bearish: ${summary.bearish_articles || 0}, Neutral: ${summary.neutral_articles || 0}\n\n`;
    
    // Add top articles
    formatted += `TOP ARTICLES:\n`;
    articles.slice(0, 10).forEach((article, i) => {
      formatted += `${i + 1}. ${article.headline || article.title || 'No title'}\n`;
      formatted += `   Source: ${article.source}\n`;
      formatted += `   Sentiment: ${(article.sentiment_score || 0).toFixed(2)}\n`;
      formatted += `   Content: ${(article.content || article.summary || '').substring(0, 200)}...\n\n`;
    });
    
    return formatted;
  };
  
  const sendCustomAnalysisRequest = async () => {
    if (!selectedContract || !editableNewsData.trim()) return;
    
    setLoading(true);
    try {
      const result = await apiService.sendCustomAnalysis(selectedContract, editableNewsData, editablePrompt || undefined);
      console.log('Custom analysis result:', result);
      
      setClaudeAnalysis(result);
      setRawClaudeResponse(result);
      
      // Add to history
      const newAnalysis = {
        id: Date.now(),
        timestamp: new Date().toISOString(),
        contract: selectedContract,
        newsData: { custom: true, content: editableNewsData },
        claudeResponse: result,
        claudeAnalysis: result,
        isCustom: true
      };
      setAnalysisHistory(prev => [newAnalysis, ...prev.slice(0, 9)]);
    } catch (err) {
      setError(err.message);
      console.error('Error sending custom analysis:', err);
    } finally {
      setLoading(false);
    }
  };

  const getSentimentColor = (score) => {
    if (score > 0.1) return 'success';
    if (score < -0.1) return 'error';
    return 'warning';
  };

  const getSentimentIcon = (score) => {
    if (score > 0.1) return <TrendingUpIcon />;
    if (score < -0.1) return <TrendingDownIcon />;
    return <TrendingUpIcon style={{ transform: 'rotate(90deg)' }} />;
  };

  const formatTimestamp = (timestamp) => {
    if (!timestamp) return 'N/A';
    return new Date(timestamp).toLocaleString();
  };

  const mockNewsData = {
    articles: [
      {
        title: "Oil Prices Rise on Supply Concerns",
        source: "Market News",
        publishedAt: new Date().toISOString(),
        summary: "Crude oil futures gained as supply disruptions continue across key production regions...",
        sentiment_score: 0.3,
        affected_symbols: ['CL=F']
      },
      {
        title: "Federal Reserve Signals Cautious Approach",
        source: "Reuters",
        publishedAt: new Date(Date.now() - 3600000).toISOString(),
        summary: "Fed officials indicated they will remain data-dependent on future rate decisions...",
        sentiment_score: -0.1,
        affected_symbols: ['ES=F', 'NQ=F', 'GC=F']
      },
      {
        title: "Gold Steady Amid Economic Uncertainty",
        source: "Bloomberg",
        publishedAt: new Date(Date.now() - 7200000).toISOString(),
        summary: "Gold futures held steady as investors weighed economic data and geopolitical tensions...",
        sentiment_score: 0.05,
        affected_symbols: ['GC=F']
      }
    ]
  };

  const displayNewsData = newsData || mockNewsData;

  return (
    <Box>
      {/* Header */}
      <Box sx={{ mb: 3, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Box>
          <Typography variant="h4" fontWeight="bold">
            📰 News Analyzer
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Contract-specific news filtering with noise reduction
          </Typography>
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
            onClick={loadContractNews}
            disabled={loading}
          >
            {loading ? 'Loading...' : 'Refresh News'}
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
        {/* News Collection Overview */}
        <Grid item xs={12} md={6}>
          <Card>
            <CardHeader
              title="News Collection Status"
              avatar={<ArticleIcon color="primary" />}
            />
            <CardContent>
              <Typography variant="body2" gutterBottom>
                <strong>Total Articles Collected:</strong> {displayNewsData.articles?.length || 0}
                {displayNewsData.articles?.length === 0 && (
                  <Chip label="No Data" color="warning" size="small" sx={{ ml: 1 }} />
                )}
              </Typography>
              
              <Typography variant="body2" gutterBottom>
                <strong>Sources:</strong> RSS Feeds, NewsAPI, Economic Calendar
              </Typography>
              
              <Typography variant="body2" gutterBottom>
                <strong>Update Frequency:</strong> Every 5 minutes
              </Typography>
              
              <Typography variant="body2" gutterBottom>
                <strong>Symbol Filter:</strong> {selectedContract || 'All Contracts'}
              </Typography>
              
              <Box sx={{ mt: 2 }}>
                <Typography variant="caption" color="text.secondary">
                  Last Updated: {formatTimestamp(displayNewsData.last_updated || new Date().toISOString())}
                </Typography>
              </Box>
            </CardContent>
          </Card>
        </Grid>

        {/* Claude Analysis Summary */}
        <Grid item xs={12} md={6}>
          <Card>
            <CardHeader
              title="Claude Analysis Summary"
              avatar={<PsychologyIcon color="secondary" />}
            />
            <CardContent>
              {claudeAnalysis ? (
                <Box>
                  {claudeAnalysis.error || claudeAnalysis.api_status === 'unavailable' ? (
                    <Alert severity="warning" sx={{ mb: 2 }}>
                      <Typography variant="body2">
                        <strong>Claude API Issue:</strong> {claudeAnalysis.reasoning || claudeAnalysis.error}
                      </Typography>
                    </Alert>
                  ) : null}
                  
                  <Box sx={{ display: 'flex', gap: 2, mb: 2 }}>
                    <Chip
                      label={claudeAnalysis.fundamental_bias || 'No Bias'}
                      color={claudeAnalysis.fundamental_bias === 'Bullish' ? 'success' : 
                             claudeAnalysis.fundamental_bias === 'Bearish' ? 'error' : 'warning'}
                      variant="outlined"
                    />
                    <Chip
                      label={`${((claudeAnalysis.confidence || 0) * 100).toFixed(0)}% Confidence`}
                      color="info"
                      variant="outlined"
                    />
                  </Box>
                  
                  <Typography variant="body2" color="text.secondary" gutterBottom>
                    <strong>Primary Driver:</strong> {claudeAnalysis.primary_driver || 'N/A'}
                  </Typography>
                  
                  <Typography variant="body2" color="text.secondary" gutterBottom>
                    <strong>Analysis:</strong> {claudeAnalysis.reasoning || claudeAnalysis.analysis_summary || 'No summary available'}
                  </Typography>
                </Box>
              ) : (
                <Typography color="text.secondary">
                  {loading ? 'Loading Claude analysis...' : 'No Claude analysis available. Click "Refresh Analysis" to generate.'}
                </Typography>
              )}
            </CardContent>
          </Card>
        </Grid>

        {/* Recent News Articles */}
        <Grid item xs={12}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <ArticleIcon />
                Recent News Articles ({displayNewsData.articles?.length || 0})
              </Typography>

              {(displayNewsData.articles || []).length === 0 ? (
                <Alert severity="info" sx={{ mb: 2 }}>
                  <Typography variant="body2">
                    No news articles available. This could be due to:
                  </Typography>
                  <ul style={{ margin: '8px 0', paddingLeft: '20px' }}>
                    <li>NewsAPI rate limits or invalid API key</li>
                    <li>RSS feeds temporarily unavailable</li>
                    <li>Network connectivity issues</li>
                  </ul>
                  <Typography variant="body2">
                    Check the backend logs for more details.
                  </Typography>
                </Alert>
              ) : (
                <List>
                  {(displayNewsData.articles || []).slice(0, 10).map((article, index) => {
                    const timeAgo = article.publishedAt ? 
                      Math.round((new Date() - new Date(article.publishedAt)) / (1000 * 60 * 60)) : 0;
                    
                    return (
                      <React.Fragment key={index}>
                        <ListItem>
                          <ListItemText
                            primary={
                              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                <Typography variant="subtitle1">
                                  {article.title || article.headline || 'No title'}
                                </Typography>
                                {article.sentiment_score && (
                                  <Chip
                                    icon={getSentimentIcon(article.sentiment_score)}
                                    label={`${(article.sentiment_score * 100).toFixed(0)}%`}
                                    size="small"
                                    color={getSentimentColor(article.sentiment_score)}
                                    variant="outlined"
                                  />
                                )}
                              </Box>
                            }
                            secondary={
                              <Box>
                                <Typography variant="body2" color="text.secondary">
                                  {article.source} • {timeAgo}h ago
                                </Typography>
                                <Typography variant="body2" sx={{ mt: 0.5 }}>
                                  {(article.summary || article.content || 'No content available').substring(0, 200)}...
                                </Typography>
                                {article.affected_symbols && article.affected_symbols.length > 0 && (
                                  <Box sx={{ mt: 1 }}>
                                    {article.affected_symbols.map((symbol, idx) => (
                                      <Chip
                                        key={idx}
                                        label={symbol}
                                        size="small"
                                        variant="outlined"
                                        sx={{ mr: 0.5 }}
                                      />
                                    ))}
                                  </Box>
                                )}
                              </Box>
                            }
                          />
                        </ListItem>
                        {index < (displayNewsData.articles?.length || 0) - 1 && <Divider />}
                      </React.Fragment>
                    );
                  })}
                </List>
              )}
            </CardContent>
          </Card>
        </Grid>

        {/* Claude Processing Details */}
        <Grid item xs={12}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Claude Analysis Process
              </Typography>

              <Accordion>
                <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                  <Typography variant="subtitle1">Step 1: News Data Collection</Typography>
                </AccordionSummary>
                <AccordionDetails>
                  <Typography variant="body2" paragraph>
                    <strong>Sources Used:</strong>
                  </Typography>
                  <ul>
                    <li>NewsAPI.org - Financial news articles</li>
                    <li>RSS Feeds - Bloomberg, Reuters, Economic Calendar</li>
                    <li>Reddit API - Social sentiment (if configured)</li>
                    <li>Economic Calendar - Upcoming events</li>
                  </ul>
                  
                  <Typography variant="body2" paragraph>
                    <strong>Processing:</strong> Each article is analyzed for sentiment using TextBlob, 
                    and filtered for relevance to {selectedContract} using keyword matching.
                  </Typography>
                </AccordionDetails>
              </Accordion>

              <Accordion>
                <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                  <Typography variant="subtitle1">Step 2: Data Formatting for Claude</Typography>
                </AccordionSummary>
                <AccordionDetails>
                  <Typography variant="body2" paragraph>
                    The collected news is formatted into a structured prompt containing:
                  </Typography>
                  <ul>
                    <li>Top 20 recent headlines with timestamps</li>
                    <li>Sentiment scores for each article</li>
                    <li>Upcoming economic events</li>
                    <li>Overall sentiment summary</li>
                    <li>Contract-specific market data</li>
                  </ul>
                </AccordionDetails>
              </Accordion>

              <Accordion>
                <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                  <Typography variant="subtitle1">Step 3: Claude Analysis Response</Typography>
                </AccordionSummary>
                <AccordionDetails>
                  {rawClaudeResponse ? (
                    <Box>
                      <Typography variant="body2" paragraph>
                        <strong>Claude's Response:</strong>
                      </Typography>
                      <Paper sx={{ p: 2, backgroundColor: 'grey.50', maxHeight: 400, overflow: 'auto' }}>
                        <pre style={{ whiteSpace: 'pre-wrap', fontSize: '12px' }}>
                          {JSON.stringify(rawClaudeResponse, null, 2)}
                        </pre>
                      </Paper>
                    </Box>
                  ) : (
                    <Typography variant="body2" color="text.secondary">
                      No Claude response available. Refresh analysis to see Claude's output.
                    </Typography>
                  )}
                </AccordionDetails>
              </Accordion>

              <Accordion>
                <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                  <Typography variant="subtitle1">Step 4: Result Integration</Typography>
                </AccordionSummary>
                <AccordionDetails>
                  <Typography variant="body2" paragraph>
                    Claude's analysis is integrated with technical analysis to provide:
                  </Typography>
                  <ul>
                    <li>Fundamental bias (Bullish/Bearish/Neutral)</li>
                    <li>Primary market drivers</li>
                    <li>Confidence level</li>
                    <li>Key risk factors</li>
                    <li>Time horizon recommendations</li>
                  </ul>
                </AccordionDetails>
              </Accordion>
            </CardContent>
          </Card>
        </Grid>
      </Grid>
    </Box>
  );
};

export default NewsAnalyzer;