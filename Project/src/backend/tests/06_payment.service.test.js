/* eslint-env jest */
const { createPaymentLink } = require('../src/services/paymentService');

describe('Payment Service & Circuit Breaker', () => {
  const originalEnv = process.env;

  beforeEach(() => {
    jest.resetModules();
    process.env = { ...originalEnv };
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  test('should return mock payment gateway URL on success', async () => {
    process.env.PAYMENT_PROVIDER = 'MOCK';
    const result = await createPaymentLink('order-123', 2500000);
    expect(result.status).toBe('SUCCESS');
    expect(result.paymentUrl).toContain('mock-gateway?token=');
    
    // Extract and decode token
    const url = new URL(result.paymentUrl, 'http://localhost');
    const token = url.searchParams.get('token');
    const payload = JSON.parse(Buffer.from(token, 'base64').toString('utf8'));
    expect(payload.orderId).toBe('order-123');
    expect(payload.totalAmount).toBe(2500000);
  });

  test('should trigger Circuit Breaker fallback on gateway failure (Graceful Degradation)', async () => {
    // Force payment failure simulation
    process.env.PAYMENT_PROVIDER = 'INVALID_PROVIDER';

    // Call payment link generator
    const result = await createPaymentLink('order-456', 1500000);

    // Should return fallback instructions
    expect(result.status).toBe('UNAVAILABLE');
    expect(result.paymentUrl).toBeNull();
    expect(result.message).toContain('unavailable or not configured');
  });
});
