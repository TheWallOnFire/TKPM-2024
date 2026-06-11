/* eslint-env jest */

jest.mock('../src/config/db', () => {
  const mockSequelize = {
    define: jest.fn((name, attributes, options) => ({
      name, attributes, options,
      hasMany: jest.fn(), belongsTo: jest.fn(), hasOne: jest.fn(), belongsToMany: jest.fn()
    }))
  };
  return mockSequelize;
});

const db = require('../src/config/db');
require('../src/models/index');

describe('Database Models (Schema Assertions)', () => {
  afterEach(() => { jest.clearAllMocks(); });
  const definitions = db.define.mock.calls;

  it('should validate User model schema correctly', () => {
    const def = definitions.find(c => c[0] === 'User')[1];
    expect(def.id).toBeDefined();
    expect(def.email.unique).toBe(true);
    expect(def.passwordHash.field).toBe('password_hash');
    expect(def.role.defaultValue).toBe('AUDIENCE');
  });

  it('should validate Concert model schema correctly', () => {
    const def = definitions.find(c => c[0] === 'Concert')[1];
    expect(def.id).toBeDefined();
    expect(def.title).toBeDefined();
    expect(def.status.defaultValue).toBe('DRAFT');
  });

  it('should validate TicketType model schema correctly', () => {
    const def = definitions.find(c => c[0] === 'TicketType')[1];
    expect(def.id).toBeDefined();
    expect(def.maxPerUser.defaultValue).toBe(4);
    expect(def.price).toBeDefined();
  });

  it('should validate Order model schema correctly', () => {
    const def = definitions.find(c => c[0] === 'Order')[1];
    expect(def.id).toBeDefined();
    expect(def.status.defaultValue).toBe('PENDING');
    expect(def.idempotencyKey.unique).toBe(true);
  });

  it('should validate OrderItem model schema correctly', () => {
    const def = definitions.find(c => c[0] === 'OrderItem')[1];
    expect(def.id).toBeDefined();
    expect(def.quantity).toBeDefined();
  });

  it('should validate Ticket model schema correctly', () => {
    const def = definitions.find(c => c[0] === 'Ticket')[1];
    expect(def.id).toBeDefined();
    expect(def.status.defaultValue).toBe('VALID');
    expect(def.qrCode.unique).toBe(true);
  });

  it('should validate GuestList model schema correctly', () => {
    const def = definitions.find(c => c[0] === 'GuestList')[1];
    expect(def.id).toBeDefined();
    expect(def.status.defaultValue).toBe('COMPLETED');
  });

  it('should validate CheckInSync model schema correctly', () => {
    const def = definitions.find(c => c[0] === 'CheckInSync')[1];
    expect(def.id).toBeDefined();
    expect(def.isSynced.defaultValue).toBe(true);
  });

  it('should validate Notification model schema correctly', () => {
    const def = definitions.find(c => c[0] === 'Notification')[1];
    expect(def.id).toBeDefined();
    expect(def.status.defaultValue).toBe('PENDING');
  });
});
