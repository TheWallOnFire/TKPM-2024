/* eslint-env jest */
const authController = require('../src/modules/auth/auth.controller');
const { User } = require('../src/models');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');

jest.mock('../src/models', () => ({
  User: {
    findOne: jest.fn(),
    create: jest.fn(),
    findByPk: jest.fn()
  }
}));

jest.mock('bcrypt', () => ({
  hash: jest.fn(),
  compare: jest.fn()
}));

jest.mock('jsonwebtoken', () => ({
  sign: jest.fn(),
  verify: jest.fn()
}));

describe('Auth Controller', () => {
  let req, res;

  beforeEach(() => {
    jest.clearAllMocks();
    req = { body: {}, user: {} };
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

    it('should return 409 if email already exists', async () => {
      req.body = { email: 'exist@test.com', password: 'password', fullName: 'Test' };
      User.findOne.mockResolvedValueOnce({ id: 'uuid-1' });

      await authController.register(req, res);
      expect(User.findOne).toHaveBeenCalled();
      expect(res.status).toHaveBeenCalledWith(409);
    });

    it('should create user and return token on success', async () => {
      req.body = { email: 'new@test.com', password: 'password', fullName: 'Test' };
      User.findOne.mockResolvedValueOnce(null);
      bcrypt.hash.mockResolvedValueOnce('hashed_password');
      User.create.mockResolvedValueOnce({ id: 'uuid-2', email: 'new@test.com', role: 'AUDIENCE' });
      jwt.sign.mockReturnValueOnce('mock_token');

      await authController.register(req, res);

      expect(bcrypt.hash).toHaveBeenCalledWith('password', 10);
      expect(User.create).toHaveBeenCalled();
      expect(jwt.sign).toHaveBeenCalled();
      expect(res.status).toHaveBeenCalledWith(201);
      expect(res.json).toHaveBeenCalledWith(expect.objectContaining({
        token: 'mock_token',
        user: expect.any(Object)
      }));
    });
  });

  describe('Login', () => {
    it('should return 401 if user not found', async () => {
      req.body = { email: 'wrong@test.com', password: 'password' };
      User.findOne.mockResolvedValueOnce(null);

      await authController.login(req, res);
      expect(res.status).toHaveBeenCalledWith(401);
    });

    it('should return 401 if password is wrong', async () => {
      req.body = { email: 'test@test.com', password: 'wrong' };
      User.findOne.mockResolvedValueOnce({ passwordHash: 'hash' });
      bcrypt.compare.mockResolvedValueOnce(false);

      await authController.login(req, res);
      expect(res.status).toHaveBeenCalledWith(401);
    });

    it('should return token on valid login', async () => {
      req.body = { email: 'test@test.com', password: 'password' };
      User.findOne.mockResolvedValueOnce({ id: 'uuid-1', passwordHash: 'hash', role: 'ADMIN' });
      bcrypt.compare.mockResolvedValueOnce(true);
      jwt.sign.mockReturnValueOnce('mock_token');

      await authController.login(req, res);
      expect(res.json).toHaveBeenCalledWith(expect.objectContaining({
        token: 'mock_token'
      }));
    });
  });
});
