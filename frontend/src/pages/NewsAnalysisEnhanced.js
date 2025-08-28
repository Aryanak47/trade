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
  Alert,
  CircularProgress,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  Accordion,
  AccordionSummary,
  AccordionDetails,
  TextField,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Skeleton,
  Checkbox,
  FormControlLabel,
  LinearProgress,
} from '@mui/material';
import {
  Article as NewsIcon,
  Psychology as ClaudeIcon,
  TrendingUp as BullishIcon,
  TrendingDown as BearishIcon,
  Remove as NeutralIcon,
  ExpandMore as ExpandMoreIcon,
  Refresh as RefreshIcon,
  Send as SendIcon,
} from '@mui/icons-material';
import { apiService } from '../services/api';

const NewsAnalysisEnhanced = () => {
  const [loading, setLoading] = useState(false);
  const [selectedContract, setSelectedContract] = useState('CL=F');
  const [newsData, setNewsData] = useState(null);
  const [claudeAnalysis, setClaudeAnalysis] = useState(null);
  const [analysisHistory, setAnalysisHistory] = useState([]);
  const [customAnalysisOpen, setCustomAnalysisOpen] = useState(false);
  const [customNewsData, setCustomNewsData] = useState('');
  const [customPrompt, setCustomPrompt] = useState('');
  const [error, setError] = useState(null);
  const [contracts, setContracts] = useState([]);
  const [selectedArticles, setSelectedArticles] = useState([]);
  const [tokenEstimate, setTokenEstimate] = useState(0);
  const [maxTokens] = useState(8000); // Claude API limit

  const defaultContracts = [
    { symbol: 'CL=F', name: 'Crude Oil WTI' },
    { symbol: 'GC=F', name: 'Gold' },
    { symbol: 'ES=F', name: 'S&P 500 E-mini' },
    { symbol: 'NQ=F', name: 'Nasdaq-100 E-mini' },
    { symbol: 'ZN=F', name: '10-Year Treasury Note' },
    { symbol: 'ZC=F', name: 'Corn' },
  ];

  useEffect(() => {
    loadContracts();
  }, []);

  useEffect(() => {
    loadAnalysisHistory();
  }, [selectedContract]);

  const loadContracts = async () => {
    try {
      const contractsData = await apiService.getContracts();
      setContracts(contractsData || defaultContracts);
    } catch (error) {
      console.error('Error loading contracts:', error);
      setContracts(defaultContracts);
    }
  };

  const loadNewsAndAnalysis = async () => {
    if (!selectedContract) return;
    
    setLoading(true);
    setError(null);
    
    try {
      // Load news and Claude analysis in parallel
      const [newsResponse, analysisResponse] = await Promise.allSettled([
        apiService.getNews(selectedContract),
        apiService.getFundamentalAnalysis(selectedContract)
      ]);

      // Handle news data
      if (newsResponse.status === 'fulfilled') {
        console.log('Raw news data:', newsResponse.value); // Debug log
        setNewsData(newsResponse.value);
      } else {
        console.error('Error loading news:', newsResponse.reason);
        setNewsData(null);
      }

      // Handle Claude analysis
      if (analysisResponse.status === 'fulfilled') {
        console.log('Raw Claude analysis:', analysisResponse.value); // Debug log
        setClaudeAnalysis(analysisResponse.value);
      } else {
        console.error('Error loading Claude analysis:', analysisResponse.reason);
        setClaudeAnalysis(null);
      }
      
    } catch (err) {
      setError('Failed to load data: ' + err.message);
      console.error('Error loading news and analysis:', err);
    } finally {
      setLoading(false);
    }
  };

  const loadAnalysisHistory = async () => {
    try {
      const historyResponse = await apiService.getAnalysisHistory(10);
      setAnalysisHistory(historyResponse || []);
    } catch (err) {
      console.error('Error loading analysis history:', err);
      setAnalysisHistory([]);
    }
  };

  const triggerNewAnalysis = async () => {
    if (!selectedContract) return;
    
    setLoading(true);
    setError(null);
    
    try {
      await apiService.triggerAnalysis(selectedContract, 'fundamental');
      // Wait a moment for analysis to complete
      setTimeout(async () => {
        await loadNewsAndAnalysis();
        await loadAnalysisHistory();
      }, 2000);
    } catch (err) {
      setError('Failed to trigger analysis: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  const sendCustomAnalysis = async () => {
    if (!selectedContract || !customNewsData.trim()) {
      setError('Please provide news data for analysis');
      return;
    }
    
    setLoading(true);
    setError(null);
    
    try {
      const response = await apiService.sendCustomAnalysis(
        selectedContract,
        customNewsData,
        customPrompt || null
      );
      
      setClaudeAnalysis(response);
      setCustomAnalysisOpen(false);
      setCustomNewsData('');
      setCustomPrompt('');
      await loadAnalysisHistory();
      
    } catch (err) {
      setError('Failed to send custom analysis: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  const getSentimentIcon = (score) => {
    const numScore = parseFloat(score) || 0;
    if (numScore > 0.1) return <BullishIcon color="success" />;
    if (numScore < -0.1) return <BearishIcon color="error" />;
    return <NeutralIcon color="action" />;
  };

  const getSentimentColor = (score) => {
    const numScore = parseFloat(score) || 0;
    if (numScore > 0.1) return 'success';
    if (numScore < -0.1) return 'error';
    return 'default';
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

  const truncateText = (text, maxLength = 150) => {
    if (!text || text.length <= maxLength) return text;
    return text.substring(0, maxLength) + '...';
  };

  // Estimate token count (rough approximation: 1 token ≈ 4 characters)
  const estimateTokens = (text) => {
    return Math.ceil((text || '').length / 4);
  };

  // Calculate total tokens for selected articles
  const calculateTotalTokens = () => {
    return selectedArticles.reduce((total, article) => {
      const articleText = `${article.title || ''} ${article.content || ''}`;
      return total + estimateTokens(articleText);
    }, 0);
  };

  // Handle article selection
  const handleArticleSelection = (article, isSelected) => {
    let newSelected;
    if (isSelected) {
      newSelected = [...selectedArticles, article];
    } else {
      newSelected = selectedArticles.filter(a => a.url !== article.url);
    }
    
    setSelectedArticles(newSelected);
    
    // Update token estimate
    const totalTokens = newSelected.reduce((total, art) => {
      const articleText = `${art.title || ''} ${art.content || ''}`;
      return total + estimateTokens(articleText);
    }, 0);
    setTokenEstimate(totalTokens);
  };

  // Check if article is selected
  const isArticleSelected = (article) => {
    return selectedArticles.some(a => a.url === article.url);
  };

  // Get importance level text
  const getImportanceLevel = (score) => {
    if (score >= 0.8) return { text: 'CRITICAL', color: 'error' };
    if (score >= 0.6) return { text: 'HIGH', color: 'warning' };
    if (score >= 0.4) return { text: 'MEDIUM', color: 'info' };
    return { text: 'LOW', color: 'default' };
  };

  // Analyze selected articles
  const analyzeSelectedArticles = async () => {
    if (selectedArticles.length === 0 || tokenEstimate > maxTokens) return;
    
    setLoading(true);
    setError(null);
    
    try {
      const response = await apiService.analyzeSelectedArticles(selectedContract, selectedArticles);
      
      if (response.success) {
        setClaudeAnalysis(response.data);
        await loadAnalysisHistory();
        
        // Clear selection after successful analysis
        setSelectedArticles([]);
        setTokenEstimate(0);
      } else {
        setError(`Analysis failed: ${response.error}`);
      }
      
    } catch (err) {
      setError('Failed to analyze selected articles: ' + err.message);
      console.error('Selected articles analysis error:', err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Box sx={{ p: 3 }}>
      {/* Header */}
      <Box sx={{ mb: 3, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Box>
          <Typography variant="h4" fontWeight="bold">
            News & Claude Analysis
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Real-time news analysis powered by Claude AI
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
              {(contracts && Array.isArray(contracts) && contracts.length > 0) ? contracts.map((contract) => (
                <MenuItem key={contract.symbol} value={contract.symbol}>
                  {contract.symbol} - {contract.name}
                </MenuItem>
              )) : defaultContracts.map((contract) => (
                <MenuItem key={contract.symbol} value={contract.symbol}>
                  {contract.symbol} - {contract.name}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
          
          <Button
            variant="outlined"
            startIcon={<SendIcon />}
            onClick={() => setCustomAnalysisOpen(true)}
            disabled={loading}
          >
            Custom Analysis
          </Button>
          
          <Button
            variant="outlined"
            startIcon={loading ? <CircularProgress size={16} /> : <RefreshIcon />}
            onClick={loadNewsAndAnalysis}
            disabled={loading}
          >
            {loading ? 'Loading...' : 'Load News & Analysis'}
          </Button>
        </Box>
      </Box>

      {/* Error Alert */}
      {error && (
        <Alert severity="error" sx={{ mb: 3 }} onClose={() => setError(null)}>
          {error}
        </Alert>
      )}

      <Grid container spacing={3}>
        {/* Claude Analysis Result */}
        <Grid item xs={12} md={6}>
          <Card>
            <CardHeader
              title="Claude AI Analysis"
              avatar={<ClaudeIcon color="primary" />}
              subheader={selectedContract ? `Analysis for ${selectedContract}` : 'Select a contract'}
            />
            <CardContent>
              {loading && !claudeAnalysis ? (
                <Box>
                  <Skeleton variant="text" height={40} />
                  <Skeleton variant="text" height={30} />
                  <Skeleton variant="rectangular" height={80} sx={{ mt: 2 }} />
                </Box>
              ) : claudeAnalysis ? (
                <Box>
                  <Box sx={{ display: 'flex', gap: 2, mb: 2, flexWrap: 'wrap' }}>
                    <Chip
                      label={claudeAnalysis.fundamental_bias || 'No Bias'}
                      color={getBiasColor(claudeAnalysis.fundamental_bias)}
                      variant="outlined"
                    />
                    <Chip
                      label={`${((claudeAnalysis.confidence || 0) * 100).toFixed(0)}% Confidence`}
                      color="info"
                      variant="outlined"
                    />
                    {claudeAnalysis.api_status && (
                      <Chip
                        label={claudeAnalysis.api_status === 'available' ? '🤖 Live Analysis' : 
                               claudeAnalysis.api_status === 'cached' ? '⚡ Cached' : 
                               claudeAnalysis.api_status === 'database_cached' ? '💾 DB Cache' : 
                               '❌ Issue'}
                        color={claudeAnalysis.api_status === 'available' ? 'success' : 
                               claudeAnalysis.api_status.includes('cached') ? 'info' : 'warning'}
                        size="small"
                      />
                    )}
                  </Box>
                  
                  <Typography variant="body2" color="text.secondary" gutterBottom>
                    <strong>Primary Driver:</strong> {claudeAnalysis.primary_driver || 'N/A'}
                  </Typography>
                  
                  <Typography variant="body2" color="text.secondary" gutterBottom>
                    <strong>Sentiment Score:</strong> {(claudeAnalysis.sentiment_score || 0).toFixed(3)}
                    {getSentimentIcon(claudeAnalysis.sentiment_score)}
                  </Typography>
                  
                  <Typography variant="body2" color="text.secondary" gutterBottom>
                    <strong>Time Horizon:</strong> {claudeAnalysis.time_horizon || 'N/A'}
                  </Typography>
                  
                  <Typography variant="body2" color="text.secondary" gutterBottom>
                    <strong>Last Updated:</strong> {formatTimestamp(claudeAnalysis.timestamp)}
                  </Typography>
                  
                  {claudeAnalysis.reasoning && (
                    <Box sx={{ mt: 2, p: 2, backgroundColor: 'action.hover', borderRadius: 1 }}>
                      <Typography variant="body2" fontWeight="bold" gutterBottom>
                        Claude's Reasoning:
                      </Typography>
                      <Typography variant="body2">
                        {claudeAnalysis.reasoning}
                      </Typography>
                    </Box>
                  )}
                  
                  {claudeAnalysis.key_data_points && claudeAnalysis.key_data_points.length > 0 && (
                    <Box sx={{ mt: 2 }}>
                      <Typography variant="body2" fontWeight="bold" gutterBottom>
                        Key Data Points:
                      </Typography>
                      {claudeAnalysis.key_data_points.map((point, index) => (
                        <Chip
                          key={index}
                          label={typeof point === 'object' ? `${point.metric}: ${point.value}` : point}
                          size="small"
                          sx={{ mr: 1, mb: 1 }}
                          variant="outlined"
                        />
                      ))}
                    </Box>
                  )}

                  {claudeAnalysis.error && (
                    <Alert severity="warning" sx={{ mt: 2 }}>
                      Analysis Error: {claudeAnalysis.error}
                    </Alert>
                  )}
                </Box>
              ) : (
                <Box sx={{ textAlign: 'center', py: 4 }}>
                  <Typography variant="h6" color="text.secondary">
                    No analysis available
                  </Typography>
                  <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                    Select a contract and click "Refresh Analysis" to generate Claude AI insights
                  </Typography>
                </Box>
              )}
            </CardContent>
          </Card>
        </Grid>

        {/* News Summary */}
        <Grid item xs={12} md={6}>
          <Card>
            <CardHeader
              title="News Summary"
              avatar={<NewsIcon color="secondary" />}
              subheader={newsData ? `${newsData.summary?.total_articles || newsData.articles?.length || 0} articles analyzed` : 'Loading...'}
            />
            <CardContent>
              {loading && !newsData ? (
                <Box>
                  <Skeleton variant="rectangular" height={120} />
                  <Skeleton variant="text" height={30} sx={{ mt: 2 }} />
                </Box>
              ) : newsData ? (
                <Box>
                  {(() => {
                    // Calculate sentiment counts from articles data
                    const articles = newsData.articles || [];
                    const bullishCount = articles.filter(article => {
                      const sentiment = parseFloat(article.sentimentScore || article.sentiment_score || article.sentiment || 0);
                      return sentiment > 0.1;
                    }).length;
                    const bearishCount = articles.filter(article => {
                      const sentiment = parseFloat(article.sentimentScore || article.sentiment_score || article.sentiment || 0);
                      return sentiment < -0.1;
                    }).length;
                    const neutralCount = articles.length - bullishCount - bearishCount;
                    
                    return (
                      <>
                        <Grid container spacing={2}>
                          <Grid item xs={4}>
                            <Box sx={{ textAlign: 'center' }}>
                              <Typography variant="h4" color="success.main">
                                {bullishCount}
                              </Typography>
                              <Typography variant="body2" color="text.secondary">
                                Bullish
                              </Typography>
                            </Box>
                          </Grid>
                          <Grid item xs={4}>
                            <Box sx={{ textAlign: 'center' }}>
                              <Typography variant="h4" color="error.main">
                                {bearishCount}
                              </Typography>
                              <Typography variant="body2" color="text.secondary">
                                Bearish
                              </Typography>
                            </Box>
                          </Grid>
                          <Grid item xs={4}>
                            <Box sx={{ textAlign: 'center' }}>
                              <Typography variant="h4" color="text.secondary">
                                {neutralCount}
                              </Typography>
                              <Typography variant="body2" color="text.secondary">
                                Neutral
                              </Typography>
                            </Box>
                          </Grid>
                        </Grid>
                        
                        <Box sx={{ mt: 3 }}>
                          <Typography variant="body2" gutterBottom>
                            <strong>Average Sentiment:</strong> {(newsData.summary?.avgSentiment || newsData.summary?.avg_sentiment || newsData.summary?.weighted_sentiment || 0).toFixed(3)}
                            {getSentimentIcon(newsData.summary?.avgSentiment || newsData.summary?.avg_sentiment || newsData.summary?.weighted_sentiment)}
                          </Typography>
                          <Typography variant="body2" gutterBottom>
                            <strong>Last Updated:</strong> {formatTimestamp(newsData.summary?.lastUpdated || newsData.summary?.last_updated || newsData.timestamp)}
                          </Typography>
                          {(newsData.cache_status || newsData.summary?.cache_status) && (
                            <Chip
                              label={newsData.cache_status === 'fresh' || newsData.summary?.cache_status === 'fresh' ? '🔄 Fresh' : 
                                     newsData.cache_status === 'cached' || newsData.summary?.cache_status === 'cached' ? '⚡ Cached' : 
                                     newsData.cache_status === 'database_cached' || newsData.summary?.cache_status === 'database_cached' ? '💾 DB Cache' : '❓ Unknown'}
                              color={newsData.cache_status === 'fresh' || newsData.summary?.cache_status === 'fresh' ? 'success' : 'info'}
                              size="small"
                              sx={{ mt: 1 }}
                            />
                          )}
                        </Box>
                      </>
                    );
                  })()}
                </Box>
              ) : (
                <Box sx={{ textAlign: 'center', py: 4 }}>
                  <Typography color="text.secondary">
                    No news data available
                  </Typography>
                  <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                    Try refreshing or check your backend connection
                  </Typography>
                </Box>
              )}
            </CardContent>
          </Card>
        </Grid>

        {/* Load News Button */}
        {(!newsData || !newsData.articles || newsData.articles.length === 0) && !loading && (
          <Grid item xs={12}>
            <Card>
              <CardContent sx={{ textAlign: 'center', py: 4 }}>
                <Typography variant="h6" color="text.secondary" gutterBottom>
                  No news data loaded
                </Typography>
                <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
                  Click "Load News & Analysis" to fetch the latest news articles for analysis
                </Typography>
                <Button
                  variant="contained"
                  size="large"
                  startIcon={<RefreshIcon />}
                  onClick={loadNewsAndAnalysis}
                >
                  Load News & Analysis
                </Button>
              </CardContent>
            </Card>
          </Grid>
        )}

        {/* Selectable News Articles */}
        {newsData && newsData.articles && newsData.articles.length > 0 && (
          <Grid item xs={12}>
            <Card>
              <CardHeader
                title="Select News Articles for Analysis"
                subheader={
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mt: 1 }}>
                    <Typography variant="body2">
                      {newsData.articles.length} articles available • {selectedArticles.length} selected
                    </Typography>
                    {tokenEstimate > 0 && (
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <Typography variant="body2" color={tokenEstimate > maxTokens ? 'error' : 'info'}>
                          ~{tokenEstimate} tokens ({Math.round((tokenEstimate/maxTokens)*100)}%)
                        </Typography>
                        <LinearProgress 
                          variant="determinate" 
                          value={Math.min((tokenEstimate/maxTokens)*100, 100)}
                          color={tokenEstimate > maxTokens ? 'error' : 'info'}
                          sx={{ width: 100, height: 6, borderRadius: 3 }}
                        />
                      </Box>
                    )}
                  </Box>
                }
                action={
                  <Box sx={{ display: 'flex', gap: 1 }}>
                    <Button 
                      size="small" 
                      onClick={() => {
                        setSelectedArticles([]);
                        setTokenEstimate(0);
                      }}
                      disabled={selectedArticles.length === 0}
                    >
                      Clear All
                    </Button>
                    <Button
                      variant="contained"
                      size="small"
                      disabled={selectedArticles.length === 0 || tokenEstimate > maxTokens}
                      onClick={analyzeSelectedArticles}
                    >
                      Analyze Selected ({selectedArticles.length})
                    </Button>
                  </Box>
                }
              />
              <CardContent>
                {tokenEstimate > maxTokens && (
                  <Alert severity="warning" sx={{ mb: 2 }}>
                    Selected articles exceed Claude API token limit ({tokenEstimate} > {maxTokens}). Please deselect some articles.
                  </Alert>
                )}
                
                <TableContainer component={Paper} sx={{ backgroundColor: 'transparent' }}>
                  <Table>
                    <TableHead>
                      <TableRow>
                        <TableCell padding="checkbox">
                          <FormControlLabel
                            control={
                              <Checkbox
                                indeterminate={selectedArticles.length > 0 && selectedArticles.length < newsData.articles.length}
                                checked={selectedArticles.length === newsData.articles.length}
                                onChange={(e) => {
                                  if (e.target.checked) {
                                    setSelectedArticles([...newsData.articles]);
                                    const totalTokens = newsData.articles.reduce((total, art) => {
                                      const articleText = `${art.title || ''} ${art.content || ''}`;
                                      return total + estimateTokens(articleText);
                                    }, 0);
                                    setTokenEstimate(totalTokens);
                                  } else {
                                    setSelectedArticles([]);
                                    setTokenEstimate(0);
                                  }
                                }}
                              />
                            }
                            label=""
                          />
                        </TableCell>
                        <TableCell><strong>Importance</strong></TableCell>
                        <TableCell><strong>Headline</strong></TableCell>
                        <TableCell><strong>Source</strong></TableCell>
                        <TableCell><strong>Sentiment</strong></TableCell>
                        <TableCell><strong>Published</strong></TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {newsData.articles
                        .sort((a, b) => (b.importanceScore || b.importance_score || 0) - (a.importanceScore || a.importance_score || 0))
                        .slice(0, 20)
                        .map((article, index) => {
                          const importance = getImportanceLevel(article.importanceScore || article.importance_score || 0);
                          const isSelected = isArticleSelected(article);
                          
                          return (
                            <TableRow 
                              key={index}
                              sx={{ 
                                backgroundColor: isSelected ? 'action.selected' : 'inherit',
                                '&:hover': { backgroundColor: 'action.hover' }
                              }}
                            >
                              <TableCell padding="checkbox">
                                <Checkbox
                                  checked={isSelected}
                                  onChange={(e) => handleArticleSelection(article, e.target.checked)}
                                />
                              </TableCell>
                              <TableCell>
                                <Chip
                                  label={importance.text}
                                  color={importance.color}
                                  size="small"
                                  variant="outlined"
                                />
                                <Typography variant="caption" display="block" color="text.secondary">
                                  {((article.importanceScore || article.importance_score || 0) * 100).toFixed(0)}%
                                </Typography>
                              </TableCell>
                              <TableCell>
                                <Box>
                                  <Typography 
                                    variant="body2" 
                                    fontWeight="bold"
                                    component="a"
                                    href={article.url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    sx={{
                                      color: 'primary.main',
                                      textDecoration: 'none',
                                      cursor: 'pointer',
                                      '&:hover': {
                                        textDecoration: 'underline'
                                      }
                                    }}
                                  >
                                    {truncateText(article.headline || article.title, 60)}
                                  </Typography>
                                  {(article.content || article.description) && (
                                    <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.5 }}>
                                      {truncateText(article.content || article.description, 80)}
                                    </Typography>
                                  )}
                                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mt: 0.5, flexWrap: 'wrap' }}>
                                    <Typography variant="caption" color="info.main">
                                      ~{estimateTokens(`${article.title || ''} ${article.content || ''}`)} tokens
                                    </Typography>
                                    {(article.relevanceScore || article.relevance_score) !== undefined && (
                                      <Chip
                                        label={`Rel: ${((article.relevanceScore || article.relevance_score) * 100).toFixed(0)}%`}
                                        size="small"
                                        variant="outlined"
                                        color="secondary"
                                        sx={{ height: 16, fontSize: '0.65rem' }}
                                      />
                                    )}
                                  </Box>
                                </Box>
                              </TableCell>
                              <TableCell>
                                <Box>
                                  <Typography variant="body2">
                                    {article.source || article.source_name || 'Unknown'}
                                  </Typography>
                                  {(article.relevanceScore || article.relevance_score) !== undefined && (
                                    <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.5 }}>
                                      Relevance: {((article.relevanceScore || article.relevance_score) * 100).toFixed(0)}%
                                    </Typography>
                                  )}
                                </Box>
                              </TableCell>
                              <TableCell>
                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                  {getSentimentIcon(article.sentimentScore || article.sentiment_score || article.sentiment)}
                                  <Chip
                                    label={parseFloat(article.sentimentScore || article.sentiment_score || article.sentiment || 0).toFixed(2)}
                                    color={getSentimentColor(article.sentimentScore || article.sentiment_score || article.sentiment)}
                                    size="small"
                                    variant="outlined"
                                  />
                                </Box>
                              </TableCell>
                              <TableCell>
                                <Typography variant="body2" color="text.secondary">
                                  {formatTimestamp(article.published_at || article.publishedAt || article.date)}
                                </Typography>
                              </TableCell>
                            </TableRow>
                          );
                        })
                      }
                    </TableBody>
                  </Table>
                </TableContainer>
              </CardContent>
            </Card>
          </Grid>
        )}

        {/* Analysis History */}
        {analysisHistory.length > 0 && (
          <Grid item xs={12}>
            <Card>
              <CardHeader
                title="Analysis History"
                subheader="Recent Claude AI analyses"
              />
              <CardContent>
                <Box>
                  {analysisHistory.map((analysis, index) => (
                    <Accordion key={analysis.id || index}>
                      <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, width: '100%' }}>
                          <Typography variant="h6">{analysis.symbol || analysis.contract}</Typography>
                          <Chip
                            label={analysis.fundamental_bias || analysis.claudeAnalysis?.fundamental_bias || 'No Bias'}
                            color={getBiasColor(analysis.fundamental_bias || analysis.claudeAnalysis?.fundamental_bias)}
                            size="small"
                          />
                          <Box sx={{ flexGrow: 1 }} />
                          <Typography variant="body2" color="text.secondary">
                            {formatTimestamp(analysis.timestamp)}
                          </Typography>
                          {analysis.isCustom && (
                            <Chip label="Custom" color="secondary" size="small" />
                          )}
                        </Box>
                      </AccordionSummary>
                      <AccordionDetails>
                        <Box>
                          <Typography variant="body2" gutterBottom>
                            <strong>Confidence:</strong> {((analysis.confidence || analysis.claudeAnalysis?.confidence || 0) * 100).toFixed(0)}%
                          </Typography>
                          <Typography variant="body2" gutterBottom>
                            <strong>Primary Driver:</strong> {analysis.primary_driver || analysis.claudeAnalysis?.primary_driver || 'N/A'}
                          </Typography>
                          {(analysis.reasoning || analysis.claudeAnalysis?.reasoning) && (
                            <Typography variant="body2" sx={{ mt: 2 }}>
                              <strong>Reasoning:</strong> {analysis.reasoning || analysis.claudeAnalysis?.reasoning}
                            </Typography>
                          )}
                        </Box>
                      </AccordionDetails>
                    </Accordion>
                  ))}
                </Box>
              </CardContent>
            </Card>
          </Grid>
        )}
      </Grid>

      {/* Custom Analysis Dialog */}
      <Dialog open={customAnalysisOpen} onClose={() => setCustomAnalysisOpen(false)} maxWidth="md" fullWidth>
        <DialogTitle>Custom Claude Analysis</DialogTitle>
        <DialogContent>
          <Box sx={{ mt: 2 }}>
            <TextField
              fullWidth
              multiline
              rows={8}
              label="News Data / Custom Input"
              placeholder="Paste news articles, market reports, or any text data you want Claude to analyze..."
              value={customNewsData}
              onChange={(e) => setCustomNewsData(e.target.value)}
              sx={{ mb: 2 }}
            />
            
            <TextField
              fullWidth
              multiline
              rows={4}
              label="Custom Prompt (Optional)"
              placeholder="Provide specific instructions for Claude's analysis..."
              value={customPrompt}
              onChange={(e) => setCustomPrompt(e.target.value)}
              helperText="Leave empty to use the default analysis prompt"
            />
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setCustomAnalysisOpen(false)}>Cancel</Button>
          <Button
            onClick={sendCustomAnalysis}
            variant="contained"
            startIcon={loading ? <CircularProgress size={16} /> : <SendIcon />}
            disabled={loading || !customNewsData.trim()}
          >
            {loading ? 'Analyzing...' : 'Send to Claude'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default NewsAnalysisEnhanced;