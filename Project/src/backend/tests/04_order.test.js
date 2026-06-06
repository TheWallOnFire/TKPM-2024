/* eslint-env jest */
const orderController = require('../src/modules/order/order.controller');
const { Order, OrderItem, TicketType, Concert } = require('../src/models');
const { redis } = require('../src/config/redis');
const { orderExpiryQueue } = require('../src/config/queue');
const { createPaymentLink } = require('../src/services/paymentService');

jest.mock('../src/services/paymentService', () => ({
  createPaymentLink: jest.fn()
}));

jest.mock('../src/config/prisma', () => ({
  orders: {
    count: jest.fn(),
    findMany: jest.fn()
  }
}));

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
    get: jest.fn(),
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
    it('should return 400 if idempotencyKey is f0000000-0000-0000-0000-00000000000f', async () => {
      req.body = { concertId: 'c0000000-0000-0000-0000-000000000001', items: [{ ticketTypeId: 'tt-1', quantity: 2 }] };
      await orderController.createOrder(req, res);
      expect(res.status).toHaveBeenCalledWith(400);
    });

    it('should return existing order if idempotencyKey matches', async () => {
      req.body = { concertId: 'c0000000-0000-0000-0000-000000000001', items: [{ ticketTypeId: 'tt-1', quantity: 1 }], idempotencyKey: 'key-1' };
      Order.findOne.mockResolvedValueOnce({ id: 'old-order' });

      await orderController.createOrder(req, res);
      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith(expect.objectContaining({
        message: expect.stringContaining('idempotent')
      }));
    });

    it('should fail if quantity is less than 1', async () => {
      req.body = { concertId: 'c0000000-0000-0000-0000-000000000001', items: [{ ticketTypeId: 'tt-1', quantity: 0 }], idempotencyKey: 'key-1' };
      Order.findOne.mockResolvedValueOnce(null);
      Concert.findByPk.mockResolvedValueOnce({ id: 'c0000000-0000-0000-0000-000000000001', status: 'PUBLISHED', saleStartDate: '2020-01-01' });
      TicketType.findOne.mockResolvedValueOnce({ id: 'tt-1', maxPerUser: 4, price: 100 });

      await orderController.createOrder(req, res);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ error: expect.stringContaining('quantity >= 1') }));
    });

    it('should fail if user exceeds maxPerUser limit', async () => {
      req.body = { concertId: 'c0000000-0000-0000-0000-000000000001', items: [{ ticketTypeId: 'tt-1', quantity: 5 }], idempotencyKey: 'key-1' };
      Order.findOne.mockResolvedValueOnce(null);
      Concert.findByPk.mockResolvedValueOnce({ id: 'c0000000-0000-0000-0000-000000000001', status: 'PUBLISHED', saleStartDate: '2020-01-01' });
      TicketType.findOne.mockResolvedValueOnce({ id: 'tt-1', maxPerUser: 4, price: 100 });
      OrderItem.sum.mockResolvedValueOnce(0);

      redis.exists.mockResolvedValueOnce(1);
      redis.eval.mockResolvedValueOnce(-2); // returns -2 from Lua (max limit exceeded)

      await orderController.createOrder(req, res);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ error: expect.stringContaining('vượt giới hạn') }));
    });

    it('should fail if redis stock drops below zero', async () => {
      req.body = { concertId: 'c0000000-0000-0000-0000-000000000001', items: [{ ticketTypeId: 'tt-1', quantity: 5 }], idempotencyKey: 'key-1' };
      Order.findOne.mockResolvedValueOnce(null);
      Concert.findByPk.mockResolvedValueOnce({ id: 'c0000000-0000-0000-0000-000000000001', status: 'PUBLISHED', saleStartDate: '2020-01-01' });
      TicketType.findOne.mockResolvedValueOnce({ id: 'tt-1', maxPerUser: 10, price: 100 });
      OrderItem.sum.mockResolvedValueOnce(0); // already bought 0

      redis.exists.mockResolvedValueOnce(1);
      redis.eval.mockResolvedValueOnce(-1); // returns -1 from Lua

      await orderController.createOrder(req, res);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ error: expect.stringContaining('đã hết') }));
    });

    it('should create order and add to expiry queue', async () => {
      req.body = { concertId: 'c0000000-0000-0000-0000-000000000001', items: [{ ticketTypeId: 'tt-1', quantity: 2 }], idempotencyKey: 'key-1' };
      Order.findOne.mockResolvedValueOnce(null);
      Concert.findByPk.mockResolvedValueOnce({ id: 'c0000000-0000-0000-0000-000000000001', status: 'PUBLISHED', saleStartDate: '2020-01-01' });
      TicketType.findOne.mockResolvedValueOnce({ id: 'tt-1', maxPerUser: 4, price: 100 });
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

    it('should return 400 if concertId or items are f0000000-0000-0000-0000-00000000000f', async () => {
      req.body = { idempotencyKey: 'key-1' }; // f0000000-0000-0000-0000-00000000000f concertId and items
      await orderController.createOrder(req, res);
      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ error: expect.stringContaining('Thiếu thông tin') }));
    });

    it('should handle idempotency check error gracefully', async () => {
      req.body = { concertId: 'c0000000-0000-0000-0000-000000000001', items: [{ ticketTypeId: 'c1000000-0000-0000-0000-000000000001', quantity: 1 }], idempotencyKey: 'key-err' };
      Order.findOne.mockRejectedValueOnce(new Error('DB Error'));
      Concert.findByPk.mockResolvedValueOnce({ id: 'c0000000-0000-0000-0000-000000000001', status: 'PUBLISHED', saleStartDate: '2020-01-01' });
      TicketType.findOne.mockResolvedValueOnce({ id: 'c1000000-0000-0000-0000-000000000001', maxPerUser: 4, price: 100 });
      redis.exists.mockResolvedValueOnce(1);
      redis.eval.mockResolvedValueOnce(1);
      Order.create.mockResolvedValueOnce({ id: 'new-order2' });
      Order.findByPk.mockResolvedValueOnce({ id: 'new-order2' });

      await orderController.createOrder(req, res);
      expect(res.status).toHaveBeenCalledWith(201);
    });

    it('should return 400 if concert is not PUBLISHED', async () => {
      req.body = { concertId: 'c0000000-0000-0000-0000-000000000001', items: [{ ticketTypeId: 'c1000000-0000-0000-0000-000000000001', quantity: 1 }], idempotencyKey: 'key-1' };
      Order.findOne.mockResolvedValueOnce(null);
      Concert.findByPk.mockResolvedValueOnce({ id: 'c0000000-0000-0000-0000-000000000001', status: 'DRAFT' });

      await orderController.createOrder(req, res);
      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ error: expect.stringContaining('chưa mở bán') }));
    });

    it('should return 400 if concert sale has not started', async () => {
      req.body = { concertId: 'c0000000-0000-0000-0000-000000000001', items: [{ ticketTypeId: 'c1000000-0000-0000-0000-000000000001', quantity: 1 }], idempotencyKey: 'key-1' };
      Order.findOne.mockResolvedValueOnce(null);
      Concert.findByPk.mockResolvedValueOnce({ id: 'c0000000-0000-0000-0000-000000000001', status: 'PUBLISHED', saleStartDate: '2099-01-01' });

      await orderController.createOrder(req, res);
      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ error: expect.stringContaining('chưa mở bán vé') }));
    });

    it('should return 404 if ticketType is not found', async () => {
      req.body = { concertId: 'c0000000-0000-0000-0000-000000000001', items: [{ ticketTypeId: 'f0000000-0000-0000-0000-00000000000f-tt', quantity: 1 }], idempotencyKey: 'key-1' };
      Order.findOne.mockResolvedValueOnce(null);
      Concert.findByPk.mockResolvedValueOnce({ id: 'c0000000-0000-0000-0000-000000000001', status: 'PUBLISHED', saleStartDate: '2020-01-01' });
      TicketType.findOne.mockResolvedValueOnce(null);

      await orderController.createOrder(req, res);
      expect(res.status).toHaveBeenCalledWith(404);
      expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ error: expect.stringContaining('không tồn tại') }));
    });

    it('should initialize userLimitKey if it does not exist', async () => {
      req.body = { concertId: 'c0000000-0000-0000-0000-000000000001', items: [{ ticketTypeId: 'c1000000-0000-0000-0000-000000000001', quantity: 1 }], idempotencyKey: 'key-1' };
      Order.findOne.mockResolvedValueOnce(null);
      Concert.findByPk.mockResolvedValueOnce({ id: 'c0000000-0000-0000-0000-000000000001', status: 'PUBLISHED', saleStartDate: '2020-01-01' });
      TicketType.findOne.mockResolvedValueOnce({ id: 'c1000000-0000-0000-0000-000000000001', maxPerUser: 4, price: 100 });

      redis.exists.mockResolvedValueOnce(0); // false, doesn't exist
      OrderItem.sum.mockResolvedValueOnce(0); // sum existing
      redis.eval.mockResolvedValueOnce(1); // Lua success
      Order.create.mockResolvedValueOnce({ id: 'new-order3' });
      Order.findByPk.mockResolvedValueOnce({ id: 'new-order3' });

      await orderController.createOrder(req, res);
      expect(redis.set).toHaveBeenCalledWith('user:user-1:concert:c0000000-0000-0000-0000-000000000001:ticket:c1000000-0000-0000-0000-000000000001:purchased', 0);
      expect(res.status).toHaveBeenCalledWith(201);
    });



    it('should rollback Redis user limit if database creation fails', async () => {
      req.body = { concertId: 'c0000000-0000-0000-0000-000000000001', items: [{ ticketTypeId: 'c1000000-0000-0000-0000-000000000001', quantity: 1 }], idempotencyKey: 'key-3' };
      Order.findOne.mockResolvedValueOnce(null);
      Concert.findByPk.mockResolvedValueOnce({ status: 'PUBLISHED', saleStartDate: '2020-01-01' });
      TicketType.findOne.mockResolvedValueOnce({ id: 'c1000000-0000-0000-0000-000000000001', maxPerUser: 5, price: 100 });
      redis.exists.mockResolvedValueOnce(1);
      redis.eval.mockResolvedValueOnce(1); // Lua success

      Order.create.mockRejectedValueOnce(new Error('DB Create Error'));

      await orderController.createOrder(req, res);
      expect(redis.decrby).toHaveBeenCalledWith('user:user-1:concert:c0000000-0000-0000-0000-000000000001:ticket:c1000000-0000-0000-0000-000000000001:purchased', 1);
      expect(redis.incrby).toHaveBeenCalledWith('concert:c0000000-0000-0000-0000-000000000001:ticket:c1000000-0000-0000-0000-000000000001:stock', 1);
      expect(res.status).toHaveBeenCalledWith(500);
    });

    it('should return 500 and rollback transaction on generic error', async () => {
      req.body = { concertId: 'c0000000-0000-0000-0000-000000000001', items: [{ ticketTypeId: 'c1000000-0000-0000-0000-000000000001', quantity: 1 }], idempotencyKey: 'key-1' };
      Order.findOne.mockResolvedValueOnce(null);
      Concert.findByPk.mockResolvedValueOnce({ id: 'c0000000-0000-0000-0000-000000000001', status: 'PUBLISHED', saleStartDate: '2020-01-01' });
      TicketType.findOne.mockRejectedValueOnce(new Error('Internal DB Error'));

      await orderController.createOrder(req, res);
      expect(res.status).toHaveBeenCalledWith(500);
      expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ error: 'Lỗi server khi tạo đơn hàng.' }));
    });
  });

  describe('Create Order', () => {
    it('should return 400 if quantity is zero or negative', async () => {
      req.body = { idempotencyKey: 'key-1', concertId: 'c0000000-0000-0000-0000-000000000001', items: [{ ticketTypeId: 't0000000-0000-0000-0000-000000000001', quantity: -5 }] };
      Concert.findByPk.mockResolvedValueOnce({ id: 'c1', status: 'PUBLISHED', saleStartDate: new Date(Date.now() - 10000) });
      TicketType.findOne.mockResolvedValueOnce({ id: 't0000000-0000-0000-0000-000000000001', maxPerUser: 4, price: 100 });
      await orderController.createOrder(req, res);
      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ error: expect.stringContaining('Mỗi item cần có ticketTypeId và quantity >= 1') }));
    });

    it('should return 400 if concert status is CANCELLED', async () => {
      req.body = { idempotencyKey: 'key-1', concertId: 'c0000000-0000-0000-0000-000000000001', items: [{ ticketTypeId: 't0000000-0000-0000-0000-000000000001', quantity: 2 }] };
      Concert.findByPk.mockResolvedValueOnce({ id: 'c1', status: 'CANCELLED', saleStartDate: new Date(Date.now() - 10000) });
      await orderController.createOrder(req, res);
      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ error: expect.stringContaining('chưa mở bán') }));
    });

    it('should return 400 if ordering more tickets than maxPerUser allows', async () => {
      req.body = { idempotencyKey: 'key-1', concertId: 'c0000000-0000-0000-0000-000000000001', items: [{ ticketTypeId: 't0000000-0000-0000-0000-000000000001', quantity: 10 }] };
      Concert.findByPk.mockResolvedValueOnce({ id: 'c1', status: 'PUBLISHED', saleStartDate: new Date(Date.now() - 10000) });
      TicketType.findOne.mockResolvedValueOnce({ id: 't0000000-0000-0000-0000-000000000001', maxPerUser: 4, price: 100000 });
      redis.exists.mockResolvedValueOnce(0);
      OrderItem.sum.mockResolvedValueOnce(0);
      redis.get.mockResolvedValueOnce(0);
      redis.eval.mockResolvedValueOnce(-2); // -2 means maxPerUser exceeded in Lua

      await orderController.createOrder(req, res);
      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ error: expect.stringContaining('giới hạn tối đa') }));
    });

    it('should return 400 if payload is missing', async () => {
      req.params = { id: 'invalid-id' };
      await orderController.payOrder(req, res);
      expect(res.status).toHaveBeenCalledWith(400);
    });
  });

  describe('payOrder', () => {
    it('should return 400 if ID is invalid', async () => {
      req.params = { id: 'invalid-id' };
      await orderController.payOrder(req, res);
      expect(res.status).toHaveBeenCalledWith(400);
    });

    it('should return 404 if order not found', async () => {
      req.params = { id: '00000000-0000-0000-0000-000000000000' };
      Order.findOne.mockResolvedValueOnce(null);
      await orderController.payOrder(req, res);
      expect(res.status).toHaveBeenCalledWith(404);
    });

    it('should return 400 if order is not PENDING', async () => {
      req.params = { id: '00000000-0000-0000-0000-000000000000' };
      Order.findOne.mockResolvedValueOnce({ id: '00000000-0000-0000-0000-000000000000', status: 'PAID' });
      await orderController.payOrder(req, res);
      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ error: expect.stringContaining('không thể thanh toán') }));
    });

    it('should call paymentService and return 200', async () => {
      req.params = { id: '00000000-0000-0000-0000-000000000000' };
      Order.findOne.mockResolvedValueOnce({ id: '00000000-0000-0000-0000-000000000000', status: 'PENDING', totalAmount: 1000 });
      createPaymentLink.mockResolvedValueOnce({ url: 'http://pay.link' });

      await orderController.payOrder(req, res);

      expect(createPaymentLink).toHaveBeenCalledWith('00000000-0000-0000-0000-000000000000', 1000);
      expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ payment: { url: 'http://pay.link' } }));
    });

    it('should return 500 on server error', async () => {
      req.params = { id: '00000000-0000-0000-0000-000000000000' };
      Order.findOne.mockRejectedValueOnce(new Error('DB error'));
      await orderController.payOrder(req, res);
      expect(res.status).toHaveBeenCalledWith(500);
    });
  });

  describe('cancelOrder Workflow', () => {
    it('should return 404 if order not found', async () => {
      req.params = { id: 'b0000000-0000-0000-0000-000000000001' };
      Order.findOne.mockResolvedValueOnce(null);

      await orderController.cancelOrder(req, res);
      expect(res.status).toHaveBeenCalledWith(404);
    });

    it('should return 400 if ID is invalid', async () => {
      req.params = { id: 'invalid' };
      await orderController.cancelOrder(req, res);
      expect(res.status).toHaveBeenCalledWith(400);
    });

    it('should return 500 and rollback transaction on error', async () => {
      req.params = { id: 'e0000000-0000-0000-0000-000000000001' };
      Order.findOne.mockRejectedValueOnce(new Error('DB Error'));
      await orderController.cancelOrder(req, res);
      expect(res.status).toHaveBeenCalledWith(500);
    });

    it('should return 400 if order is not PENDING', async () => {
      req.params = { id: 'b0000000-0000-0000-0000-000000000001' };
      Order.findOne.mockResolvedValueOnce({ status: 'PAID' });

      await orderController.cancelOrder(req, res);
      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith(expect.objectContaining({
        error: expect.stringContaining('không thể hủy')
      }));
    });

    it('should successfully cancel PENDING order and restore stock to DB and Redis', async () => {
      req.params = { id: 'b0000000-0000-0000-0000-000000000001' };
      const mockOrder = {
        id: 'b0000000-0000-0000-0000-000000000001',
        userId: 'a0000000-0000-0000-0000-000000000001',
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
    const prisma = require('../src/config/prisma');
    it('should return orders with pagination', async () => {
      prisma.orders.count.mockResolvedValueOnce(5);
      prisma.orders.findMany.mockResolvedValueOnce([
        {
          id: 'b0000000-0000-0000-0000-000000000001',
          user_id: 'user-1',
          order_items: [],
          transactions: []
        }
      ]);

      await orderController.listOrders(req, res);

      expect(prisma.orders.count).toHaveBeenCalled();
      expect(prisma.orders.findMany).toHaveBeenCalled();
      expect(res.json).toHaveBeenCalledWith(expect.objectContaining({
        orders: expect.any(Array),
        pagination: expect.any(Object)
      }));
    });

    it('should return 500 on server error', async () => {
      prisma.orders.count.mockRejectedValueOnce(new Error('DB Error'));
      await orderController.listOrders(req, res);
      expect(res.status).toHaveBeenCalledWith(500);
    });
  });

  describe('getOrder', () => {
    it('should return 404 if order not found or not owned by user', async () => {
      req.params = { id: 'f0000000-0000-0000-0000-00000000000f' };
      Order.findOne.mockResolvedValueOnce(null);

      await orderController.getOrder(req, res);
      expect(res.status).toHaveBeenCalledWith(404);
    });

    it('should return 400 if ID is invalid', async () => {
      req.params = { id: 'invalid-uuid' };
      await orderController.getOrder(req, res);
      expect(res.status).toHaveBeenCalledWith(400);
    });

    it('should return 500 on server error', async () => {
      req.params = { id: '00000000-0000-0000-0000-000000000000' };
      Order.findOne.mockRejectedValueOnce(new Error('DB error'));
      await orderController.getOrder(req, res);
      expect(res.status).toHaveBeenCalledWith(500);
    });

    it('should return order details if found and owned', async () => {
      req.params = { id: 'b0000000-0000-0000-0000-000000000001' };
      Order.findOne.mockResolvedValueOnce({ id: 'b0000000-0000-0000-0000-000000000001', userId: 'user-1' });

      await orderController.getOrder(req, res);

      expect(Order.findOne).toHaveBeenCalledWith(expect.objectContaining({
        where: { id: 'b0000000-0000-0000-0000-000000000001', userId: 'user-1' }
      }));
      expect(res.json).toHaveBeenCalledWith(expect.objectContaining({
        order: expect.objectContaining({ id: 'b0000000-0000-0000-0000-000000000001' })
      }));
    });
  });
});
