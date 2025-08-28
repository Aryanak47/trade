import cron from 'node-cron';
import config from '../config/index.js';
import logger from '../utils/logger.js';

let scheduledTasks = [];
let isRunning = false;

export async function startBackgroundTasks(cacheManager, wsManager) {
  if (isRunning) {
    logger.warn('Background tasks already running');
    return;
  }

  logger.info('⚙️ Starting background tasks...');
  isRunning = true;

  try {
    // Import services dynamically to avoid circular dependencies
    const { default: marketDataService } = await import('./marketData.js');

    // Price updates every 1 hour during market hours
    const priceUpdateTask = cron.schedule('0 * * * *', async () => {
      try {
        if (isMarketHours()) {
          logger.info('📈 Running hourly price update task...');
          const quotes = await marketDataService.updateAllPrices();
          
          // Broadcast price updates via WebSocket
          for (const [symbol, quote] of Object.entries(quotes)) {
            if (quote && wsManager) {
              wsManager.broadcastPriceUpdate(symbol, quote);
            }
          }
        }
      } catch (error) {
        logger.error('Price update task error:', error.message);
      }
    }, {
      scheduled: false
    });

    // Market summary every 1 hour
    const marketSummaryTask = cron.schedule('0 * * * *', async () => {
      try {
        logger.info('📊 Running hourly market summary task...');
        const summary = await marketDataService.getMarketSummary();
        
        if (wsManager) {
          wsManager.broadcastMarketSummary(summary);
        }
        
        // Cache the summary
        if (cacheManager) {
          await cacheManager.set('MARKET_SUMMARY', summary, null, 'scheduler');
        }
      } catch (error) {
        logger.error('Market summary task error:', error.message);
      }
    }, {
      scheduled: false
    });

    // News updates every 1 hour
    const newsUpdateTask = cron.schedule('0 * * * *', async () => {
      try {
        logger.info('📰 Running hourly news update task...');
        
        const { default: newsService } = await import('./news.js');
        const newsData = await newsService.fetchAllNews();
        
        if (newsData && newsData.articles.length > 0) {
          // Cache the news data
          if (cacheManager) {
            await cacheManager.set('LATEST_NEWS', newsData, null, 'scheduler');
          }
          
          // Broadcast latest news via WebSocket
          if (wsManager) {
            wsManager.broadcastNewsUpdate({
              articles: newsData.articles.slice(0, 10), // Send top 10
              summary: newsData.summary
            });
          }
        }
      } catch (error) {
        logger.error('News update task error:', error.message);
      }
    }, {
      scheduled: false
    });

    // Claude analysis updates every 1 hour
    const analysisUpdateTask = cron.schedule('0 * * * *', async () => {
      try {
        if (isMarketHours()) {
          logger.info('🤖 Running hourly Claude analysis update task...');
          
          const symbols = Object.keys(config.CONTRACTS);
          
          for (const symbol of symbols) {
            try {
              if (cacheManager) {
                const analysis = await cacheManager.getClaudeAnalysisWithCache(symbol);
                
                if (analysis && !analysis.error && wsManager) {
                  wsManager.broadcastAnalysisUpdate(symbol, analysis);
                }
              }
            } catch (error) {
              logger.error(`Analysis update error for ${symbol}:`, error.message);
            }
          }
        }
      } catch (error) {
        logger.error('Analysis update task error:', error.message);
      }
    }, {
      scheduled: false
    });

    // Cache cleanup every hour
    const cacheCleanupTask = cron.schedule('0 * * * *', async () => {
      try {
        logger.debug('🧹 Running cache cleanup task...');
        
        if (cacheManager) {
          const info = cacheManager.getCacheInfo();
          logger.info(`Cache status: ${info.memoryEntries} entries, ${info.hitRatePercent}% hit rate`);
          
          // Clean up if memory usage is high
          if (info.memoryEntries > config.CACHE.maxKeys * 0.8) {
            await cacheManager.invalidate(null, null, 'expired_');
            logger.info('Cache cleanup completed due to high memory usage');
          }
        }
      } catch (error) {
        logger.error('Cache cleanup task error:', error.message);
      }
    }, {
      scheduled: false
    });

    // Health check and logging every 2 hours
    const healthCheckTask = cron.schedule('0 */2 * * *', async () => {
      try {
        const health = {
          timestamp: new Date().toISOString(),
          uptime: process.uptime(),
          memory: process.memoryUsage(),
          connections: wsManager ? wsManager.getConnectionCount() : 0,
          cache: cacheManager ? cacheManager.getCacheInfo() : null
        };
        
        logger.info(`🏥 System Health: Uptime: ${Math.round(health.uptime)}s, Memory: ${Math.round(health.memory.rss / 1024 / 1024)}MB, Connections: ${health.connections}`);
        
        // Store health data in cache for API endpoint
        if (cacheManager) {
          await cacheManager.set('SYSTEM_HEALTH', health, null, 'scheduler');
        }
      } catch (error) {
        logger.error('Health check task error:', error.message);
      }
    }, {
      scheduled: false
    });

    // Store task references
    scheduledTasks = [
      priceUpdateTask,
      marketSummaryTask,
      newsUpdateTask,
      analysisUpdateTask,
      cacheCleanupTask,
      healthCheckTask
    ];

    // Start all tasks
    scheduledTasks.forEach(task => task.start());

    logger.info(`✅ Started ${scheduledTasks.length} background tasks`);

  } catch (error) {
    logger.error('❌ Failed to start background tasks:', error.message);
    throw error;
  }
}

export function stopBackgroundTasks() {
  logger.info('🛑 Stopping background tasks...');
  
  scheduledTasks.forEach(task => {
    try {
      task.stop();
    } catch (error) {
      logger.error('Error stopping task:', error.message);
    }
  });
  
  scheduledTasks = [];
  isRunning = false;
  
  logger.info('✅ Background tasks stopped');
}

function isMarketHours() {
  const now = new Date();
  
  // Convert to Eastern Time (market timezone)
  const easternTime = new Date(now.toLocaleString("en-US", {timeZone: "America/New_York"}));
  const hour = easternTime.getHours();
  const minute = easternTime.getMinutes();
  const day = easternTime.getDay();
  
  // Skip weekends (0 = Sunday, 6 = Saturday)
  if (day === 0 || day === 6) {
    return false;
  }
  
  // Market hours: 9:30 AM - 4:00 PM Eastern Time
  const marketOpen = hour > 9 || (hour === 9 && minute >= 30); // After 9:30 AM
  const marketClose = hour < 16; // Before 4:00 PM
  
  return marketOpen && marketClose;
}

export function getTaskStatus() {
  return {
    isRunning,
    taskCount: scheduledTasks.length,
    tasks: scheduledTasks.map((task, index) => ({
      index,
      running: task.running || false
    }))
  };
}