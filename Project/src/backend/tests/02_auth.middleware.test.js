/* eslint-env jest */
const { authenticateToken, authorize } = require('../src/middleware/auth.middleware');
const jwt = require('jsonwebtoken');

jest.mock('jsonwebtoken', () => ({
  verify: jest.fn()
}));

jest.mock('../src/config/redis', () => ({
  redis: {
    exists: jest.fn()
  }
}));

describe('Auth Middleware', () => {
  let req, res, next;

  beforeEach(() => {
    jest.clearAllMocks();
    req = { headers: {} };
    res = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn()
    };
    next = jest.fn();
  });

  describe('authenticateToken', () => {
    const { redis } = require('../src/config/redis');

    it('should return 401 if no token provided', async () => {
      await authenticateToken(req, res, next);
      expect(res.status).toHaveBeenCalledWith(401);
      expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ error: expect.stringContaining('Không có token') }));
    });

    it('should return 401 if token is blacklisted', async () => {
      req.headers['authorization'] = 'Bearer blacklisted_token';
      redis.exists.mockResolvedValueOnce(1); // 1 means exists in redis

      await authenticateToken(req, res, next);

      expect(redis.exists).toHaveBeenCalledWith('blacklist:token:blacklisted_token');
      expect(res.status).toHaveBeenCalledWith(401);
      expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ error: expect.stringContaining('đã bị thu hồi') }));
    });

    it('should return 403 if token is invalid', async () => {
      req.headers['authorization'] = 'Bearer invalid_token';
      redis.exists.mockResolvedValueOnce(0);
      jwt.verify.mockImplementationOnce(() => { throw new Error('Invalid token'); });

      await authenticateToken(req, res, next);

      expect(res.status).toHaveBeenCalledWith(403);
      expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ error: expect.stringContaining('không hợp lệ') }));
    });

    it('should return 401 if token is expired', async () => {
      req.headers['authorization'] = 'Bearer expired_token';
      redis.exists.mockResolvedValueOnce(0);
      const error = new Error('jwt expired');
      error.name = 'TokenExpiredError';
      jwt.verify.mockImplementationOnce(() => { throw error; });

      await authenticateToken(req, res, next);

      expect(res.status).toHaveBeenCalledWith(401);
      expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ error: expect.stringContaining('đã hết hạn') }));
    });

    it('should call next() if token is valid and not blacklisted', async () => {
      req.headers['authorization'] = 'Bearer valid_token';
      redis.exists.mockResolvedValueOnce(0);
      const mockPayload = { id: 1, email: 'test@test.com' };
      jwt.verify.mockReturnValueOnce(mockPayload);

      await authenticateToken(req, res, next);

      expect(req.user).toEqual(mockPayload);
      expect(next).toHaveBeenCalled();
    });
  });

  describe('authorize (RBAC Edge Cases)', () => {
    it('should return 401 if user is not authenticated (req.user is undefined)', () => {
      const middleware = authorize('ADMIN');
      middleware(req, res, next);
      expect(res.status).toHaveBeenCalledWith(401);
    });

    it('Edge Case 1: Khán giả (AUDIENCE) truy cập route nội bộ (ADMIN/ORGANIZER) -> 403 Forbidden', () => {
      req.user = { role: 'AUDIENCE' };
      const middleware = authorize('ADMIN', 'ORGANIZER');
      middleware(req, res, next);
      expect(res.status).toHaveBeenCalledWith(403);
    });

    it('Edge Case 2: Ban tổ chức (ORGANIZER) truy cập route Quản trị (ADMIN, ORGANIZER) -> Gọi next()', () => {
      req.user = { role: 'ORGANIZER' };
      const middleware = authorize('ADMIN', 'ORGANIZER');
      middleware(req, res, next);
      expect(next).toHaveBeenCalled();
    });

    it('Edge Case 3: Ban tổ chức (ORGANIZER) truy cập route Kiểm soát vé (CHECKER) -> 403 Forbidden', () => {
      // Giả sử route check-in chỉ cho CHECKER hoặc ADMIN, ORGANIZER ko được
      req.user = { role: 'ORGANIZER' };
      const middleware = authorize('CHECKER', 'ADMIN');
      middleware(req, res, next);
      expect(res.status).toHaveBeenCalledWith(403);
    });

    it('Edge Case 4: Nhân sự soát vé (CHECKER) truy cập route Kiểm soát vé (CHECKER) -> Gọi next()', () => {
      req.user = { role: 'CHECKER' };
      const middleware = authorize('CHECKER', 'ADMIN');
      middleware(req, res, next);
      expect(next).toHaveBeenCalled();
    });

    it('Edge Case 5: Nhân sự soát vé (CHECKER) truy cập route Quản trị doanh thu (ADMIN) -> 403 Forbidden', () => {
      req.user = { role: 'CHECKER' };
      const middleware = authorize('ADMIN', 'ORGANIZER');
      middleware(req, res, next);
      expect(res.status).toHaveBeenCalledWith(403);
    });

    it('Edge Case 6: Quản trị viên hệ thống (ADMIN) truy cập bất kỳ route nội bộ nào -> Gọi next()', () => {
      req.user = { role: 'ADMIN' };
      const middlewareConcert = authorize('ADMIN', 'ORGANIZER');
      const middlewareCheckin = authorize('CHECKER', 'ADMIN');
      
      middlewareConcert(req, res, next);
      expect(next).toHaveBeenCalledTimes(1);

      middlewareCheckin(req, res, next);
      expect(next).toHaveBeenCalledTimes(2);
    });

    it('Edge Case 7: Ban tổ chức (ORGANIZER) cố gắng truy cập API Quản lý User (Chỉ dành cho ADMIN) -> 403 Forbidden (Chống leo thang đặc quyền)', () => {
      req.user = { role: 'ORGANIZER' };
      // API quản lý user như /api/admin/users/:id/role chỉ truyền 'ADMIN'
      const middleware = authorize('ADMIN');
      middleware(req, res, next);
      expect(res.status).toHaveBeenCalledWith(403);
    });
  });
});
