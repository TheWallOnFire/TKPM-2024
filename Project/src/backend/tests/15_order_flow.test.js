/* eslint-env jest */
const authController = require('../src/modules/auth/auth.controller');
const orderController = require('../src/modules/order/order.controller');
const { User, Order, Concert, TicketType, OrderItem } = require('../src/models');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { redis } = require('../src/config/redis');

jest.mock('../src/models', () => ({
  User: { findOne: jest.fn(), create: jest.fn(), findByPk: jest.fn() },
  Order: { findOne: jest.fn(), create: jest.fn(), findByPk: jest.fn() },
  OrderItem: { sum: jest.fn(), create: jest.fn() },
  Concert: { findByPk: jest.fn() },
  TicketType: { findOne: jest.fn() },
  sequelize: { transaction: jest.fn(() => ({ commit: jest.fn(), rollback: jest.fn() })) }
}));

jest.mock('bcryptjs', () => ({ hash: jest.fn(), compare: jest.fn() }));
jest.mock('jsonwebtoken', () => ({ sign: jest.fn(), verify: jest.fn() }));
jest.mock('../src/config/redis', () => ({
  redis: { exists: jest.fn(), set: jest.fn(), get: jest.fn(), decrby: jest.fn(), incrby: jest.fn(), eval: jest.fn() }
}));
jest.mock('../src/config/queue', () => ({ orderCreationQueue: { add: jest.fn() } }));

describe('Order Flow (Simulated e2e)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should simulate register, login and order creation flow', async () => {
    // 1. Simulate Register
    const reqRegister = { body: { email: 'test@test.com', password: 'ValidPassword1!', fullName: 'Test User' } };
    const resRegister = { status: jest.fn().mockReturnThis(), json: jest.fn() };

    User.findOne.mockResolvedValueOnce(null);
    bcrypt.hash.mockResolvedValueOnce('hashed');
    User.create.mockResolvedValueOnce({ id: 'user-1', email: 'test@test.com' });
    jwt.sign.mockReturnValueOnce('mock_token');

    await authController.register(reqRegister, resRegister);
    expect(resRegister.status).toHaveBeenCalledWith(201);

    // 2. Simulate Login
    const reqLogin = { body: { email: 'test@test.com', password: 'ValidPassword1!' } };
    const resLogin = { status: jest.fn().mockReturnThis(), json: jest.fn() };

    User.findOne.mockResolvedValueOnce({ id: 'user-1', passwordHash: 'hashed', role: 'AUDIENCE', save: jest.fn() });
    bcrypt.compare.mockResolvedValueOnce(true);
    jwt.sign.mockReturnValueOnce('mock_token_2');

    await authController.login(reqLogin, resLogin);
    expect(resLogin.json).toHaveBeenCalledWith(expect.objectContaining({ token: 'mock_token_2' }));

    // 3. Simulate Order Creation
    const reqOrder = {
      user: { id: 'user-1' },
      body: {
        concertId: 'concert-1',
        items: [{ ticketTypeId: 'tt-1', quantity: 1 }],
        idempotencyKey: 'test-idem-key'
      }
    };
    const resOrder = { status: jest.fn().mockReturnThis(), json: jest.fn() };

    Order.findOne.mockResolvedValueOnce(null);
    Concert.findByPk.mockResolvedValueOnce({ id: 'concert-1', status: 'PUBLISHED', saleStartDate: new Date(Date.now() - 10000) });
    TicketType.findOne.mockResolvedValue({ id: 'tt-1', maxPerUser: 4, price: 100, name: 'VIP' });
    redis.exists.mockResolvedValue(1);
    redis.eval.mockResolvedValueOnce(1); // stock success
    Order.create.mockResolvedValueOnce({ id: 'order-1' });
    Order.findByPk.mockResolvedValueOnce({ id: 'order-1' });

    await orderController.createOrder(reqOrder, resOrder);
    expect(resOrder.status).toHaveBeenCalledWith(201);
  });
});
