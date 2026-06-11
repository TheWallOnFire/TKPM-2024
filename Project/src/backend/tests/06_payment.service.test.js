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
    process.env.USE_MOCK_PAYMENT = 'true';
    const result = await createPaymentLink('order-123', 2500000);
    expect(result.status).toBe('SUCCESS');
    expect(result.paymentUrl).toContain('http://localhost:4000/pay?orderId=');

    // Extract query parameters
    const url = new URL(result.paymentUrl);
    const orderId = url.searchParams.get('orderId');
    const amount = parseInt(url.searchParams.get('amount'), 10);

    expect(orderId).toBe('order-123');
    expect(amount).toBe(2500000);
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
