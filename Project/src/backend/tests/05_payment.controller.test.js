/* eslint-env jest */
const paymentController = require('../src/modules/payment/payment.controller');
const { Order, Ticket, Notification, TicketType, sequelize } = require('../src/models');
const { emailQueue } = require('../src/config/queue');

// Mock Sequelize Models & database
jest.mock('../src/models', () => {
  const mockTransaction = {
    commit: jest.fn(),
    rollback: jest.fn()
  };
  
  const mockOrder = {
    id: 'order-111',
    userId: 'user-222',
    concertId: 'concert-333',
    totalAmount: 1000000,
    status: 'PENDING',
    items: [
      { ticketTypeId: 'tt-444', quantity: 2 }
    ],
    save: jest.fn()
  };

  const mockUser = {
    id: 'user-222',
    fullName: 'Nguyen Van A',
    email: 'test@example.com'
  };

  const mockTicketType = {
    id: 'tt-444',
    remainingQuantity: 10
  };

  return {
    sequelize: {
      transaction: jest.fn(() => mockTransaction)
    },
    Order: {
      findByPk: jest.fn(() => mockOrder)
    },
    OrderItem: {},
    Ticket: {
      create: jest.fn(() => ({ id: 'ticket-999' }))
    },
    User: {
      findByPk: jest.fn(() => mockUser)
    },
    Notification: {
      create: jest.fn(() => ({ id: 'notification-888' }))
    },
    TicketType: {
      findByPk: jest.fn(() => mockTicketType),
      increment: jest.fn()
    }
  };
});

// Mock BullMQ Queue
jest.mock('../src/config/queue', () => ({
  emailQueue: {
    add: jest.fn()
  }
}));

// Mock Payment Service
jest.mock('../src/services/paymentService', () => ({
  createPaymentUrl: jest.fn()
}));

// Mock Redis
jest.mock('ioredis', () => {
  const mRedis = {
    incrby: jest.fn(),
    decrby: jest.fn(),
    on: jest.fn()
  };
  return jest.fn(() => mRedis);
});

describe('Payment Controller Webhook Processor', () => {
  let req, res;
  let mockTransaction;

  beforeEach(async () => {
    jest.clearAllMocks();
    mockTransaction = await sequelize.transaction();
    
    req = {
      body: {},
      app: {
        get: jest.fn(() => ({
          to: jest.fn(() => ({
            emit: jest.fn()
          }))
        }))
      }
    };
    
    res = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn()
    };
  });

  test('should return 400 when orderId or status is missing', async () => {
    req.body = { orderId: 'order-123' }; // status missing
    await paymentController.handleWebhook(req, res);
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ error: expect.any(String) }));
  });

  test('should process PAID status, save order, generate tickets, and send notification job', async () => {
    req.body = { orderId: 'order-111', status: 'PAID', paymentRef: 'MOCK-REF-777' };
    
    await paymentController.handleWebhook(req, res);

    const order = await Order.findByPk('order-111');
    expect(order.status).toBe('PAID');
    expect(order.paymentRef).toBe('MOCK-REF-777');
    expect(order.save).toHaveBeenCalled();
    
    // Check ticket creation (called twice since quantity is 2)
    expect(Ticket.create).toHaveBeenCalledTimes(2);
    
    // Check notification database registration
    expect(Notification.create).toHaveBeenCalledTimes(2);

    // Check email worker enqueueing
    expect(emailQueue.add).toHaveBeenCalledTimes(2);
    
    // Verify transaction committed
    expect(mockTransaction.commit).toHaveBeenCalled();
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ success: true }));
  });

  test('should not emit socket event if io is undefined', async () => {
    req.body = { orderId: 'order-111', status: 'PAID', paymentRef: 'MOCK-REF-777' };
    const order = await Order.findByPk('order-111');
    order.status = 'PENDING';
    req.app.get.mockReturnValueOnce(undefined);
    
    await paymentController.handleWebhook(req, res);
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ success: true }));
  });

  test('should skip ticket update emission if TicketType not found', async () => {
    req.body = { orderId: 'order-111', status: 'PAID', paymentRef: 'MOCK-REF-777' };
    const order = await Order.findByPk('order-111');
    order.status = 'PENDING';
    const { TicketType } = require('../src/models');
    // For items: loop runs twice
    TicketType.findByPk.mockResolvedValueOnce(null).mockResolvedValueOnce(null);
    
    await paymentController.handleWebhook(req, res);
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ success: true }));
  });

  test('should return 200 and message if order is already processed', async () => {
    req.body = { orderId: 'order-111', status: 'PAID', paymentRef: 'MOCK-REF-777' };
    const order = await Order.findByPk('order-111');
    order.status = 'PAID'; // Not pending
    
    await paymentController.handleWebhook(req, res);
    
    expect(mockTransaction.rollback).toHaveBeenCalled();
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ message: 'Order was already processed' }));
  });

  test('should process FAILED status, revert order status, and restore DB & Redis stock', async () => {
    req.body = { orderId: 'order-111', status: 'FAILED' };

    // Reset status of order mock for this test
    const order = await Order.findByPk('order-111');
    order.status = 'PENDING';

    await paymentController.handleWebhook(req, res);

    expect(order.status).toBe('FAILED');
    expect(order.save).toHaveBeenCalled();

    // Verify DB stock increment called
    expect(TicketType.increment).toHaveBeenCalledWith(
      { remainingQuantity: 2 },
      expect.objectContaining({ where: { id: 'tt-444' } })
    );

    const Redis = require('ioredis');
    const mRedis = new Redis();
    expect(mRedis.incrby).toHaveBeenCalled();
    expect(mRedis.decrby).toHaveBeenCalled();

    // Verify transaction committed
    expect(mockTransaction.commit).toHaveBeenCalled();
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ success: true }));
  });

  test('should return 400 if webhook payload is missing status or orderId', async () => {
    req.body = { orderId: 'order-111' }; // missing status
    await paymentController.handleWebhook(req, res);
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ error: expect.stringContaining('Missing') }));
  });

  test('should return 404 if webhook refers to a non-existent order', async () => {
    req.body = { orderId: 'fake-order', status: 'PAID' };
    Order.findByPk.mockResolvedValueOnce(null); // fake order not found
    
    await paymentController.handleWebhook(req, res);
    
    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ error: expect.stringContaining('not found') }));
  });

  test('should return 500 and rollback on database error', async () => {
    req.body = { orderId: 'order-111', status: 'PAID' };
    Order.findByPk.mockRejectedValueOnce(new Error('DB Error'));

    await paymentController.handleWebhook(req, res);
    expect(res.status).toHaveBeenCalledWith(500);
    expect(mockTransaction.rollback).toHaveBeenCalled();
  });

  test('should not rollback transaction if it is already finished on error', async () => {
    req.body = { orderId: 'order-111', status: 'PAID', paymentRef: 'MOCK-REF-777' };
    const order = await Order.findByPk('order-111');
    order.status = 'PENDING';
    
    // Trigger an error after transaction commit by mocking res.json to throw
    res.json.mockImplementationOnce(() => {
      mockTransaction.finished = 'commit';
      throw new Error('Post-commit error');
    });
    
    await paymentController.handleWebhook(req, res);
    expect(res.status).toHaveBeenCalledWith(500);
    // Since it was mocked to be "commit", rollback shouldn't be called in the catch block for this error
    expect(mockTransaction.rollback).not.toHaveBeenCalled();
  });
});

describe('Payment Controller - renderMockGateway', () => {
  let req, res;
  
  beforeEach(() => {
    req = { query: {} };
    res = {
      status: jest.fn().mockReturnThis(),
      send: jest.fn()
    };
  });

  test('should return 400 if token is missing', async () => {
    await paymentController.renderMockGateway(req, res);
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.send).toHaveBeenCalledWith('Missing token parameter');
  });

  test('should return 400 if token payload is invalid', async () => {
    req.query.token = 'invalid-base64-string';
    await paymentController.renderMockGateway(req, res);
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.send).toHaveBeenCalledWith('Invalid token payload');
  });

  test('should render HTML with orderId and totalAmount', async () => {
    const payload = JSON.stringify({ orderId: 'mock-order-123', totalAmount: 500000 });
    req.query.token = Buffer.from(payload).toString('base64');
    
    await paymentController.renderMockGateway(req, res);
    
    expect(res.send).toHaveBeenCalledWith(expect.stringContaining('mock-order-123'));
    expect(res.send).toHaveBeenCalledWith(expect.stringContaining('500.000'));
  });
});

describe('Payment Controller - triggerPaymentLink', () => {
  let req, res;
  
  beforeEach(() => {
    jest.clearAllMocks();
    req = { params: {}, body: {}, user: { id: 'user-222' } };
    res = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn()
    };
  });

  test('should return 400 if missing orderId', async () => {
    req.body = { totalAmount: 1000000 };
    await paymentController.triggerPaymentLink(req, res);
    expect(res.status).toHaveBeenCalledWith(400);
  });

  test('should generate payment URL successfully', async () => {
    req.body = { orderId: 'order-111', totalAmount: 1000000 };

    const paymentService = require('../src/services/paymentService');
    paymentService.createPaymentLink = jest.fn().mockResolvedValueOnce({ paymentUrl: 'http://vnpay.vn/pay?id=order-111' });

    await paymentController.triggerPaymentLink(req, res);

    expect(paymentService.createPaymentLink).toHaveBeenCalledWith('order-111', 1000000);
    expect(res.json).toHaveBeenCalledWith({ paymentUrl: 'http://vnpay.vn/pay?id=order-111' });
  });

  test('should handle service error', async () => {
    req.body = { orderId: 'order-111', totalAmount: 1000000 };

    const paymentService = require('../src/services/paymentService');
    paymentService.createPaymentLink = jest.fn().mockRejectedValueOnce(new Error('Gateway unavailable.'));

    await paymentController.triggerPaymentLink(req, res);

    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({
      error: 'Gateway unavailable.'
    }));
  });
});
