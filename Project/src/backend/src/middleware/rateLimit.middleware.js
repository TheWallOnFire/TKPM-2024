const { redis } = require('../config/redis');

/**
 * Middleware để giới hạn tần suất mua vé (Order Creation).
 * Theo yêu cầu payment.md:
 * - IP Level (Strict): 50 reqs/s -> Ban IP ngay lập tức (khoá 24h).
 * - User Level (Throttle): 5 reqs/10s -> 429 Too Many Requests.
 */
exports.strictOrderRateLimiter = async (req, res, next) => {
  try {
    const ip = req.headers['x-forwarded-for'] || req.socket.remoteAddress || 'unknown';
    const userId = req.user ? req.user.id : null;

    // 1. Check IP Ban
    const ipBanKey = `ban:ip:${ip}`;
    const isBanned = await redis.get(ipBanKey);
    if (isBanned) {
      return res.status(403).json({ error: 'IP của bạn đã bị khóa do gửi quá nhiều request.' });
    }

    // 2. IP Rate Limit (50 req/s)
    const currentSecond = Math.floor(Date.now() / 1000);
    const ipLimitKey = `ratelimit:ip:${ip}:${currentSecond}`;
    
    // Sử dụng multi để thực hiện incr và expire atomically
    const ipResults = await redis.multi()
      .incr(ipLimitKey)
      .expire(ipLimitKey, 5) // Giữ key 5 giây
      .exec();

    // Kết quả của ioredis multi().exec() có dạng: [[null, count], [null, 1]]
    const ipCount = ipResults[0][1];

    if (ipCount > 50) {
      // Ban IP trong vòng 24 giờ
      await redis.setex(ipBanKey, 86400, 'banned');
      return res.status(403).json({ error: 'IP của bạn đã bị khóa do gửi quá nhiều request.' });
    }

    // 3. User Rate Limit (5 req / 10s)
    if (userId) {
      const currentTenSeconds = Math.floor(Date.now() / 10000);
      const userLimitKey = `ratelimit:user:${userId}:${currentTenSeconds}`;

      const userResults = await redis.multi()
        .incr(userLimitKey)
        .expire(userLimitKey, 20) // Giữ key 20 giây
        .exec();

      const userCount = userResults[0][1];

      if (userCount > 5) {
        return res.status(429).json({ error: 'Bạn đang thao tác quá nhanh, vui lòng chờ vài giây.' });
      }
    }

    next();
  } catch (err) {
    console.error('[RateLimit Middleware] Error:', err);
    // Nếu Redis lỗi, vẫn cho phép request đi qua để không làm gián đoạn hệ thống
    next();
  }
};
