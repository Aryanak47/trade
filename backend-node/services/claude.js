import Anthropic from '@anthropic-ai/sdk';
import config from '../config/index.js';
import logger from '../utils/logger.js';
import { claudeAnalysis } from '../database/models.js';

class ClaudeAnalyzer {
  constructor() {
    this.client = null;
    this.isAvailable = false;
    this.initialize();
  }

  initialize() {
    try {
      if (!config.ANTHROPIC_API_KEY) {
        logger.warn('⚠️ Anthropic API key not provided - Claude analysis will be unavailable');
        return;
      }

      this.client = new Anthropic({
        apiKey: config.ANTHROPIC_API_KEY,
      });

      this.isAvailable = true;
      logger.info('✅ Claude API client initialized successfully');
    } catch (error) {
      logger.error('❌ Failed to initialize Claude API client:', error.message);
      this.isAvailable = false;
    }
  }

  async testConnection() {
    if (!this.isAvailable) {
      return { available: false, error: 'Claude API not configured' };
    }

    try {
      const response = await this.client.messages.create({
        model: 'claude-sonnet-4-20250514',
        max_tokens: 10,
        messages: [{ role: 'user', content: 'test' }]
      });

      return { available: true, model: 'claude-sonnet-4-20250514' };
    } catch (error) {
      logger.error('Claude API connection test failed:', error.message);
      return { available: false, error: error.message };
    }
  }

  async generateAnalysis(symbol, marketData, newsData, economicData) {
    if (!this.isAvailable) {
      throw new Error('Claude API not available');
    }

    try {
      const contractInfo = config.CONTRACTS[symbol];
      if (!contractInfo) {
        throw new Error(`Unknown contract symbol: ${symbol}`);
      }

      const prompt = this.buildAnalysisPrompt(symbol, contractInfo, marketData, newsData, economicData);
      
      logger.debug(`Generating Claude analysis for ${symbol}...`);
      
      const response = await this.client.messages.create({
        model: 'claude-sonnet-4-20250514',
        max_tokens: 1000,
        temperature: 0.1,
        messages: [{ role: 'user', content: prompt }]
      });

      const analysisText = response.content[0]?.text || '';
      let analysis;
      
      if (!analysisText || analysisText.trim() === '' || analysisText === 'null') {
        // Handle empty/null response
        analysis = {
          fundamental_bias: 'Neutral',
          primary_driver: 'Analysis unavailable - empty response',
          key_data_points: [],
          sentiment_score: 0.5,
          confidence: 0.0,
          time_horizon: 'medium',
          risk_factors: ['Analysis response was empty'],
          catalysts: [],
          reasoning: 'Claude API returned empty response'
        };
      } else {
        try {
          // Clean the response - remove markdown code blocks
          let cleanedText = analysisText.replace(/```json\s*/g, '').replace(/```\s*$/g, '').trim();
          
          // If it starts with "I'll" or other text before JSON, extract JSON part
          if (cleanedText.includes('{') && cleanedText.includes('}')) {
            const startIndex = cleanedText.indexOf('{');
            const endIndex = cleanedText.lastIndexOf('}') + 1;
            cleanedText = cleanedText.substring(startIndex, endIndex);
          }
          
          // Try to parse as JSON
          analysis = JSON.parse(cleanedText);
        } catch (parseError) {
          logger.warn(`JSON parsing failed for ${symbol}: ${parseError.message}`);
          logger.warn(`Raw text: ${analysisText.substring(0, 200)}...`);
          // If not valid JSON, create structured response
          analysis = {
            fundamental_bias: this.extractBias(analysisText),
            primary_driver: this.extractPrimaryDriver(analysisText),
            key_data_points: [],
            sentiment_score: 0.5,
            confidence: 0.7,
            time_horizon: 'medium',
            risk_factors: ['Analysis parsing incomplete'],
            catalysts: [],
            reasoning: analysisText.substring(0, 500) + '...'
          };
        }
      }

      // Add metadata
      analysis.symbol = symbol;
      analysis.timestamp = new Date().toISOString();
      analysis.model = 'claude-sonnet-4-20250514';
      analysis.data_sources = {
        market_data: !!marketData,
        news_data: !!newsData,
        economic_data: !!economicData
      };

      // Save to database
      await claudeAnalysis.create({
        symbol: symbol,
        analysis: analysis,
        confidence: analysis.confidence,
        bias: analysis.fundamental_bias,
        timestamp: new Date(),
        analysis_type: 'standard'
      });

      logger.info(`✅ Generated Claude analysis for ${symbol} - Bias: ${analysis.fundamental_bias}`);
      
      return analysis;

    } catch (error) {
      logger.error(`❌ Failed to generate Claude analysis for ${symbol}:`, error.message);
      throw error;
    }
  }

  // Enhanced analysis with web search for breaking news and real-time data
  async generateEnhancedAnalysis(symbol, marketData, newsData, economicData, useWebSearch = true) {
    if (!this.isAvailable) {
      throw new Error('Claude API not available');
    }

    try {
      const contractInfo = config.CONTRACTS[symbol];
      if (!contractInfo) {
        throw new Error(`Unknown contract symbol: ${symbol}`);
      }

      // Create enhanced prompt that requests web search for latest data
      const enhancedPrompt = this.buildEnhancedAnalysisPrompt(symbol, contractInfo, marketData, newsData, economicData);
      
      logger.info(`🔍 Generating enhanced Claude analysis with web search for ${symbol}...`);
      
      const tools = useWebSearch ? [{
        type: "web_search_20250305",
        name: "web_search",
        max_uses: 3
      }] : [];

      const response = await this.client.messages.create({
        model: 'claude-sonnet-4-20250514',
        max_tokens: 1500,
        temperature: 0.1,
        messages: [{ role: 'user', content: enhancedPrompt }],
        tools: tools
      });

      const analysisText = response.content[0]?.text || '';
      let analysis;
      
      if (!analysisText || analysisText.trim() === '' || analysisText === 'null') {
        // Handle empty/null response
        analysis = {
          fundamental_bias: 'Neutral',
          primary_driver: 'Enhanced analysis unavailable - empty response',
          key_data_points: [],
          sentiment_score: 0.5,
          confidence: 0.0,
          time_horizon: 'medium',
          risk_factors: ['Enhanced analysis response was empty'],
          catalysts: [],
          reasoning: 'Claude API returned empty response',
          web_search_enhanced: useWebSearch
        };
      } else {
        try {
          // Clean the response - remove markdown code blocks
          let cleanedText = analysisText.replace(/```json\s*/g, '').replace(/```\s*$/g, '').trim();
          
          // If it starts with "I'll" or other text before JSON, extract JSON part
          if (cleanedText.includes('{') && cleanedText.includes('}')) {
            const startIndex = cleanedText.indexOf('{');
            const endIndex = cleanedText.lastIndexOf('}') + 1;
            cleanedText = cleanedText.substring(startIndex, endIndex);
          }
          
          // Try to parse as JSON
          analysis = JSON.parse(cleanedText);
        } catch (parseError) {
          logger.warn(`Enhanced JSON parsing failed for ${symbol}: ${parseError.message}`);
          logger.warn(`Enhanced raw text: ${analysisText.substring(0, 200)}...`);
          // If not valid JSON, create structured response
          analysis = {
            fundamental_bias: this.extractBias(analysisText),
            primary_driver: this.extractPrimaryDriver(analysisText),
            key_data_points: [],
            sentiment_score: 0.5,
            confidence: 0.8,
            time_horizon: 'medium',
            risk_factors: ['Enhanced analysis parsing incomplete'],
            catalysts: [],
            reasoning: analysisText.substring(0, 1000) + '...',
            web_search_enhanced: useWebSearch
          };
        }
      }

      // Add enhanced metadata
      analysis.symbol = symbol;
      analysis.timestamp = new Date().toISOString();
      analysis.model = 'claude-sonnet-4-20250514';
      analysis.analysis_type = 'enhanced_with_web_search';
      analysis.web_search_used = useWebSearch;
      analysis.data_sources = {
        market_data: !!marketData,
        news_data: !!newsData,
        economic_data: !!economicData,
        web_search: useWebSearch
      };

      // Save enhanced analysis to database
      await claudeAnalysis.create({
        symbol: symbol,
        analysis: analysis,
        confidence: analysis.confidence,
        bias: analysis.fundamental_bias,
        timestamp: new Date(),
        analysis_type: 'enhanced'
      });

      logger.info(`✅ Enhanced Claude analysis completed for ${symbol}`);
      return analysis;

    } catch (error) {
      logger.error(`❌ Failed to generate enhanced Claude analysis for ${symbol}:`, error.message);
      throw error;
    }
  }

  buildEnhancedAnalysisPrompt(symbol, contractInfo, marketData, newsData, economicData) {
    const currentPrice = marketData?.close || marketData?.price || 'N/A';
    
    let prompt = `
You are a professional futures trading analyst with access to web search. Conduct a comprehensive analysis of ${contractInfo.name} (${symbol}).

CRITICAL: First search the web for the latest information on:
1. Current ${symbol} prices and recent price movements
2. Breaking news affecting ${contractInfo.name} markets today
3. Latest supply/demand reports and inventory data
4. Recent economic data impacting ${contractInfo.name}
5. Any major market-moving events in the last 24-48 hours

TIMEFRAME: Medium-term (1-4 weeks)

MY CURRENT DATA (may be outdated):
`;

    // Add current market data context
    if (marketData) {
      prompt += `
CURRENT MARKET DATA:
- Price: $${currentPrice}
- Change: ${marketData.changePercent ? marketData.changePercent.toFixed(2) + '%' : 'N/A'}
- Volume: ${marketData.volume || 'N/A'}
`;
    }

    // Add news context
    if (newsData && newsData.length > 0) {
      prompt += `
RECENT NEWS (may be outdated):
${newsData.slice(0, 3).map(article => 
  `- ${article.title} (${article.source})`
).join('\n')}
`;
    }

    // Add contract-specific drivers
    prompt += `
KEY FUNDAMENTAL DRIVERS FOR ${contractInfo.name}:
${contractInfo.fundamentalDrivers.map(driver => `- ${driver}`).join('\n')}

INSTRUCTIONS:
1. SEARCH THE WEB first to get the most current market data and news
2. Compare web search results with my provided data to identify any significant changes
3. Analyze all information for fundamental drivers and market sentiment
4. Generate a directional bias with specific reasoning based on latest data
5. Identify key catalysts and risk factors from current market conditions

CRITICAL: Respond with ONLY valid JSON. No text before or after. No markdown formatting.

{
  "fundamental_bias": "Strongly Bullish" | "Bullish" | "Neutral" | "Bearish" | "Strongly Bearish",
  "primary_driver": "1-2 sentence summary of the main catalyst from latest data",
  "key_data_points": ["specific numbers/facts from web search", "inventory levels", "price moves"],
  "sentiment_score": 0.5,
  "confidence": 0.8,
  "time_horizon": "short" | "medium" | "long",
  "risk_factors": ["downside risks from current market conditions"],
  "catalysts": ["upcoming events or continuing trends"],
  "reasoning": "detailed analysis incorporating latest web search results"
}`;

    return prompt;
  }

  buildAnalysisPrompt(symbol, contractInfo, marketData, newsData, economicData) {
    const currentPrice = marketData?.close || 'N/A';
    
    let prompt = `You are a senior futures market analyst at a top-tier hedge fund. Your task is to analyze the provided market information and generate a structured trading bias.

ANALYSIS REQUEST FOR: ${contractInfo.name} (${symbol})
CURRENT PRICE: $${currentPrice}
TIMEFRAME: Medium-term (1-4 weeks)

INFORMATION TO ANALYZE:
`;

    // Add market data context
    if (marketData) {
      prompt += `
MARKET DATA:
- Current Price: $${marketData.close}
- Daily Change: ${((marketData.close - marketData.open) / marketData.open * 100).toFixed(2)}%
- High: $${marketData.high}
- Low: $${marketData.low}
- Volume: ${marketData.volume || 'N/A'}
`;
    }

    // Add news context (limited to reduce tokens)
    if (newsData && newsData.length > 0) {
      prompt += `
NEWS (top 3):
${newsData.slice(0, 3).map(article => 
  `- ${article.title}`
).join('\n')}
`;
    }

    // Add economic context
    if (economicData) {
      prompt += `
ECONOMIC CONTEXT:
${JSON.stringify(economicData, null, 2)}
`;
    }

    // Add contract-specific drivers
    prompt += `
KEY FUNDAMENTAL DRIVERS FOR ${contractInfo.name}:
${contractInfo.fundamentalDrivers.map(driver => `- ${driver}`).join('\n')}

INSTRUCTIONS:
1. Analyze all provided information for fundamental drivers
2. Extract key numerical data (inventory changes, economic figures, etc.)
3. Assess overall market sentiment and positioning
4. Generate a clear directional bias with confidence level

CRITICAL: You must respond with ONLY valid JSON. No explanatory text before or after.

{
  "fundamental_bias": "Strongly Bullish" | "Bullish" | "Neutral" | "Bearish" | "Strongly Bearish",
  "primary_driver": "1-2 sentence summary of the main catalyst",
  "key_data_points": [
    {"metric": "Example Metric", "value": 0.0, "unit": "example unit"}
  ],
  "sentiment_score": 0.75,
  "confidence": 0.85,
  "time_horizon": "short" | "medium" | "long",
  "risk_factors": ["List of potential risks to this view"],
  "catalysts": ["Upcoming events that could affect this bias"],
  "reasoning": "Detailed explanation of your analysis"
}`;

    return prompt;
  }

  extractBias(text) {
    const biases = ['Strongly Bullish', 'Bullish', 'Neutral', 'Bearish', 'Strongly Bearish'];
    for (const bias of biases) {
      if (text.toLowerCase().includes(bias.toLowerCase())) {
        return bias;
      }
    }
    return 'Neutral';
  }

  extractPrimaryDriver(text) {
    const lines = text.split('\n');
    for (const line of lines) {
      if (line.toLowerCase().includes('driver') || line.toLowerCase().includes('catalyst')) {
        return line.trim().substring(0, 100);
      }
    }
    return 'Market dynamics analysis';
  }

  async getLatestAnalysis(symbol) {
    try {
      return await claudeAnalysis.getLatestAnalysis(symbol);
    } catch (error) {
      logger.error(`Error getting latest analysis for ${symbol}:`, error.message);
      throw error;
    }
  }

  async getCachedAnalysisIfValid(symbol, maxAgeMinutes = 15) {
    try {
      const latestAnalysis = await claudeAnalysis.getLatestAnalysis(symbol);
      
      if (!latestAnalysis) {
        return null;
      }

      // Check if analysis is still valid (within maxAgeMinutes)
      const analysisAge = Date.now() - new Date(latestAnalysis.timestamp).getTime();
      const maxAge = maxAgeMinutes * 60 * 1000; // Convert to milliseconds

      if (analysisAge <= maxAge) {
        logger.info(`✅ Using cached analysis for ${symbol} (${Math.floor(analysisAge / 60000)} minutes old)`);
        return latestAnalysis.analysis;
      } else {
        logger.info(`⚠️ Analysis for ${symbol} is stale (${Math.floor(analysisAge / 60000)} minutes old, max ${maxAgeMinutes})`);
        return null;
      }
    } catch (error) {
      logger.error(`Error checking cached analysis for ${symbol}:`, error.message);
      return null;
    }
  }

  async getAnalysisHistory(symbol, limit = 10) {
    try {
      return await claudeAnalysis.getAnalysisHistory(symbol, limit);
    } catch (error) {
      logger.error(`Error getting analysis history for ${symbol}:`, error.message);
      throw error;
    }
  }

  async resolveConflict(symbol, fundamentalBias, technicalSignal, marketData) {
    if (!this.isAvailable) {
      return {
        recommendation: 'Wait',
        reasoning: 'Claude API not available for conflict resolution',
        risk_level: 'High',
        suggested_action: 'Manual analysis required'
      };
    }

    try {
      const contractInfo = config.CONTRACTS[symbol] || { name: symbol };
      const currentPrice = marketData?.close || 'N/A';

      const prompt = `You are tasked with resolving a conflict between fundamental and technical analysis signals.

SITUATION:
Contract: ${contractInfo.name}
Fundamental Bias: ${fundamentalBias}
Technical Signal: ${technicalSignal}
Current Price: $${currentPrice}

FUNDAMENTAL REASONING:
Based on fundamental analysis showing ${fundamentalBias} bias.

TECHNICAL REASONING:
Technical indicators showing ${technicalSignal} signal.

INSTRUCTIONS:
Provide guidance on how to handle this conflicting situation.

OUTPUT FORMAT (JSON):
{
  "recommendation": "Wait" | "Follow Fundamentals" | "Follow Technicals" | "Reduce Position Size",
  "reasoning": "Clear explanation for your recommendation",
  "risk_level": "Low" | "Medium" | "High",
  "suggested_action": "Specific trading advice",
  "monitoring_points": ["Key levels or events to watch"]
}`;

      const response = await this.client.messages.create({
        model: 'claude-sonnet-4-20250514',
        max_tokens: 1000,
        temperature: 0.1,
        messages: [{ role: 'user', content: prompt }]
      });

      const conflictResolution = JSON.parse(response.content[0].text);
      
      logger.info(`✅ Generated conflict resolution for ${symbol}`);
      return conflictResolution;

    } catch (error) {
      logger.error(`❌ Failed to resolve conflict for ${symbol}:`, error.message);
      
      // Return fallback resolution
      return {
        recommendation: 'Wait',
        reasoning: 'Analysis conflict detected, recommend waiting for clearer signals',
        risk_level: 'Medium',
        suggested_action: 'Monitor market conditions and wait for alignment',
        monitoring_points: ['Price action', 'Volume patterns', 'News developments']
      };
    }
  }

  isHealthy() {
    return this.isAvailable;
  }
}

export default new ClaudeAnalyzer();