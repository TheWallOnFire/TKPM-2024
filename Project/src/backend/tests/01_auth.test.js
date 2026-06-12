/* eslint-env jest */
const authController = require('../src/modules/auth/auth.controller');
const { User } = require('../src/models');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

jest.mock('../src/models', () => ({
  User: {
    findOne: jest.fn(),
    create: jest.fn(),
    findByPk: jest.fn()
  },
  UserProfile: {
    findOne: jest.fn(),
    create: jest.fn()
  },
  Notification: {
    create: jest.fn()
  },
  sequelize: {
    transaction: jest.fn(async (cb) => {
      if (typeof cb === 'function') {
        return cb({ commit: jest.fn(), rollback: jest.fn() });
      }
      return { commit: jest.fn(), rollback: jest.fn() };
    })
  }
}));

jest.mock('bcryptjs', () => ({
  hash: jest.fn(),
  compare: jest.fn()
}));

jest.mock('jsonwebtoken', () => ({
  sign: jest.fn(),
  verify: jest.fn(),
  decode: jest.fn()
}));

jest.mock('../src/config/queue', () => ({
  emailQueue: {
    add: jest.fn()
  }
}));

jest.mock('../src/config/redis', () => ({
  redis: {
    set: jest.fn()
  }
}));

describe('Auth Controller', () => {
  let req, res;

  beforeEach(() => {
    jest.clearAllMocks();
    req = { body: {}, user: {}, headers: {} };
    res = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn()
    };
  });

  describe('Register', () => {
    it('should return 400 if required fields are missing', async () => {
      req.body = { email: 'test@test.com' }; // missing password and fullName
      await authController.register(req, res);
      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({ error: expect.any(String) });
    });

    it('should return 400 if password is less than 6 characters or weak', async () => {
      req.body = { email: 'test@test.com', password: 'short', fullName: 'Test' };
      await authController.register(req, res);
      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ error: expect.stringContaining('ít nhất một chữ hoa') }));
    });

    it('should return 409 if email already exists', async () => {
      req.body = { email: 'exist@test.com', password: 'ValidPassword1!', fullName: 'Test' };
      User.findOne.mockResolvedValueOnce({ id: 'uuid-1' });

      await authController.register(req, res);
      expect(User.findOne).toHaveBeenCalled();
      expect(res.status).toHaveBeenCalledWith(409);
    });

    it('should create user and return token on success', async () => {
      req.body = { email: 'new@test.com', password: 'ValidPassword1!', fullName: 'Test' };
      User.findOne.mockResolvedValueOnce(null);
      bcrypt.hash.mockResolvedValueOnce('hashed_password');
      User.create.mockResolvedValueOnce({ id: 'uuid-2', email: 'new@test.com', role: 'AUDIENCE' });
      jwt.sign.mockReturnValueOnce('mock_token');

      await authController.register(req, res);

      expect(bcrypt.hash).toHaveBeenCalledWith('ValidPassword1!', 10);
      expect(User.create).toHaveBeenCalled();
      expect(jwt.sign).toHaveBeenCalled();
      expect(res.status).toHaveBeenCalledWith(201);
      expect(res.json).toHaveBeenCalledWith(expect.objectContaining({
        token: 'mock_token',
        user: expect.any(Object)
      }));
    });

    it('should return 500 on database error', async () => {
      req.body = { email: 'err@test.com', password: 'ValidPassword1!', fullName: 'Test' };
      User.findOne.mockRejectedValueOnce(new Error('DB Error'));

      await authController.register(req, res);
      expect(res.status).toHaveBeenCalledWith(500);
    });
  });

  describe('Login', () => {
    it('should return 400 if missing email or password', async () => {
      req.body = { email: 'test@test.com' };
      await authController.login(req, res);
      expect(res.status).toHaveBeenCalledWith(400);

      req.body = { password: 'ValidPassword1!' };
      await authController.login(req, res);
      expect(res.status).toHaveBeenCalledWith(400);
    });

    it('should return 401 if user not found', async () => {
      req.body = { email: 'wrong@test.com', password: 'ValidPassword1!' };
      User.findOne.mockResolvedValueOnce(null);

      await authController.login(req, res);
      expect(res.status).toHaveBeenCalledWith(401);
    });

    it('should return 401 if password is wrong', async () => {
      req.body = { email: 'test@test.com', password: 'WrongPassword1!' };
      User.findOne.mockResolvedValueOnce({ passwordHash: 'hash', role: 'AUDIENCE' });
      bcrypt.compare.mockResolvedValueOnce(false);

      await authController.login(req, res);
      expect(res.status).toHaveBeenCalledWith(401);
    });

    it('should return token on valid login', async () => {
      req.body = { email: 'test@test.com', password: 'ValidPassword1!' };
      User.findOne.mockResolvedValueOnce({ id: 'uuid-1', passwordHash: 'hash', role: 'AUDIENCE', save: jest.fn() });
      bcrypt.compare.mockResolvedValueOnce(true);
      jwt.sign.mockReturnValueOnce('mock_token');

      await authController.login(req, res);
      expect(res.json).toHaveBeenCalledWith(expect.objectContaining({
        token: 'mock_token'
      }));
    });

    it('should return 500 on database error', async () => {
      req.body = { email: 'test@test.com', password: 'ValidPassword1!' };
      User.findOne.mockRejectedValueOnce(new Error('DB Error'));

      await authController.login(req, res);
      expect(res.status).toHaveBeenCalledWith(500);
    });
  });

  describe('getMe', () => {
    it('should return user info', async () => {
      req.user = { id: 'd0000000-0000-0000-0000-000000000001' };
      User.findByPk.mockResolvedValueOnce({ id: 'd0000000-0000-0000-0000-000000000001', email: 'test@test.com', role: 'AUDIENCE', save: jest.fn() });

      await authController.getMe(req, res);
      expect(res.json).toHaveBeenCalledWith(expect.objectContaining({
        user: expect.objectContaining({ id: 'd0000000-0000-0000-0000-000000000001' })
      }));
    });

    it('should return 404 if user not found', async () => {
      req.user = { id: 'd0000000-0000-0000-0000-000000000001' };
      User.findByPk.mockResolvedValueOnce(null);

      await authController.getMe(req, res);
      expect(res.status).toHaveBeenCalledWith(404);
    });

    it('should return 500 on database error', async () => {
      req.user = { id: 'd0000000-0000-0000-0000-000000000001' };
      User.findByPk.mockRejectedValueOnce(new Error('DB Error'));

      await authController.getMe(req, res);
      expect(res.status).toHaveBeenCalledWith(500);
    });
  });

  describe('updateMe', () => {
    it('should return 404 if user not found', async () => {
      req.user = { id: 'a0000000-0000-0000-0000-000000000001' };
      User.findByPk.mockResolvedValueOnce(null);

      await authController.updateMe(req, res);
      expect(res.status).toHaveBeenCalledWith(404);
    });

    it('should update fullName and phone but NOT role', async () => {
      req.user = { id: 'a0000000-0000-0000-0000-000000000001' };
      req.body = { fullName: 'New Name', phone: '0123456789', role: 'ADMIN' };

      const mockProfile = {
        userId: 'a0000000-0000-0000-0000-000000000001',
        fullName: 'Old Name',
        phone: '111',
        save: jest.fn()
      };
      const mockUser = {
        id: 'a0000000-0000-0000-0000-000000000001',
        role: 'AUDIENCE',
        profile: mockProfile,
        save: jest.fn()
      };
      User.findByPk.mockResolvedValue(mockUser);
      require('../src/models').UserProfile.findOne.mockResolvedValue(mockProfile);

      await authController.updateMe(req, res);

      expect(mockProfile.fullName).toBe('New Name');
      expect(mockProfile.phone).toBe('0123456789');
      expect(mockUser.role).toBe('AUDIENCE'); // should ignore role update
      expect(mockProfile.save).toHaveBeenCalled();
      expect(res.json).toHaveBeenCalledWith(expect.objectContaining({
        message: expect.stringContaining('thành công'),
        user: expect.objectContaining({ fullName: 'New Name' })
      }));
    });

    it('should set phone to null if an empty string is provided', async () => {
      req.user = { id: 'a0000000-0000-0000-0000-000000000001' };
      req.body = { phone: '' };
      const mockProfile = {
        userId: 'a0000000-0000-0000-0000-000000000001',
        phone: '111',
        save: jest.fn()
      };
      const mockUser = {
        id: 'a0000000-0000-0000-0000-000000000001',
        role: 'AUDIENCE',
        profile: mockProfile,
        save: jest.fn()
      };
      User.findByPk.mockResolvedValue(mockUser);
      require('../src/models').UserProfile.findOne.mockResolvedValue(mockProfile);

      await authController.updateMe(req, res);

      expect(mockProfile.phone).toBeNull();
      expect(mockProfile.save).toHaveBeenCalled();
      expect(res.json).toHaveBeenCalledWith(expect.objectContaining({
        user: expect.objectContaining({ phone: null })
      }));
    });

    it('should return 500 on database error', async () => {
      req.user = { id: 'd0000000-0000-0000-0000-000000000001' };
      User.findByPk.mockRejectedValueOnce(new Error('DB Error'));

      await authController.updateMe(req, res);
      expect(res.status).toHaveBeenCalledWith(500);
    });
  });

  describe('changePassword', () => {
    it('should return 400 if missing fields', async () => {
      req.user = { id: 'a0000000-0000-0000-0000-000000000001' };
      req.body = { currentPassword: 'OldPassword1!' }; // missing newPassword
      await authController.changePassword(req, res);
      expect(res.status).toHaveBeenCalledWith(400);
    });

    it('should return 400 if newPassword is weak', async () => {
      req.user = { id: 'a0000000-0000-0000-0000-000000000001' };
      req.body = { currentPassword: 'OldPassword1!', newPassword: 'short' };
      await authController.changePassword(req, res);
      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ error: expect.stringContaining('ít nhất một chữ hoa') }));
    });

    it('should return 404 if user not found', async () => {
      req.user = { id: 'd0000000-0000-0000-0000-000000000001' };
      req.body = { currentPassword: 'OldPassword1!', newPassword: 'NewPassword123!' };
      User.findByPk.mockResolvedValueOnce(null);

      await authController.changePassword(req, res);
      expect(res.status).toHaveBeenCalledWith(404);
    });

    it('should return 401 if current password is wrong', async () => {
      req.user = { id: 'a0000000-0000-0000-0000-000000000001' };
      req.body = { currentPassword: 'WrongPassword1!', newPassword: 'NewPassword123!' };

      User.findByPk.mockResolvedValue({ id: 'a0000000-0000-0000-0000-000000000001', passwordHash: 'hash', role: 'AUDIENCE', save: jest.fn() });
      bcrypt.compare.mockResolvedValue(false);

      await authController.changePassword(req, res);
      expect(res.status).toHaveBeenCalledWith(401);
    });

    it('should update password successfully', async () => {
      req.user = { id: 'a0000000-0000-0000-0000-000000000001' };
      req.body = { currentPassword: 'CorrectPassword1!', newPassword: 'NewPassword123!' };

      const mockUser = { id: 'a0000000-0000-0000-0000-000000000001', passwordHash: 'hash', role: 'AUDIENCE', save: jest.fn() };
      User.findByPk.mockResolvedValue(mockUser);
      bcrypt.compare.mockResolvedValue(true);
      bcrypt.hash.mockResolvedValue('new_hash');

      await authController.changePassword(req, res);

      expect(bcrypt.hash).toHaveBeenCalledWith('NewPassword123!', 10);
      expect(mockUser.passwordHash).toBe('new_hash');
      expect(mockUser.save).toHaveBeenCalled();
      expect(res.json).toHaveBeenCalledWith(expect.objectContaining({
        message: expect.stringContaining('thành công')
      }));
    });

    it('should return 500 on database error', async () => {
      req.user = { id: 'd0000000-0000-0000-0000-000000000001' };
      req.body = { currentPassword: 'OldPassword1!', newPassword: 'NewPassword123!' };
      User.findByPk.mockRejectedValueOnce(new Error('DB Error'));

      await authController.changePassword(req, res);
      expect(res.status).toHaveBeenCalledWith(500);
    });
  });

  describe('logout', () => {
    const { redis } = require('../src/config/redis');

    it('should return 400 if no token provided', async () => {
      req.headers['authorization'] = '';
      await authController.logout(req, res);
      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({ error: expect.stringContaining('Không tìm thấy token') });
    });

    it('should add token to redis blacklist if token has ttl', async () => {
      req.headers['authorization'] = 'Bearer valid_token_123';

      const futureExp = Math.floor(Date.now() / 1000) + 3600; // 1 hour from now
      jwt.decode.mockReturnValueOnce({ exp: futureExp });
      redis.set.mockResolvedValueOnce('OK');

      await authController.logout(req, res);

      expect(jwt.decode).toHaveBeenCalledWith('valid_token_123');
      expect(redis.set).toHaveBeenCalledWith(
        'blacklist:token:valid_token_123',
        '1',
        'EX',
        expect.any(Number)
      );
      expect(res.json).toHaveBeenCalledWith({ message: 'Đăng xuất thành công.' });
    });

    it('should return 500 on redis error', async () => {
      req.headers['authorization'] = 'Bearer valid_token_123';
      jwt.decode.mockReturnValueOnce({ exp: Math.floor(Date.now() / 1000) + 3600 });
      redis.set.mockRejectedValueOnce(new Error('Redis Error'));

      await authController.logout(req, res);
      expect(res.status).toHaveBeenCalledWith(500);
    });
  });

  describe('forgotPassword', () => {
    it('should return 400 if email is missing', async () => {
      req.body = {};
      await authController.forgotPassword(req, res);
      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({ error: 'Vui lòng cung cấp email.' });
    });

    it('should return success message even if user not found (security)', async () => {
      req.body = { email: 'notfound@test.com' };
      User.findOne.mockResolvedValueOnce(null);

      await authController.forgotPassword(req, res);

      expect(User.findOne).toHaveBeenCalled();
      expect(res.json).toHaveBeenCalledWith({ message: expect.stringContaining('Nếu email tồn tại trong hệ thống') });
    });

    it('should generate a token and return success if user exists', async () => {
      req.body = { email: 'exist@test.com' };
      User.findOne.mockResolvedValueOnce({ id: 'a0000000-0000-0000-0000-000000000001', email: 'exist@test.com', role: 'AUDIENCE', save: jest.fn() });
      jwt.sign.mockReturnValueOnce('mock_reset_token');

      // mock process.env for email provider
      const originalEnv = process.env;
      process.env = { ...originalEnv, EMAIL_WEBHOOK_URL: 'http://mock.hook' };
      
      const { Notification } = require('../src/models');
      const { emailQueue } = require('../src/config/queue');
      Notification.create.mockResolvedValue({ id: 'notif-1', content: 'mock content' });
      emailQueue.add.mockResolvedValue();

      await authController.forgotPassword(req, res);
      
      process.env = originalEnv; // restore env

      expect(jwt.sign).toHaveBeenCalledWith(
        { id: 'a0000000-0000-0000-0000-000000000001', type: 'password_reset' },
        expect.any(String),
        { expiresIn: '15m' }
      );
      expect(res.json).toHaveBeenCalledWith(expect.objectContaining({
        message: expect.stringContaining('If the email exists')
      }));
    });

    it('should return 500 on database error', async () => {
      req.body = { email: 'exist@test.com' };
      User.findOne.mockRejectedValueOnce(new Error('DB Error'));

      await authController.forgotPassword(req, res);
      expect(res.status).toHaveBeenCalledWith(500);
    });
  });

  describe('resetPassword', () => {
    it('should return 400 if token or newPassword is missing', async () => {
      req.body = { token: 'some_token' };
      await authController.resetPassword(req, res);
      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({ error: 'Thiếu token hoặc newPassword.' });
    });

    it('should return 400 if newPassword is weak', async () => {
      req.body = { token: 'some_token', newPassword: 'short' };
      await authController.resetPassword(req, res);
      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({ error: 'Mật khẩu mới phải có ít nhất 8 ký tự, chứa ít nhất một chữ hoa, một chữ thường và một số.' });
    });

    it('should return 400 if token is invalid or expired', async () => {
      req.body = { token: 'invalid_token', newPassword: 'NewPassword123!' };
      jwt.verify.mockImplementationOnce(() => {
        const error = new Error('Expired');
        error.name = 'TokenExpiredError';
        throw error;
      });

      await authController.resetPassword(req, res);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({ error: 'Token đã hết hạn. Vui lòng yêu cầu cấp lại mật khẩu.' });
    });

    it('should update password if token is valid', async () => {
      req.body = { token: 'valid_token', newPassword: 'NewPassword123!' };
      jwt.verify.mockReturnValueOnce({ id: 'a0000000-0000-0000-0000-000000000001', type: 'password_reset' });

      const mockUser = { id: 'a0000000-0000-0000-0000-000000000001', save: jest.fn() };
      User.findByPk.mockResolvedValueOnce(mockUser);
      bcrypt.hash.mockResolvedValueOnce('new_hash');

      await authController.resetPassword(req, res);

      expect(jwt.verify).toHaveBeenCalled();
      expect(bcrypt.hash).toHaveBeenCalledWith('NewPassword123!', 10);
      expect(mockUser.passwordHash).toBe('new_hash');
      expect(mockUser.save).toHaveBeenCalled();
      expect(res.json).toHaveBeenCalledWith({ message: 'Mật khẩu đã được đặt lại thành công. Bạn có thể đăng nhập bằng mật khẩu mới.' });
    });

    it('should return 400 if token type is invalid', async () => {
      req.body = { token: 'valid_token', newPassword: 'NewPassword123!' };
      jwt.verify.mockReturnValueOnce({ id: 'd0000000-0000-0000-0000-000000000001', type: 'access' }); // wrong type

      await authController.resetPassword(req, res);
      expect(res.status).toHaveBeenCalledWith(400);
    });

    it('should return 400 on jsonwebtoken verify error', async () => {
      req.body = { token: 'invalid', newPassword: 'NewPassword123!' };
      jwt.verify.mockImplementationOnce(() => {
        throw new Error('JsonWebTokenError');
      });

      await authController.resetPassword(req, res);
      expect(res.status).toHaveBeenCalledWith(400);
    });

    it('should return 404 if user not found', async () => {
      req.body = { token: 'valid_token', newPassword: 'NewPassword123!' };
      jwt.verify.mockReturnValueOnce({ id: 'd0000000-0000-0000-0000-000000000001', type: 'password_reset' });
      User.findByPk.mockResolvedValueOnce(null);

      await authController.resetPassword(req, res);
      expect(res.status).toHaveBeenCalledWith(404);
    });

    it('should return 400 on database error', async () => {
      req.body = { token: 'valid_token', newPassword: 'NewPassword123!' };
      jwt.verify.mockReturnValueOnce({ id: 'd0000000-0000-0000-0000-000000000001', type: 'password_reset' });
      User.findByPk.mockRejectedValueOnce(new Error('DB Error'));

      await authController.resetPassword(req, res);
      expect(res.status).toHaveBeenCalledWith(400);
    });
  });
});
