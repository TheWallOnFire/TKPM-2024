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

// Mock Redis
jest.mock('ioredis', () => {
  return jest.fn().mockImplementation(() => ({
    incrby: jest.fn(),
    decrby: jest.fn(),
    on: jest.fn()
  }));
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

    // Verify transaction committed
    expect(mockTransaction.commit).toHaveBeenCalled();
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ success: true }));
  });
});
