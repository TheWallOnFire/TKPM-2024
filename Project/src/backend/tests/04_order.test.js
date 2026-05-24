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
      decrement: jest.fn(),
      increment: jest.fn()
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
    incrby: jest.fn(),
    eval: jest.fn()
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
    req = { body: {}, query: {}, user: { id: 'user-1' }, app: { get: jest.fn() } };
    res = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn()
    };
  });

  describe('createOrder', () => {
    it('should return 400 if idempotencyKey is missing', async () => {
      req.body = { concertId: 'c0000000-0000-0000-0000-000000000001', items: [{ ticketTypeId: 'c1000000-0000-0000-0000-000000000001', quantity: 2 }] };
      await orderController.createOrder(req, res);
      expect(res.status).toHaveBeenCalledWith(400);
    });

    it('should return existing order if idempotencyKey matches', async () => {
      req.body = { concertId: 'c0000000-0000-0000-0000-000000000001', items: [{ ticketTypeId: 'c1000000-0000-0000-0000-000000000001', quantity: 1 }], idempotencyKey: 'key-1' };
      Order.findOne.mockResolvedValueOnce({ id: 'old-order' });

      await orderController.createOrder(req, res);
      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith(expect.objectContaining({
        message: expect.stringContaining('idempotent')
      }));
    });

    it('should fail if quantity is less than 1', async () => {
      req.body = { concertId: 'c0000000-0000-0000-0000-000000000001', items: [{ ticketTypeId: 'c1000000-0000-0000-0000-000000000001', quantity: 0 }], idempotencyKey: 'key-1' };
      Order.findOne.mockResolvedValueOnce(null);
      Concert.findByPk.mockResolvedValueOnce({ id: 'c0000000-0000-0000-0000-000000000001', status: 'PUBLISHED', saleStartDate: '2020-01-01' });
      
      await orderController.createOrder(req, res);
      
      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ error: expect.stringContaining('quantity >= 1') }));
    });

    it('should fail if user exceeds maxPerUser limit', async () => {
      req.body = { concertId: 'c0000000-0000-0000-0000-000000000001', items: [{ ticketTypeId: 'c1000000-0000-0000-0000-000000000001', quantity: 5 }], idempotencyKey: 'key-1' };
      Order.findOne.mockResolvedValueOnce(null);
      Concert.findByPk.mockResolvedValueOnce({ id: 'c0000000-0000-0000-0000-000000000001', status: 'PUBLISHED', saleStartDate: '2020-01-01' });
      TicketType.findOne.mockResolvedValueOnce({ id: 'c1000000-0000-0000-0000-000000000001', maxPerUser: 4, price: 100 });
      OrderItem.sum.mockResolvedValueOnce(0);
      
      redis.exists.mockResolvedValueOnce(1);
      redis.eval.mockResolvedValueOnce(-2); // returns -2 from Lua (max limit exceeded)

      await orderController.createOrder(req, res);
      
      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ error: expect.stringContaining('vượt giới hạn') }));
    });

    it('should fail if redis stock drops below zero', async () => {
      req.body = { concertId: 'c0000000-0000-0000-0000-000000000001', items: [{ ticketTypeId: 'c1000000-0000-0000-0000-000000000001', quantity: 5 }], idempotencyKey: 'key-1' };
      Order.findOne.mockResolvedValueOnce(null);
      Concert.findByPk.mockResolvedValueOnce({ id: 'c0000000-0000-0000-0000-000000000001', status: 'PUBLISHED', saleStartDate: '2020-01-01' });
      TicketType.findOne.mockResolvedValueOnce({ id: 'c1000000-0000-0000-0000-000000000001', maxPerUser: 10, price: 100 });
      OrderItem.sum.mockResolvedValueOnce(0); // already bought 0
      
      redis.exists.mockResolvedValueOnce(1);
      redis.eval.mockResolvedValueOnce(-1); // returns -1 from Lua

      await orderController.createOrder(req, res);
      
      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ error: expect.stringContaining('đã hết') }));
    });

    it('should create order and add to expiry queue', async () => {
      req.body = { concertId: 'c0000000-0000-0000-0000-000000000001', items: [{ ticketTypeId: 'c1000000-0000-0000-0000-000000000001', quantity: 2 }], idempotencyKey: 'key-1' };
      Order.findOne.mockResolvedValueOnce(null);
      Concert.findByPk.mockResolvedValueOnce({ id: 'c0000000-0000-0000-0000-000000000001', status: 'PUBLISHED', saleStartDate: '2020-01-01' });
      TicketType.findOne.mockResolvedValueOnce({ id: 'c1000000-0000-0000-0000-000000000001', maxPerUser: 4, price: 100 });
      OrderItem.sum.mockResolvedValueOnce(1); // bought 1 before
      
      redis.exists.mockResolvedValueOnce(1);
      redis.eval.mockResolvedValueOnce(1); // Success from Lua

      Order.create.mockResolvedValueOnce({ id: 'new-order' });
      Order.findByPk.mockResolvedValueOnce({ id: 'new-order' });

      await orderController.createOrder(req, res);

      expect(Order.create).toHaveBeenCalled();
      expect(OrderItem.create).toHaveBeenCalled();
      expect(orderExpiryQueue.add).toHaveBeenCalled();
      expect(res.status).toHaveBeenCalledWith(201);
    });
  });

  describe('cancelOrder Workflow', () => {
    it('should return 404 if order not found', async () => {
      req.params = { id: 'e0000000-0000-0000-0000-000000000001' };
      Order.findOne.mockResolvedValueOnce(null);

      await orderController.cancelOrder(req, res);
      expect(res.status).toHaveBeenCalledWith(404);
    });

    it('should return 400 if order is not PENDING', async () => {
      req.params = { id: 'e0000000-0000-0000-0000-000000000001' };
      Order.findOne.mockResolvedValueOnce({ status: 'PAID' });

      await orderController.cancelOrder(req, res);
      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith(expect.objectContaining({
        error: expect.stringContaining('không thể hủy')
      }));
    });

    it('should successfully cancel PENDING order and restore stock to DB and Redis', async () => {
      req.params = { id: 'e0000000-0000-0000-0000-000000000001' };
      const mockOrder = {
        id: 'e0000000-0000-0000-0000-000000000001',
        userId: 'd0000000-0000-0000-0000-000000000001',
        concertId: 'c0000000-0000-0000-0000-000000000001',
        status: 'PENDING',
        items: [
          { ticketTypeId: 'c1000000-0000-0000-0000-000000000001', quantity: 2 },
          { ticketTypeId: 'tt-2', quantity: 1 }
        ],
        save: jest.fn()
      };
      Order.findOne.mockResolvedValueOnce(mockOrder);

      await orderController.cancelOrder(req, res);

      // Verify status changed
      expect(mockOrder.status).toBe('CANCELLED');
      expect(mockOrder.save).toHaveBeenCalled();

      // Verify DB increment called for each item
      expect(TicketType.increment).toHaveBeenCalledTimes(2);
      expect(TicketType.increment).toHaveBeenCalledWith('remainingQuantity', expect.objectContaining({ by: 2 }));
      expect(TicketType.increment).toHaveBeenCalledWith('remainingQuantity', expect.objectContaining({ by: 1 }));

      // Verify Redis incrby (stock) and decrby (user limit) called for each item
      expect(redis.incrby).toHaveBeenCalledTimes(2);
      expect(redis.decrby).toHaveBeenCalledTimes(2);

      // Verify cache cleared
      expect(require('../src/config/redis').deleteCache).toHaveBeenCalledWith('concerts:detail:c0000000-0000-0000-0000-000000000001');
      
      expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ message: expect.stringContaining('thành công') }));
    });
  });

  describe('listOrders', () => {
    it('should return orders with pagination', async () => {
      Order.findAndCountAll.mockResolvedValueOnce({
        count: 5,
        rows: [{ id: 'e0000000-0000-0000-0000-000000000001' }]
      });

      await orderController.listOrders(req, res);

      expect(Order.findAndCountAll).toHaveBeenCalledWith(expect.objectContaining({
        where: { userId: 'user-1' }
      }));
      expect(res.json).toHaveBeenCalledWith(expect.objectContaining({
        orders: [{ id: 'e0000000-0000-0000-0000-000000000001' }],
        pagination: expect.any(Object)
      }));
    });
  });

  describe('getOrder', () => {
    it('should return 404 if order not found or not owned by user', async () => {
      req.params = { id: '00000000-0000-0000-0000-000000000000' };
      Order.findOne.mockResolvedValueOnce(null);

      await orderController.getOrder(req, res);
      expect(res.status).toHaveBeenCalledWith(404);
    });

    it('should return order details if found and owned', async () => {
      req.params = { id: 'e0000000-0000-0000-0000-000000000001' };
      Order.findOne.mockResolvedValueOnce({ id: 'e0000000-0000-0000-0000-000000000001', userId: 'user-1' });

      await orderController.getOrder(req, res);
      
      expect(Order.findOne).toHaveBeenCalledWith(expect.objectContaining({
        where: { id: 'e0000000-0000-0000-0000-000000000001', userId: 'user-1' }
      }));
      expect(res.json).toHaveBeenCalledWith(expect.objectContaining({
        order: expect.objectContaining({ id: 'e0000000-0000-0000-0000-000000000001' })
      }));
    });
  });
});
