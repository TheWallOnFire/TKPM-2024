const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const { User, Notification } = require('../../models');
const { redis } = require('../../config/redis');
const { emailQueue } = require('../../config/queue');

const JWT_SECRET = process.env.JWT_SECRET || 'super_secret_jwt_key_ticketbox_2024';
const JWT_EXPIRES_IN = '7d';

const isValidPassword = (pwd) => {
  const regex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}$/;
  return regex.test(pwd);
};

/**
 * POST /api/auth/register
 * Public — Đăng ký tài khoản khán giả
 */
exports.register = async (req, res) => {
  const { email, password, fullName, phone } = req.body;

  if (!email || !password || !fullName) {
    return res.status(400).json({ error: 'Thiếu thông tin bắt buộc: email, password, fullName.' });
  }

  if (!isValidPassword(password)) {
    return res.status(400).json({ error: 'Mật khẩu phải có ít nhất 8 ký tự, chứa ít nhất một chữ hoa, một chữ thường và một số.' });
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
 * POST /api/auth/guest
 * Public — Đăng ký tài khoản Guest tạm thời để mua vé
 */
exports.guest = async (req, res) => {
  const { email, fullName, phone } = req.body;

  if (!email || !fullName || !phone) {
    return res.status(400).json({ error: 'Thiếu thông tin bắt buộc: email, fullName, phone.' });
  }

  try {
    // Check for existing user, if exists and is GUEST, return token
    let user = await User.findOne({ where: { email: email.toLowerCase().trim() } });
    
    if (user && user.role !== 'GUEST') {
      return res.status(409).json({ error: 'Email này đã đăng ký tài khoản chính thức. Vui lòng đăng nhập.' });
    }

    if (!user) {
      // Create random password for guest
      const randomPassword = Math.random().toString(36).slice(-10) + 'A1!';
      const passwordHash = await bcrypt.hash(randomPassword, 10);

      user = await User.create({
        email: email.toLowerCase().trim(),
        passwordHash,
        fullName: fullName.trim(),
        phone: phone.trim(),
        role: 'GUEST'
      });
    }

    const token = jwt.sign(
      { id: user.id, email: user.email, role: user.role, fullName: user.fullName },
      JWT_SECRET,
      { expiresIn: JWT_EXPIRES_IN }
    );

    return res.status(201).json({
      message: 'Phiên Guest được tạo thành công!',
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
    console.error('[Auth] Guest error:', err);
    return res.status(500).json({ error: 'Lỗi server khi tạo session Guest.' });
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
      attributes: ['id', 'email', 'fullName', 'phone', 'role', 'createdAt', 'avatar', 'facebookLink', 'xLink', 'bio']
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
  const { fullName, phone, address, avatar, facebookLink, xLink, bio } = req.body;

  try {
    const user = await User.findByPk(req.user.id);
    if (!user) {
      return res.status(404).json({ error: 'User không tồn tại.' });
    }

    if (fullName) user.fullName = fullName.trim();
    if (phone !== undefined) user.phone = phone ? phone.trim() : null;
    if (address !== undefined) user.address = address ? address.trim() : null;
    if (avatar !== undefined) user.avatar = avatar ? avatar.trim() : null;
    if (facebookLink !== undefined) user.facebookLink = facebookLink ? facebookLink.trim() : null;
    if (xLink !== undefined) user.xLink = xLink ? xLink.trim() : null;
    if (bio !== undefined) user.bio = bio ? bio.trim() : null;

    await user.save();

    return res.json({
      message: 'Cập nhật thông tin thành công!',
      user: {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        phone: user.phone,
        role: user.role,
        avatar: user.avatar,
        facebookLink: user.facebookLink,
        xLink: user.xLink,
        bio: user.bio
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

  if (!isValidPassword(newPassword)) {
    return res.status(400).json({ error: 'Mật khẩu mới phải có ít nhất 8 ký tự, chứa ít nhất một chữ hoa, một chữ thường và một số.' });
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

/**
 * POST /api/auth/forgot-password
 * Public — Yêu cầu cấp lại mật khẩu
 */
exports.forgotPassword = async (req, res) => {
  const { email } = req.body;

  if (!email) {
    return res.status(400).json({ error: 'Vui lòng cung cấp email.' });
  }

  try {
    const user = await User.findOne({ where: { email: email.toLowerCase().trim() } });
    if (!user) {
      // Return success even if user not found to prevent email enumeration
      return res.json({ message: 'Nếu email tồn tại trong hệ thống, hướng dẫn khôi phục mật khẩu sẽ được gửi đến hộp thư của bạn.' });
    }

    // Generate a reset token valid for 15 minutes
    const resetToken = jwt.sign({ id: user.id, type: 'password_reset' }, JWT_SECRET, { expiresIn: '15m' });

    if (!process.env.EMAIL_WEBHOOK_URL && !process.env.SMTP_HOST) {
      return res.status(503).json({ error: 'Password reset email provider is not configured.' });
    }

    const resetBaseUrl = process.env.RESET_PASSWORD_URL || `${process.env.FRONTEND_URL || 'http://localhost:3000'}/reset-password`;
    const resetUrl = `${resetBaseUrl}?token=${encodeURIComponent(resetToken)}`;
    const notification = await Notification.create({
      userId: user.id,
      type: 'PASSWORD_RESET',
      channel: 'EMAIL',
      content: `Password reset requested. Open this link to set a new password: ${resetUrl}`,
      status: 'PENDING'
    });

    await emailQueue.add('send-password-reset-email', {
      email: user.email,
      subject: 'TicketBox password reset',
      content: notification.content,
      notificationId: notification.id
    });

    return res.json({
      message: 'If the email exists in the system, password reset instructions will be sent.'
    });

  } catch (err) {
    console.error('[Auth] Forgot Password error:', err);
    return res.status(500).json({ error: 'Lỗi server khi xử lý yêu cầu khôi phục mật khẩu.' });
  }
};

/**
 * POST /api/auth/reset-password
 * Public — Đặt lại mật khẩu bằng token
 */
exports.resetPassword = async (req, res) => {
  const { token, newPassword } = req.body;

  if (!token || !newPassword) {
    return res.status(400).json({ error: 'Thiếu token hoặc newPassword.' });
  }

  if (!isValidPassword(newPassword)) {
    return res.status(400).json({ error: 'Mật khẩu mới phải có ít nhất 8 ký tự, chứa ít nhất một chữ hoa, một chữ thường và một số.' });
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    if (decoded.type !== 'password_reset') {
      return res.status(400).json({ error: 'Token không hợp lệ.' });
    }

    const user = await User.findByPk(decoded.id);
    if (!user) {
      return res.status(404).json({ error: 'User không tồn tại.' });
    }

    user.passwordHash = await bcrypt.hash(newPassword, 10);
    await user.save();

    return res.json({ message: 'Mật khẩu đã được đặt lại thành công. Bạn có thể đăng nhập bằng mật khẩu mới.' });
  } catch (err) {
    console.error('[Auth] Reset Password error:', err);
    if (err.name === 'TokenExpiredError') {
      return res.status(400).json({ error: 'Token đã hết hạn. Vui lòng yêu cầu cấp lại mật khẩu.' });
    }
    return res.status(400).json({ error: 'Token không hợp lệ hoặc đã bị lỗi.' });
  }
};
