/* eslint-env jest */
const orderController = require('../src/modules/order/order.controller');
const { Order, OrderItem, TicketType, Concert } = require('../src/models');
const { redis } = require('../src/config/redis');
const { orderExpiryQueue } = require('../src/config/queue');

jest.mock('../src/models', () => {
  const mockTransaction = { commit: jest.fn(), rollback: jest.fn() };
  return {
    sequelize: { transaction: jest.fn(() => mockTransaction) },
    Order: {
      findOne: jest.fn(),
      create: jest.fn(),
      findByPk: jest.fn(),
      findAndCountAll: jest.fn()
    },
    OrderItem: {
      sum: jest.fn(),
      create: jest.fn()
    },
    TicketType: {
      findOne: jest.fn(),
      findByPk: jest.fn(),
      decrement: jest.fn()
    },
    Concert: {
      findByPk: jest.fn()
    },
    Ticket: {}
  };
});

jest.mock('../src/config/redis', () => ({
  redis: {
    exists: jest.fn(),
    set: jest.fn(),
    decrby: jest.fn(),
    incrby: jest.fn()
  },
  deleteCache: jest.fn(),
  deleteCachePattern: jest.fn()
}));

jest.mock('../src/config/queue', () => ({
  orderExpiryQueue: { add: jest.fn() }
}));

describe('Order Controller', () => {
  let req, res;

  beforeEach(() => {
    jest.clearAllMocks();
    req = { body: {}, user: { id: 'user-1' }, app: { get: jest.fn() } };
    res = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn()
    };
  });

  describe('createOrder', () => {
    it('should return 400 if idempotencyKey is missing', async () => {
      req.body = { concertId: 'c-1', items: [{ ticketTypeId: 'tt-1', quantity: 2 }] };
      await orderController.createOrder(req, res);
      expect(res.status).toHaveBeenCalledWith(400);
    });

    it('should return existing order if idempotencyKey matches', async () => {
      req.body = { concertId: 'c-1', items: [{ ticketTypeId: 'tt-1', quantity: 1 }], idempotencyKey: 'key-1' };
      Order.findOne.mockResolvedValueOnce({ id: 'old-order' });

      await orderController.createOrder(req, res);
      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith(expect.objectContaining({
        message: expect.stringContaining('idempotent')
      }));
    });

    it('should fail if redis stock drops below zero', async () => {
      req.body = { concertId: 'c-1', items: [{ ticketTypeId: 'tt-1', quantity: 5 }], idempotencyKey: 'key-1' };
      Order.findOne.mockResolvedValueOnce(null);
      Concert.findByPk.mockResolvedValueOnce({ id: 'c-1', status: 'PUBLISHED', saleStartDate: '2020-01-01' });
      TicketType.findOne.mockResolvedValueOnce({ id: 'tt-1', maxPerUser: 10, price: 100 });
      OrderItem.sum.mockResolvedValueOnce(0); // already bought 0
      
      redis.exists.mockResolvedValueOnce(1);
      redis.decrby.mockResolvedValueOnce(-1); // dropped below zero

      await orderController.createOrder(req, res);
      
      // Should revert redis
      expect(redis.incrby).toHaveBeenCalledWith(expect.any(String), 5);
      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ error: expect.stringContaining('đã hết') }));
    });

    it('should create order and add to expiry queue', async () => {
      req.body = { concertId: 'c-1', items: [{ ticketTypeId: 'tt-1', quantity: 2 }], idempotencyKey: 'key-1' };
      Order.findOne.mockResolvedValueOnce(null).mockResolvedValueOnce({ id: 'new-order' });
      Concert.findByPk.mockResolvedValueOnce({ id: 'c-1', status: 'PUBLISHED', saleStartDate: '2020-01-01' });
      TicketType.findOne.mockResolvedValueOnce({ id: 'tt-1', maxPerUser: 4, price: 100 });
      OrderItem.sum.mockResolvedValueOnce(1); // bought 1 before
      
      redis.exists.mockResolvedValueOnce(1);
      redis.decrby.mockResolvedValueOnce(10); // still have stock

      Order.create.mockResolvedValueOnce({ id: 'new-order' });
      Order.findByPk.mockResolvedValueOnce({ id: 'new-order' });

      await orderController.createOrder(req, res);

      expect(Order.create).toHaveBeenCalled();
      expect(OrderItem.create).toHaveBeenCalled();
      expect(orderExpiryQueue.add).toHaveBeenCalled();
      expect(res.status).toHaveBeenCalledWith(201);
    });
  });
});
