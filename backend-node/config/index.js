import dotenv from 'dotenv';

// Load environment variables
dotenv.config();

const config = {
  // Server Settings
  HOST: process.env.HOST || '0.0.0.0',
  PORT: parseInt(process.env.PORT) || 8001,
  NODE_ENV: process.env.NODE_ENV || 'development',
  LOG_LEVEL: process.env.LOG_LEVEL || 'info',

  // API Keys
  ANTHROPIC_API_KEY: process.env.ANTHROPIC_API_KEY || '',
  NEWS_API_KEY: process.env.NEWS_API_KEY || '',
  MARKETAUX_API_KEY: process.env.MARKETAUX_API_KEY || '',
  REDDIT_CLIENT_ID: process.env.REDDIT_CLIENT_ID || '',
  REDDIT_CLIENT_SECRET: process.env.REDDIT_CLIENT_SECRET || '',

  // Database
  DATABASE_URL: process.env.DATABASE_URL || 'postgresql://trading_user:trading_password@localhost:5432/trading_db',

  // JWT
  JWT_SECRET: process.env.JWT_SECRET || 'your-secret-key',

  // Update Intervals (in milliseconds)
  PRICE_UPDATE_INTERVAL: 30000, // 30 seconds
  NEWS_UPDATE_INTERVAL: 300000, // 5 minutes
  CLAUDE_ANALYSIS_INTERVAL: 600000, // 10 minutes
  ECONOMIC_CALENDAR_INTERVAL: 3600000, // 1 hour

  // Futures Contracts Configuration
  CONTRACTS: {
    'CL=F': {
      name: 'Crude Oil (WTI)',
      exchange: 'NYMEX',
      tickSize: 0.01,
      tickValue: 10.00,
      contractSize: '1,000 barrels',
      tradingHours: '23:00-22:00 CT',
      fundamentalDrivers: [
        'EIA inventory reports',
        'OPEC production decisions',
        'Geopolitical events',
        'Refinery utilization',
        'Global demand outlook'
      ],
      newsKeywords: [
        'crude oil', 'WTI', 'petroleum', 'EIA', 'OPEC',
        'oil inventory', 'refinery', 'drilling', 'shale'
      ],
      redditSubreddits: ['energy', 'oil', 'commodities', 'investing'],
      economicEvents: ['EIA Inventory', 'Baker Hughes Rig Count']
    },
    'GC=F': {
      name: 'Gold',
      exchange: 'COMEX',
      tickSize: 0.10,
      tickValue: 10.00,
      contractSize: '100 troy ounces',
      tradingHours: '23:00-22:00 CT',
      fundamentalDrivers: [
        'Federal Reserve policy',
        'Real interest rates',
        'USD strength/weakness',
        'Inflation expectations',
        'Central bank buying'
      ],
      newsKeywords: [
        'gold', 'fed', 'interest rates', 'inflation', 'dollar',
        'central bank', 'monetary policy', 'powell', 'treasury'
      ],
      redditSubreddits: ['gold', 'investing', 'economics', 'wallstreetbets'],
      economicEvents: ['Fed Rate Decision', 'CPI', 'NFP', 'FOMC Minutes']
    },
    'ES=F': {
      name: 'S&P 500 E-mini',
      exchange: 'CME',
      tickSize: 0.25,
      tickValue: 12.50,
      contractSize: '$50 × S&P 500 Index',
      tradingHours: '23:00-22:00 CT',
      fundamentalDrivers: [
        'Corporate earnings',
        'Economic growth (GDP)',
        'Federal Reserve policy',
        'Market sentiment',
        'Geopolitical events'
      ],
      newsKeywords: [
        'S&P 500', 'stocks', 'earnings', 'GDP', 'fed',
        'market', 'equity', 'dow', 'nasdaq', 'recession'
      ],
      redditSubreddits: ['investing', 'stocks', 'SecurityAnalysis', 'wallstreetbets'],
      economicEvents: ['Earnings Season', 'Fed Meetings', 'GDP', 'Employment Data']
    }
  },

  // Technical Analysis Settings
  TECHNICAL_CONFIG: {
    indicators: {
      rsiPeriod: 14,
      macdFast: 12,
      macdSlow: 26,
      macdSignal: 9,
      emaPeriods: [20, 50, 200],
      bbPeriod: 20,
      bbStd: 2,
      atrPeriod: 14
    },
    timeframes: ['1m', '5m', '15m', '1h', '4h', '1d'],
    lookbackPeriods: {
      '1m': 100,
      '5m': 200,
      '15m': 300,
      '1h': 500,
      '4h': 1000,
      '1d': 2000
    }
  },

  // Risk Management Settings
  RISK_MANAGEMENT: {
    maxPortfolioRisk: 0.02, // 2% of account per trade
    maxCorrelation: 0.7, // Maximum correlation between positions
    stopLossAtrMultiplier: 2.0, // Stop loss = 2 * ATR
    takeProfitRiskReward: 2.0, // Take profit = 2:1 risk/reward
    maxPositions: 5, // Maximum simultaneous positions
    minConfidence: 0.7 // Minimum confidence for trade execution
  },

  // Cache Settings
  CACHE: {
    ttl: {
      PRICE_QUOTES: 30, // seconds
      MARKET_DATA: 120,
      TECHNICAL_SIGNALS: 300,
      CLAUDE_ANALYSIS: 900,
      NEWS_ARTICLES: 14400,
      SENTIMENT_DATA: 3600,
      ECONOMIC_EVENTS: 86400
    },
    maxKeys: 10000
  },

  // RSS Feeds
  RSS_FEEDS: {
    financialNews: [
      'https://feeds.bloomberg.com/markets/news.rss',
      'https://www.cnbc.com/id/100003114/device/rss/rss.html',
      'https://seekingalpha.com/feed.xml',
      'https://feeds.feedburner.com/TheMotleyFool',
      'https://www.investing.com/rss/news.rss'
    ],
    commodities: [
      'https://oilprice.com/rss/main',
      'https://www.mining.com/feed/',
      'https://agfax.com/feed/',
      'https://www.eia.gov/rss/press_releases.xml'
    ],
    economicIndicators: [
      'https://www.federalreserve.gov/feeds/press_all.xml',
      'https://www.bls.gov/feed/news_release/empsit.rss',
      'https://fred.stlouisfed.org/feed/rss'
    ]
  }
};

export default config;