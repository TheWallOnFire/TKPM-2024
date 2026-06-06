/* eslint-env jest */
const adminController = require('../src/modules/admin/admin.controller');
const { Order, Concert, Ticket, User, EventMetric } = require('../src/models');

jest.mock('../src/services/admin.service', () => ({
  getConcertRevenueStats: jest.fn(),
  getRevenueTimelineStats: jest.fn()
}));

jest.mock('../src/models', () => ({
  sequelize: { fn: jest.fn(), col: jest.fn(), literal: jest.fn() },
  Order: {
    sum: jest.fn(),
    findAll: jest.fn(),
    count: jest.fn(),
    findAndCountAll: jest.fn(),
    findByPk: jest.fn()
  },
  OrderItem: {
    findAll: jest.fn(),
    sum: jest.fn()
  },
  Concert: {
    count: jest.fn(),
    findByPk: jest.fn(),
    findAll: jest.fn(),
    findOne: jest.fn()
  },
  Ticket: {
    count: jest.fn()
  },
  User: {
    count: jest.fn(),
    findAndCountAll: jest.fn(),
    findByPk: jest.fn(),
    findAll: jest.fn()
  },
  TicketType: {},
  Venue: {},
  EventMetric: { findOne: jest.fn() },
  Notification: { create: jest.fn() },
  UserProfile: {},
  Guest: {}
}));

jest.mock('../src/config/redis', () => ({
  redis: {
    set: jest.fn(),
    get: jest.fn()
  },
  deleteCache: jest.fn(),
  deleteCachePattern: jest.fn()
}));

describe('Admin Controller', () => {
  let req, res;

  beforeEach(() => {
    jest.clearAllMocks();
    req = { query: {}, params: {}, user: { id: 'admin-1', role: 'ADMIN' } };
    res = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn()
    };
  });

  describe('getDashboard', () => {
    it('should aggregate dashboard stats correctly', async () => {
      Concert.findAll.mockResolvedValueOnce([]);
      Order.sum.mockResolvedValueOnce(5000000);
      Ticket.count.mockResolvedValueOnce(100);
      Concert.count.mockResolvedValueOnce(5).mockResolvedValueOnce(3); // total, published
      User.count.mockResolvedValueOnce(200).mockResolvedValueOnce(190); // total, audience
      EventMetric.findOne.mockResolvedValueOnce({ pageViews: 1000 });
      Order.findAll.mockResolvedValueOnce([]).mockResolvedValueOnce([]); // status group, recent orders

      await adminController.getDashboard(req, res);

      expect(Order.sum).toHaveBeenCalled();
      expect(res.json).toHaveBeenCalledWith(expect.objectContaining({
        overview: expect.objectContaining({
          totalRevenue: 5000000,
          totalTicketsSold: 100,
          totalConcerts: 5,
          publishedConcerts: 3,
          totalUsers: 200,
          audienceCount: 190
        })
      }));
    });

    it('should return 500 on database error', async () => {
      Concert.findAll.mockRejectedValueOnce(new Error('DB error'));
      await adminController.getDashboard(req, res);
      expect(res.status).toHaveBeenCalledWith(500);
    });
  });

  describe('listUsers', () => {
    it('should list users with pagination', async () => {
      User.findAndCountAll.mockResolvedValueOnce({ count: 10, rows: [{ id: 'a0000000-0000-0000-0000-000000000001', toJSON: () => ({ id: 'a0000000-0000-0000-0000-000000000001' }) }] });

      await adminController.listUsers(req, res);

      expect(User.findAndCountAll).toHaveBeenCalled();
      expect(res.json).toHaveBeenCalledWith(expect.objectContaining({
        users: [{ id: 'a0000000-0000-0000-0000-000000000001', fullName: null, phone: null }],
        pagination: expect.any(Object)
      }));
    });

    it('should list users with role filter', async () => {
      req.query = { page: 1, limit: 10, role: 'AUDIENCE' };
      User.findAndCountAll.mockResolvedValueOnce({ count: 5, rows: [{ id: 'a0000000-0000-0000-0000-000000000002', toJSON: () => ({ id: 'a0000000-0000-0000-0000-000000000002' }) }] });

      await adminController.listUsers(req, res);

      expect(User.findAndCountAll).toHaveBeenCalledWith(expect.objectContaining({
        where: { role: 'AUDIENCE' }
      }));
    });

    it('should return 500 on database error', async () => {
      User.findAndCountAll.mockRejectedValueOnce(new Error('DB Error'));
      await adminController.listUsers(req, res);
      expect(res.status).toHaveBeenCalledWith(500);
    });
  });

  describe('getConcertRevenue', () => {
    it('should return 400 if ID is invalid', async () => {
      req.params = { id: 'invalid-id' };
      await adminController.getConcertRevenue(req, res);
      expect(res.status).toHaveBeenCalledWith(400);
    });

    it('should calculate revenue breakdown correctly via adminService', async () => {
      req.params = { id: 'c0000000-0000-0000-0000-000000000001' };

      const adminService = require('../src/services/admin.service');
      const mockStats = { revenue: { total: 35000 } };
      adminService.getConcertRevenueStats.mockResolvedValueOnce(mockStats);

      await adminController.getConcertRevenue(req, res);

      expect(adminService.getConcertRevenueStats).toHaveBeenCalledWith('c0000000-0000-0000-0000-000000000001');
      expect(res.json).toHaveBeenCalledWith(mockStats);
    });

    it('should return 404 if concert not found', async () => {
      req.params = { id: 'c0000000-0000-0000-0000-000000000001' };

      const adminService = require('../src/services/admin.service');
      adminService.getConcertRevenueStats.mockRejectedValueOnce(new Error('Concert khong ton tai.'));

      await adminController.getConcertRevenue(req, res);
      expect(res.status).toHaveBeenCalledWith(404);
    });

    it('should return 500 on database error', async () => {
      req.params = { id: 'c0000000-0000-0000-0000-000000000001' };

      const adminService = require('../src/services/admin.service');
      adminService.getConcertRevenueStats.mockRejectedValueOnce(new Error('DB Error'));

      await adminController.getConcertRevenue(req, res);
      expect(res.status).toHaveBeenCalledWith(500);
    });
  });

  describe('getRevenueTimeline', () => {
    it('should return timeline stats correctly via adminService', async () => {
      req.query = { days: '7' };

      const adminService = require('../src/services/admin.service');
      const mockStats = { summary: { totalRevenue: 1000 } };
      adminService.getRevenueTimelineStats.mockResolvedValueOnce(mockStats);

      await adminController.getRevenueTimeline(req, res);

      expect(adminService.getRevenueTimelineStats).toHaveBeenCalledWith(7, {});
      expect(res.json).toHaveBeenCalledWith(mockStats);
    });

    it('should default to 30 days if not provided', async () => {
      req.query = {};

      const adminService = require('../src/services/admin.service');
      adminService.getRevenueTimelineStats.mockResolvedValueOnce({});

      await adminController.getRevenueTimeline(req, res);

      expect(adminService.getRevenueTimelineStats).toHaveBeenCalledWith(30, {});
      expect(res.json).toHaveBeenCalled();
    });

    it('should return 500 on error', async () => {
      req.query = {};

      const adminService = require('../src/services/admin.service');
      adminService.getRevenueTimelineStats.mockRejectedValueOnce(new Error('DB Error'));

      await adminController.getRevenueTimeline(req, res);
      expect(res.status).toHaveBeenCalledWith(500);
    });
  });

  describe('updateUserRole', () => {
    it('should return 400 for invalid role', async () => {
      req.params = { id: 'a0000000-0000-0000-0000-000000000001' };
      req.body = { role: 'INVALID_ROLE' };
      await adminController.updateUserRole(req, res);
      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ error: 'Invalid role.' }));
    });

    it('should return 400 if user ID is invalid', async () => {
      req.params = { id: 'invalid-id' };
      req.body = { role: 'CHECKER' };
      await adminController.updateUserRole(req, res);
      expect(res.status).toHaveBeenCalledWith(400);
    });

    it('should return 404 if user not found', async () => {
      req.params = { id: 'f0000000-0000-0000-0000-00000000000f' };
      req.body = { role: 'CHECKER' };
      User.findByPk = jest.fn().mockResolvedValueOnce(null);
      await adminController.updateUserRole(req, res);
      expect(res.status).toHaveBeenCalledWith(404);
    });

    it('should update user role successfully', async () => {
      req.params = { id: 'a0000000-0000-0000-0000-000000000001' };
      req.body = { role: 'CHECKER' };
      const mockUser = { id: 'a0000000-0000-0000-0000-000000000001', email: 'test@test.com', role: 'AUDIENCE', save: jest.fn() };
      User.findByPk = jest.fn().mockResolvedValueOnce(mockUser);

      await adminController.updateUserRole(req, res);

      expect(mockUser.role).toBe('CHECKER');
      expect(mockUser.save).toHaveBeenCalled();
      expect(res.json).toHaveBeenCalledWith(expect.objectContaining({
        message: 'Role updated successfully.'
      }));
    });

    it('should return 500 on database error', async () => {
      req.params = { id: 'd0000000-0000-0000-0000-000000000001' };
      req.body = { role: 'CHECKER' };
      User.findByPk = jest.fn().mockRejectedValueOnce(new Error('DB Error'));
      await adminController.updateUserRole(req, res);
      expect(res.status).toHaveBeenCalledWith(500);
    });
  });

  describe('listOrders', () => {
    it('should list all orders with pagination', async () => {
      req.query = { page: 1, limit: 10 };
      Order.findAndCountAll = jest.fn().mockResolvedValueOnce({ count: 1, rows: [{ id: 'b0000000-0000-0000-0000-000000000001', toJSON: () => ({ id: 'b0000000-0000-0000-0000-000000000001' }) }] });

      await adminController.listOrders(req, res);

      expect(Order.findAndCountAll).toHaveBeenCalled();
      expect(res.json).toHaveBeenCalledWith(expect.objectContaining({
        orders: [{ id: 'b0000000-0000-0000-0000-000000000001' }],
        pagination: expect.any(Object)
      }));
    });

    it('should list orders with filters', async () => {
      req.query = { page: 1, limit: 10, status: 'PAID', concertId: 'c0000000-0000-0000-0000-000000000001' };
      Order.findAndCountAll = jest.fn().mockResolvedValueOnce({ count: 1, rows: [{ id: 'b0000000-0000-0000-0000-000000000002', toJSON: () => ({ id: 'b0000000-0000-0000-0000-000000000002' }) }] });

      await adminController.listOrders(req, res);

      expect(Order.findAndCountAll).toHaveBeenCalledWith(expect.objectContaining({
        where: { status: 'PAID', concertId: 'c0000000-0000-0000-0000-000000000001' }
      }));
    });

    it('should return 500 on database error', async () => {
      req.query = { page: 1, limit: 10 };
      Order.findAndCountAll = jest.fn().mockRejectedValueOnce(new Error('DB Error'));
      await adminController.listOrders(req, res);
      expect(res.status).toHaveBeenCalledWith(500);
    });
  });

  describe('getOrderDetails', () => {
    it('should return 400 if order ID is invalid', async () => {
      req.params = { id: 'invalid-id' };
      await adminController.getOrderDetails(req, res);
      expect(res.status).toHaveBeenCalledWith(400);
    });

    it('should return 404 if order not found', async () => {
      req.params = { id: 'f0000000-0000-0000-0000-00000000000f' };
      Order.findByPk = jest.fn().mockResolvedValueOnce(null);
      await adminController.getOrderDetails(req, res);
      expect(res.status).toHaveBeenCalledWith(404);
    });

    it('should return order details successfully', async () => {
      req.params = { id: 'b0000000-0000-0000-0000-000000000001' };
      const mockOrder = { id: 'b0000000-0000-0000-0000-000000000001', totalAmount: 1000, toJSON: () => ({ id: 'b0000000-0000-0000-0000-000000000001', totalAmount: 1000 }) };
      Order.findByPk = jest.fn().mockResolvedValueOnce(mockOrder);

      await adminController.getOrderDetails(req, res);

      expect(Order.findByPk).toHaveBeenCalled();
      expect(res.json).toHaveBeenCalledWith({ order: { id: 'b0000000-0000-0000-0000-000000000001', totalAmount: 1000 } });
    });

    it('should return 500 on database error', async () => {
      req.params = { id: 'e0000000-0000-0000-0000-000000000001' };
      Order.findByPk = jest.fn().mockRejectedValueOnce(new Error('DB Error'));
      await adminController.getOrderDetails(req, res);
      expect(res.status).toHaveBeenCalledWith(500);
    });
  });
});
