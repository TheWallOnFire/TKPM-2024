const jwt = require('jsonwebtoken');
const { redis } = require('../config/redis');

const JWT_SECRET = process.env.JWT_SECRET || 'super_secret_jwt_key_ticketbox_2024';

/**
 * Middleware: Verify JWT token from Authorization header.
 * Attaches decoded user payload to req.user.
 */
async function authenticateToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1]; // Bearer <token>

  if (!token) {
    return res.status(401).json({ error: 'Không có token xác thực. Vui lòng đăng nhập.' });
  }

  try {
    // Check if token is blacklisted
    const isBlacklisted = await redis.exists(`blacklist:token:${token}`);
    if (isBlacklisted) {
      return res.status(401).json({ error: 'Token đã bị thu hồi. Vui lòng đăng nhập lại.' });
    }

    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = decoded; // { id, email, role, fullName }
    next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return res.status(401).json({ error: 'Token đã hết hạn. Vui lòng đăng nhập lại.' });
    }
    return res.status(403).json({ error: 'Token không hợp lệ.' });
  }
}

/**
 * Middleware factory: Authorize by roles.
 * Usage: authorize('ADMIN', 'CHECKER')
 */
function authorize(...roles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Chưa xác thực.' });
    }
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        error: `Bạn không có quyền truy cập. Yêu cầu role: ${roles.join(' hoặc ')}.`
      });
    }
    next();
  };
}

module.exports = { authenticateToken, authorize };
