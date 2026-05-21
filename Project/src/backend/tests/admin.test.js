/* eslint-env jest */
const adminController = require('../src/modules/admin/admin.controller');
const { Order, Concert, Ticket, User } = require('../src/models');

jest.mock('../src/models', () => ({
  sequelize: { fn: jest.fn(), col: jest.fn(), literal: jest.fn() },
  Order: {
    sum: jest.fn(),
    findAll: jest.fn(),
    count: jest.fn()
  },
  OrderItem: {
    findAll: jest.fn()
  },
  Concert: {
    count: jest.fn(),
    findByPk: jest.fn()
  },
  Ticket: {
    count: jest.fn()
  },
  User: {
    count: jest.fn(),
    findAndCountAll: jest.fn()
  },
  TicketType: {}
}));

describe('Admin Controller', () => {
  let req, res;

  beforeEach(() => {
    jest.clearAllMocks();
    req = { query: {}, params: {}, user: { id: 'admin-1' } };
    res = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn()
    };
  });

  describe('getDashboard', () => {
    it('should aggregate dashboard stats correctly', async () => {
      Order.sum.mockResolvedValueOnce(5000000);
      Ticket.count.mockResolvedValueOnce(100);
      Concert.count.mockResolvedValueOnce(5).mockResolvedValueOnce(3); // total, published
      User.count.mockResolvedValueOnce(200).mockResolvedValueOnce(190); // total, audience
      Order.findAll.mockResolvedValueOnce([]).mockResolvedValueOnce([]); // status group, recent orders

      await adminController.getDashboard(req, res);

      expect(Order.sum).toHaveBeenCalled();
      expect(res.json).toHaveBeenCalledWith(expect.objectContaining({
        overview: {
          totalRevenue: 5000000,
          totalTicketsSold: 100,
          totalConcerts: 5,
          publishedConcerts: 3,
          totalUsers: 200,
          audienceCount: 190
        }
      }));
    });
  });

  describe('listUsers', () => {
    it('should list users with pagination', async () => {
      User.findAndCountAll.mockResolvedValueOnce({ count: 10, rows: [{ id: 'u-1' }] });
      
      await adminController.listUsers(req, res);
      
      expect(User.findAndCountAll).toHaveBeenCalled();
      expect(res.json).toHaveBeenCalledWith(expect.objectContaining({
        users: [{ id: 'u-1' }],
        pagination: expect.any(Object)
      }));
    });
  });
});
