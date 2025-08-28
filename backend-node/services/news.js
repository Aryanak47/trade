import RSSParser from 'rss-parser';
import axios from 'axios';
import * as cheerio from 'cheerio';
import config from '../config/index.js';
import logger from '../utils/logger.js';
import { newsArticle } from '../database/models.js';

class NewsService {
  constructor() {
    this.rssParser = new RSSParser({
      timeout: 10000,
      headers: {
        'User-Agent': 'Claude AI Trading System News Fetcher 1.0'
      }
    });
    this.isAvailable = true;
    this.lastFetch = new Map();
  }

  async fetchRSSFeed(feedUrl, category = 'general') {
    try {
      logger.debug(`Fetching RSS feed: ${feedUrl}`);
      
      const feed = await this.rssParser.parseURL(feedUrl);
      const articles = [];

      for (const item of feed.items.slice(0, 10)) { // Limit to 10 articles per feed
        try {
          const article = {
            title: this.cleanText(item.title || ''),
            content: this.cleanText(item.contentSnippet || item.content || item.summary || ''),
            url: item.link || '',
            source: this.extractDomain(feedUrl),
            publishedAt: item.pubDate ? new Date(item.pubDate) : new Date(),
            category: category,
            guid: item.guid || item.link || ''
          };

          // Skip if essential data is missing
          if (!article.title || !article.url) {
            continue;
          }

          // Add relevance and sentiment analysis
          article.relevanceScore = this.calculateRelevanceScore(article.title, article.content);
          article.sentimentScore = this.calculateSentimentScore(article.title, article.content);
          article.symbols = this.extractSymbols(article.title, article.content);
          article.importanceScore = this.calculateImportanceScore(article);

          articles.push(article);

        } catch (itemError) {
          logger.debug(`Error processing RSS item: ${itemError.message}`);
        }
      }

      logger.info(`✅ Fetched ${articles.length} articles from ${this.extractDomain(feedUrl)}`);
      return articles;

    } catch (error) {
      logger.error(`❌ Failed to fetch RSS feed ${feedUrl}: ${error.message}`);
      return [];
    }
  }

  async fetchAllNews() {
    const allArticles = [];
    const feedPromises = [];

    // Financial news feeds
    for (const feedUrl of config.RSS_FEEDS.financialNews) {
      feedPromises.push(
        this.fetchRSSFeed(feedUrl, 'financial').catch(error => {
          logger.error(`RSS feed error: ${error.message}`);
          return [];
        })
      );
    }

    // Commodities feeds
    for (const feedUrl of config.RSS_FEEDS.commodities) {
      feedPromises.push(
        this.fetchRSSFeed(feedUrl, 'commodities').catch(error => {
          logger.error(`RSS feed error: ${error.message}`);
          return [];
        })
      );
    }

    // Economic indicators feeds
    for (const feedUrl of config.RSS_FEEDS.economicIndicators) {
      feedPromises.push(
        this.fetchRSSFeed(feedUrl, 'economic').catch(error => {
          logger.error(`RSS feed error: ${error.message}`);
          return [];
        })
      );
    }

    try {
      const results = await Promise.allSettled(feedPromises);
      
      for (const result of results) {
        if (result.status === 'fulfilled' && Array.isArray(result.value)) {
          allArticles.push(...result.value);
        }
      }

      // Sort by importance score (includes relevance, recency, source credibility, breaking news, etc.)
      allArticles.sort((a, b) => {
        return (b.importanceScore || 0) - (a.importanceScore || 0);
      });

      // Save to database
      await this.saveArticles(allArticles.slice(0, 50)); // Save top 50 articles

      logger.info(`📰 Fetched total of ${allArticles.length} news articles`);
      
      return {
        articles: allArticles,
        summary: {
          totalArticles: allArticles.length,
          sources: [...new Set(allArticles.map(a => a.source))].length,
          avgRelevance: this.calculateAverage(allArticles.map(a => a.relevanceScore || 0)),
          avgSentiment: this.calculateAverage(allArticles.map(a => a.sentimentScore || 0)),
          lastUpdated: new Date().toISOString()
        }
      };

    } catch (error) {
      logger.error('Error fetching all news:', error.message);
      return {
        articles: [],
        summary: { totalArticles: 0, error: error.message }
      };
    }
  }

  async getMarketNews(symbol, days = 1) {
    try {
      // Get recent news from database first
      const recentNews = await newsArticle.getNewsForSymbol(symbol, 20);
      
      if (recentNews.length > 10) {
        logger.debug(`📰 Using cached news for ${symbol}`);
        return {
          articles: recentNews,
          summary: {
            totalArticles: recentNews.length,
            symbol: symbol,
            cached: true
          }
        };
      }

      // Fetch fresh news if not enough cached
      const freshNews = await this.fetchAllNews();
      
      // Filter for symbol-specific news
      const symbolNews = freshNews.articles.filter(article => 
        article.symbols.includes(symbol) || 
        this.isRelevantToSymbol(article, symbol)
      );

      return {
        articles: symbolNews.slice(0, 20),
        summary: {
          totalArticles: symbolNews.length,
          symbol: symbol,
          cached: false,
          ...freshNews.summary
        }
      };

    } catch (error) {
      logger.error(`Error getting market news for ${symbol}:`, error.message);
      return {
        articles: [],
        summary: { totalArticles: 0, error: error.message }
      };
    }
  }

  async saveArticles(articles) {
    if (!articles || articles.length === 0) return;

    const savePromises = articles.map(async (article) => {
      try {
        await newsArticle.create({
          title: article.title,
          content: article.content,
          url: article.url,
          source: article.source,
          published_at: article.publishedAt,
          sentiment_score: article.sentimentScore,
          relevance_score: article.relevanceScore,
          importance_score: article.importanceScore,
          symbols: article.symbols
        });
      } catch (error) {
        // Ignore duplicate key errors
        if (!error.message.includes('duplicate key') && !error.message.includes('UNIQUE constraint')) {
          logger.debug(`Error saving article: ${error.message}`);
        }
      }
    });

    await Promise.allSettled(savePromises);
    logger.debug(`Saved ${articles.length} articles to database`);
  }

  calculateRelevanceScore(title, content) {
    const text = `${title} ${content}`.toLowerCase();
    let score = 0;

    // Financial keywords
    const financialKeywords = [
      'market', 'trading', 'price', 'stock', 'futures', 'commodity',
      'oil', 'gold', 'crude', 'federal reserve', 'fed', 'interest rate',
      'inflation', 'gdp', 'employment', 'earnings', 'economy', 'economic'
    ];

    // Contract-specific keywords
    const contractKeywords = [];
    Object.values(config.CONTRACTS).forEach(contract => {
      contractKeywords.push(...contract.newsKeywords);
    });

    // Score based on keyword frequency
    financialKeywords.forEach(keyword => {
      const count = (text.match(new RegExp(keyword, 'g')) || []).length;
      score += count * 0.1;
    });

    contractKeywords.forEach(keyword => {
      const count = (text.match(new RegExp(keyword, 'g')) || []).length;
      score += count * 0.2;
    });

    // Normalize score (0-1)
    return Math.min(score, 1.0);
  }

  calculateSentimentScore(title, content) {
    const text = `${title} ${content}`.toLowerCase();
    
    const positiveWords = [
      'rise', 'gain', 'increase', 'up', 'surge', 'rally', 'bull', 'bullish',
      'positive', 'growth', 'strong', 'boost', 'optimistic', 'improvement'
    ];

    const negativeWords = [
      'fall', 'drop', 'decline', 'down', 'crash', 'bear', 'bearish',
      'negative', 'weak', 'concern', 'risk', 'uncertainty', 'pessimistic'
    ];

    let positiveCount = 0;
    let negativeCount = 0;

    positiveWords.forEach(word => {
      positiveCount += (text.match(new RegExp(word, 'g')) || []).length;
    });

    negativeWords.forEach(word => {
      negativeCount += (text.match(new RegExp(word, 'g')) || []).length;
    });

    // Return sentiment score (-1 to 1, with 0 being neutral)
    const totalWords = positiveCount + negativeCount;
    if (totalWords === 0) return 0;

    return (positiveCount - negativeCount) / totalWords;
  }

  extractSymbols(title, content) {
    const text = `${title} ${content}`.toLowerCase();
    const symbols = [];

    Object.entries(config.CONTRACTS).forEach(([symbol, contract]) => {
      const keywords = [contract.name.toLowerCase(), ...contract.newsKeywords];
      
      for (const keyword of keywords) {
        if (text.includes(keyword)) {
          if (!symbols.includes(symbol)) {
            symbols.push(symbol);
          }
          break;
        }
      }
    });

    return symbols;
  }

  isRelevantToSymbol(article, symbol) {
    const contract = config.CONTRACTS[symbol];
    if (!contract) return false;

    const text = `${article.title} ${article.content}`.toLowerCase();
    
    // Check if article mentions symbol-specific keywords
    return contract.newsKeywords.some(keyword => 
      text.includes(keyword.toLowerCase())
    );
  }

  getRecencyScore(publishedAt) {
    const now = new Date();
    const articleDate = new Date(publishedAt);
    const hoursOld = (now - articleDate) / (1000 * 60 * 60);
    
    // Score decreases with age (24 hours = 0.5, 48 hours = 0.25, etc.)
    return Math.max(0, 1 / (1 + hoursOld / 24));
  }

  calculateAverage(numbers) {
    if (numbers.length === 0) return 0;
    return numbers.reduce((sum, num) => sum + num, 0) / numbers.length;
  }

  extractDomain(url) {
    try {
      return new URL(url).hostname.replace('www.', '');
    } catch {
      return 'unknown';
    }
  }

  cleanText(text) {
    if (!text) return '';
    
    return text
      .replace(/<[^>]*>/g, '') // Remove HTML tags
      .replace(/\s+/g, ' ') // Normalize whitespace
      .trim()
      .substring(0, 1000); // Limit length
  }

  async getRecentNews(limit = 50, hoursBack = 24) {
    try {
      return await newsArticle.getRecentNews(limit, hoursBack);
    } catch (error) {
      logger.error('Error getting recent news:', error.message);
      return [];
    }
  }

  calculateImportanceScore(article) {
    let score = 0;
    const title = (article.title || '').toLowerCase();
    const content = (article.content || '').toLowerCase();
    const source = (article.source || '').toLowerCase();
    
    // 1. Source credibility (0-0.3)
    const premiumSources = ['bloomberg.com', 'reuters.com', 'wsj.com', 'ft.com', 'cnbc.com'];
    const goodSources = ['marketwatch.com', 'investing.com', 'seekingalpha.com'];
    
    if (premiumSources.some(s => source.includes(s))) {
      score += 0.3;
    } else if (goodSources.some(s => source.includes(s))) {
      score += 0.2;
    } else {
      score += 0.1;
    }
    
    // 2. Breaking news indicators (0-0.25)
    const breakingKeywords = ['breaking', 'urgent', 'alert', 'live', 'just in'];
    if (breakingKeywords.some(keyword => title.includes(keyword))) {
      score += 0.25;
    }
    
    // 3. Market-moving events (0-0.2)
    const highImpactKeywords = [
      'fed meeting', 'federal reserve', 'interest rate', 'fomc',
      'earnings', 'opec', 'gdp', 'inflation', 'employment',
      'treasury', 'bank', 'recession', 'rally', 'crash'
    ];
    const impactMatches = highImpactKeywords.filter(keyword => 
      title.includes(keyword) || content.includes(keyword)
    ).length;
    score += Math.min(impactMatches * 0.05, 0.2);
    
    // 4. Recency boost (0-0.15)
    const hoursOld = (new Date() - new Date(article.publishedAt)) / (1000 * 60 * 60);
    if (hoursOld <= 1) score += 0.15;
    else if (hoursOld <= 6) score += 0.1;
    else if (hoursOld <= 24) score += 0.05;
    
    // 5. Content quality indicators (0-0.1)
    if (title.length > 20 && title.length < 100) score += 0.05;
    if (content.length > 100) score += 0.05;
    
    // Normalize to 0-1 range
    return Math.min(score, 1.0);
  }

  isHealthy() {
    return this.isAvailable;
  }
}

export default new NewsService();