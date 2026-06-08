const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const { User, UserProfile, UserAddress, Notification, sequelize } = require('../../models');
const { redis } = require('../../config/redis');
const { emailQueue } = require('../../config/queue');

const JWT_SECRET = process.env.JWT_SECRET || 'super_secret_jwt_key_ticketbox_2024';
const JWT_EXPIRES_IN = '7d';
const PUBLIC_WEB_ROLES = ['AUDIENCE', 'GUEST'];
const ADMIN_WEB_ROLES = ['ADMIN', 'ORGANIZER'];
const CHECKER_WEB_ROLES = ['CHECKER'];

const isValidPassword = (pwd) => {
  const regex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}$/;
  return regex.test(pwd);
};

const isValidFullName = (name) => {
  // Name must not be empty, not just whitespace, and length between 2-100
  if (!name || typeof name !== 'string') return false;
  const trimmed = name.trim();
  return trimmed.length >= 2 && trimmed.length <= 100;
};

function getRequestHost(req) {
  const origin = req.get('origin') || req.get('referer') || '';
  if (origin) {
    try {
      return new URL(origin).hostname;
    } catch (err) {
      return '';
    }
  }
  return (req.hostname || '').split(':')[0];
}

function isLocalhostRequest(req) {
  return ['localhost', '127.0.0.1', '::1'].includes(getRequestHost(req));
}

async function loginForRoles(req, res, allowedRoles, options = {}) {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ error: 'Missing email or password.' });
  }

  if (options.localhostOnly && !isLocalhostRequest(req)) {
    return res.status(403).json({ error: 'Admin portal login is only allowed from localhost.' });
  }

  try {
    const user = await User.findOne({
      where: { email: email.toLowerCase().trim() },
      include: ['profile', 'addresses']
    });
    if (!user) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    if (!allowedRoles.includes(user.role)) {
      return res.status(403).json({ error: options.roleError || 'This account is not allowed to sign in here.' });
    }

    if (user.status && user.status !== 'ACTIVE') {
      return res.status(403).json({ error: 'This account is not active.' });
    }

    const validPassword = await bcrypt.compare(password, user.passwordHash);
    if (!validPassword) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    user.lastActivityAt = new Date();
    await user.save();

    const token = jwt.sign(
      { id: user.id, email: user.email, role: user.role, fullName: user.profile?.fullName },
      JWT_SECRET,
      { expiresIn: JWT_EXPIRES_IN }
    );

    return res.json({
      message: 'Login successful.',
      token,
      user: {
        id: user.id,
        email: user.email,
        fullName: user.profile?.fullName,
        phone: user.profile?.phone,
        address: user.addresses && user.addresses.length > 0 ? user.addresses[0].address : null,
        role: user.role,
        status: user.status
      }
    });
  } catch (err) {
    console.error('[Auth] Login error:', err);
    return res.status(500).json({ error: 'Server error while signing in.' });
  }
}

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

  if (!isValidFullName(fullName)) {
    return res.status(400).json({ error: 'Tên phải có từ 2 đến 100 ký tự.' });
  }

  try {
    // Check for existing user
    const existing = await User.findOne({ where: { email: email.toLowerCase().trim() } });
    if (existing) {
      return res.status(409).json({ error: 'Email này đã được đăng ký.' });
    }

    const passwordHash = await bcrypt.hash(password, 10);

    const user = await sequelize.transaction(async (t) => {
      const newUser = await User.create({
        email: email.toLowerCase().trim(),
        passwordHash,
        role: 'AUDIENCE'
      }, { transaction: t });

      await UserProfile.create({
        userId: newUser.id,
        fullName: fullName.trim(),
        phone: phone || null
      }, { transaction: t });

      return newUser;
    });

    // Generate token immediately after registration
    const token = jwt.sign(
      { id: user.id, email: user.email, role: user.role, fullName: fullName.trim() },
      JWT_SECRET,
      { expiresIn: JWT_EXPIRES_IN }
    );

    return res.status(201).json({
      message: 'Đăng ký thành công!',
      token,
      user: {
        id: user.id,
        email: user.email,
        fullName: fullName.trim(),
        phone: phone || null,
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
    let user = await User.findOne({ 
      where: { email: email.toLowerCase().trim() },
      include: ['profile']
    });
    
    if (user && user.role !== 'GUEST') {
      return res.status(409).json({ error: 'Email này đã đăng ký tài khoản chính thức. Vui lòng đăng nhập.' });
    }

    const userFullName = user?.profile?.fullName || fullName.trim();
    const userPhone = user?.profile?.phone || phone.trim();

    if (!user) {
      // Create random password for guest
      const randomPassword = Math.random().toString(36).slice(-10) + 'A1!';
      const passwordHash = await bcrypt.hash(randomPassword, 10);

      user = await sequelize.transaction(async (t) => {
        const newUser = await User.create({
          email: email.toLowerCase().trim(),
          passwordHash,
          role: 'GUEST'
        }, { transaction: t });

        await UserProfile.create({
          userId: newUser.id,
          fullName: fullName.trim(),
          phone: phone.trim()
        }, { transaction: t });

        return newUser;
      });
    }

    const token = jwt.sign(
      { id: user.id, email: user.email, role: user.role, fullName: userFullName },
      JWT_SECRET,
      { expiresIn: JWT_EXPIRES_IN }
    );

    return res.status(201).json({
      message: 'Phiên Guest được tạo thành công!',
      token,
      user: {
        id: user.id,
        email: user.email,
        fullName: userFullName,
        phone: userPhone,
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
  return loginForRoles(req, res, PUBLIC_WEB_ROLES, {
    roleError: 'Please use an audience account on the public website.'
  });

  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ error: 'Thiếu email hoặc password.' });
  }

  try {
    const user = await User.findOne({ 
      where: { email: email.toLowerCase().trim() },
      include: ['profile', 'addresses']
    });
    if (!user) {
      return res.status(401).json({ error: 'Email hoặc mật khẩu không đúng.' });
    }

    const validPassword = await bcrypt.compare(password, user.passwordHash);
    if (!validPassword) {
      return res.status(401).json({ error: 'Email hoặc mật khẩu không đúng.' });
    }

    const token = jwt.sign(
      { id: user.id, email: user.email, role: user.role, fullName: user.profile?.fullName },
      JWT_SECRET,
      { expiresIn: JWT_EXPIRES_IN }
    );

    return res.json({
      message: 'Đăng nhập thành công!',
      token,
      user: {
        id: user.id,
        email: user.email,
        fullName: user.profile?.fullName,
        phone: user.profile?.phone,
        address: user.addresses && user.addresses.length > 0 ? user.addresses[0].address : null,
        role: user.role
      }
    });
  } catch (err) {
    console.error('[Auth] Login error:', err);
    return res.status(500).json({ error: 'Lỗi server khi đăng nhập.' });
  }
};

exports.adminLogin = async (req, res) => loginForRoles(req, res, ADMIN_WEB_ROLES, {
  localhostOnly: true,
  roleError: 'Please use an admin or organizer account on the admin portal.'
});

exports.checkerLogin = async (req, res) => loginForRoles(req, res, CHECKER_WEB_ROLES, {
  roleError: 'Please use a checker staff account on the PWA.'
});

/**
 * GET /api/auth/me
 * Protected — Lấy thông tin user hiện tại
 */
exports.getMe = async (req, res) => {
  try {
    const user = await User.findByPk(req.user.id, {
      attributes: ['id', 'email', 'role', 'status', 'isVerified', 'createdAt'],
      include: ['profile', 'addresses']
    });

    if (!user) {
      return res.status(404).json({ error: 'User không tồn tại.' });
    }

    // Flatten response for frontend compatibility
    const flatUser = {
      id: user.id,
      email: user.email,
      role: user.role,
      status: user.status,
      isVerified: user.isVerified,
      createdAt: user.createdAt,
      fullName: user.profile?.fullName,
      phone: user.profile?.phone,
      avatar: user.profile?.avatar,
      bio: user.profile?.bio,
      facebookLink: user.profile?.facebookLink,
      xLink: user.profile?.xLink,
      address: user.addresses && user.addresses.length > 0 ? user.addresses[0].address : null
    };

    return res.json({ user: flatUser });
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
    const user = await User.findByPk(req.user.id, { include: ['profile', 'addresses'] });
    if (!user) {
      return res.status(404).json({ error: 'User không tồn tại.' });
    }

    await sequelize.transaction(async (t) => {
      // Update or create profile
      if (user.profile) {
        if (fullName) user.profile.fullName = fullName.trim();
        if (phone !== undefined) user.profile.phone = phone ? phone.trim() : null;
        if (avatar !== undefined) user.profile.avatar = avatar ? avatar.trim() : null;
        if (facebookLink !== undefined) user.profile.facebookLink = facebookLink ? facebookLink.trim() : null;
        if (xLink !== undefined) user.profile.xLink = xLink ? xLink.trim() : null;
        if (bio !== undefined) user.profile.bio = bio ? bio.trim() : null;
        await user.profile.save({ transaction: t });
      } else {
        await UserProfile.create({
          userId: user.id,
          fullName: fullName ? fullName.trim() : '',
          phone: phone ? phone.trim() : null,
          avatar: avatar ? avatar.trim() : null,
          facebookLink: facebookLink ? facebookLink.trim() : null,
          xLink: xLink ? xLink.trim() : null,
          bio: bio ? bio.trim() : null
        }, { transaction: t });
      }

      // Update or create address
      if (address !== undefined) {
        if (user.addresses && user.addresses.length > 0) {
          const defaultAddress = user.addresses[0];
          defaultAddress.address = address ? address.trim() : null;
          await defaultAddress.save({ transaction: t });
        } else if (address) {
          await UserAddress.create({
            userId: user.id,
            address: address.trim(),
            isDefault: true
          }, { transaction: t });
        }
      }
    });

    // Refetch to get updated data
    const updatedUser = await User.findByPk(req.user.id, { include: ['profile', 'addresses'] });

    return res.json({
      message: 'Cập nhật thông tin thành công!',
      user: {
        id: updatedUser.id,
        email: updatedUser.email,
        role: updatedUser.role,
        fullName: updatedUser.profile?.fullName,
        phone: updatedUser.profile?.phone,
        avatar: updatedUser.profile?.avatar,
        facebookLink: updatedUser.profile?.facebookLink,
        xLink: updatedUser.profile?.xLink,
        bio: updatedUser.profile?.bio,
        address: updatedUser.addresses && updatedUser.addresses.length > 0 ? updatedUser.addresses[0].address : null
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
