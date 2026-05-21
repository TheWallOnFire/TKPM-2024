const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const { User } = require('../../models');
const { redis } = require('../../config/redis');

const JWT_SECRET = process.env.JWT_SECRET || 'super_secret_jwt_key_ticketbox_2024';
const JWT_EXPIRES_IN = '7d';

/**
 * POST /api/auth/register
 * Public — Đăng ký tài khoản khán giả
 */
exports.register = async (req, res) => {
  const { email, password, fullName, phone } = req.body;

  if (!email || !password || !fullName) {
    return res.status(400).json({ error: 'Thiếu thông tin bắt buộc: email, password, fullName.' });
  }

  if (password.length < 6) {
    return res.status(400).json({ error: 'Mật khẩu phải có ít nhất 6 ký tự.' });
  }

  try {
    // Check for existing user
    const existing = await User.findOne({ where: { email: email.toLowerCase().trim() } });
    if (existing) {
      return res.status(409).json({ error: 'Email này đã được đăng ký.' });
    }

    const passwordHash = await bcrypt.hash(password, 10);

    const user = await User.create({
      email: email.toLowerCase().trim(),
      passwordHash,
      fullName: fullName.trim(),
      phone: phone || null,
      role: 'AUDIENCE'
    });

    // Generate token immediately after registration
    const token = jwt.sign(
      { id: user.id, email: user.email, role: user.role, fullName: user.fullName },
      JWT_SECRET,
      { expiresIn: JWT_EXPIRES_IN }
    );

    return res.status(201).json({
      message: 'Đăng ký thành công!',
      token,
      user: {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        phone: user.phone,
        role: user.role
      }
    });
  } catch (err) {
    console.error('[Auth] Register error:', err);
    return res.status(500).json({ error: 'Lỗi server khi đăng ký.' });
  }
};

/**
 * POST /api/auth/login
 * Public — Đăng nhập
 */
exports.login = async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ error: 'Thiếu email hoặc password.' });
  }

  try {
    const user = await User.findOne({ where: { email: email.toLowerCase().trim() } });
    if (!user) {
      return res.status(401).json({ error: 'Email hoặc mật khẩu không đúng.' });
    }

    const validPassword = await bcrypt.compare(password, user.passwordHash);
    if (!validPassword) {
      return res.status(401).json({ error: 'Email hoặc mật khẩu không đúng.' });
    }

    const token = jwt.sign(
      { id: user.id, email: user.email, role: user.role, fullName: user.fullName },
      JWT_SECRET,
      { expiresIn: JWT_EXPIRES_IN }
    );

    return res.json({
      message: 'Đăng nhập thành công!',
      token,
      user: {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        phone: user.phone,
        role: user.role
      }
    });
  } catch (err) {
    console.error('[Auth] Login error:', err);
    return res.status(500).json({ error: 'Lỗi server khi đăng nhập.' });
  }
};

/**
 * GET /api/auth/me
 * Protected — Lấy thông tin user hiện tại
 */
exports.getMe = async (req, res) => {
  try {
    const user = await User.findByPk(req.user.id, {
      attributes: ['id', 'email', 'fullName', 'phone', 'role', 'createdAt']
    });

    if (!user) {
      return res.status(404).json({ error: 'User không tồn tại.' });
    }

    return res.json({ user });
  } catch (err) {
    console.error('[Auth] GetMe error:', err);
    return res.status(500).json({ error: 'Lỗi server.' });
  }
};

/**
 * PUT /api/auth/me
 * Protected — Cập nhật thông tin user hiện tại
 */
exports.updateMe = async (req, res) => {
  const { fullName, phone } = req.body;

  try {
    const user = await User.findByPk(req.user.id);
    if (!user) {
      return res.status(404).json({ error: 'User không tồn tại.' });
    }

    if (fullName) user.fullName = fullName.trim();
    if (phone !== undefined) user.phone = phone ? phone.trim() : null;

    await user.save();

    return res.json({
      message: 'Cập nhật thông tin thành công!',
      user: {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        phone: user.phone,
        role: user.role
      }
    });
  } catch (err) {
    console.error('[Auth] UpdateMe error:', err);
    return res.status(500).json({ error: 'Lỗi server khi cập nhật thông tin.' });
  }
};

/**
 * PUT /api/auth/change-password
 * Protected — Đổi mật khẩu
 */
exports.changePassword = async (req, res) => {
  const { currentPassword, newPassword } = req.body;

  if (!currentPassword || !newPassword) {
    return res.status(400).json({ error: 'Thiếu currentPassword hoặc newPassword.' });
  }

  if (newPassword.length < 6) {
    return res.status(400).json({ error: 'Mật khẩu mới phải có ít nhất 6 ký tự.' });
  }

  try {
    const user = await User.findByPk(req.user.id);
    if (!user) {
      return res.status(404).json({ error: 'User không tồn tại.' });
    }

    const validPassword = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!validPassword) {
      return res.status(401).json({ error: 'Mật khẩu hiện tại không đúng.' });
    }

    user.passwordHash = await bcrypt.hash(newPassword, 10);
    await user.save();

    return res.json({ message: 'Đổi mật khẩu thành công!' });
  } catch (err) {
    console.error('[Auth] ChangePassword error:', err);
    return res.status(500).json({ error: 'Lỗi server khi đổi mật khẩu.' });
  }
};

/**
 * POST /api/auth/logout
 * Protected — Đăng xuất và đưa Token vào Blacklist
 */
exports.logout = async (req, res) => {
  try {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];

    if (!token) {
      return res.status(400).json({ error: 'Không tìm thấy token để đăng xuất.' });
    }

    // Decode to find expiration
    const decoded = jwt.decode(token);
    if (decoded && decoded.exp) {
      const now = Math.floor(Date.now() / 1000);
      const ttl = decoded.exp - now;
      if (ttl > 0) {
        // Store in redis blacklist with EX (expiry in seconds)
        await redis.set(`blacklist:token:${token}`, '1', 'EX', ttl);
      }
    }

    return res.json({ message: 'Đăng xuất thành công.' });
  } catch (err) {
    console.error('[Auth] Logout error:', err);
    return res.status(500).json({ error: 'Lỗi server khi đăng xuất.' });
  }
};
