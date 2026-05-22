const Redis = require('ioredis');

const redisHost = process.env.REDIS_HOST || 'localhost';
const redisPort = parseInt(process.env.REDIS_PORT || '6379', 10);

// Shared Redis client singleton for caching and stock management
const redis = new Redis({
  host: redisHost,
  port: redisPort,
  retryStrategy(times) {
    const delay = Math.min(times * 100, 3000);
    return delay;
  }
});

redis.on('connect', () => console.log('🟢 [Redis] Cache client connected.'));
redis.on('error', (err) => console.error('🔴 [Redis] Cache client error:', err.message));

/**
 * Get cached data by key. Returns parsed JSON or null.
 */
async function getCache(key) {
  try {
    const data = await redis.get(key);
    return data ? JSON.parse(data) : null;
  } catch (err) {
    console.error('[Redis Cache] GET error:', err.message);
    return null;
  }
}

/**
 * Set cache with TTL in seconds.
 */
async function setCache(key, data, ttlSeconds = 60) {
  try {
    await redis.set(key, JSON.stringify(data), 'EX', ttlSeconds);
  } catch (err) {
    console.error('[Redis Cache] SET error:', err.message);
  }
}

/**
 * Delete a cache key (invalidation).
 */
async function deleteCache(key) {
  try {
    await redis.del(key);
  } catch (err) {
    console.error('[Redis Cache] DEL error:', err.message);
  }
}

/**
 * Delete all cache keys matching a pattern.
 */
async function deleteCachePattern(pattern) {
  try {
    const keys = await redis.keys(pattern);
    if (keys.length > 0) {
      await redis.del(...keys);
    }
  } catch (err) {
    console.error('[Redis Cache] DEL pattern error:', err.message);
  }
}

module.exports = {
  redis,
  getCache,
  setCache,
  deleteCache,
  deleteCachePattern
};
