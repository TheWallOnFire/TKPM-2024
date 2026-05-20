/* eslint-env jest */
const { createPaymentLink } = require('../src/services/paymentService');

describe('Payment Service & Circuit Breaker', () => {
  beforeEach(() => {
    // Reset simulation flag before each test
    delete process.env.SIMULATE_PAYMENT_FAILURE;
  });

  afterAll(() => {
    delete process.env.SIMULATE_PAYMENT_FAILURE;
  });

  test('should return mock payment gateway URL on success', async () => {
    const result = await createPaymentLink('order-123', 2500000);
    expect(result.status).toBe('SUCCESS');
    expect(result.paymentUrl).toContain('mock-gateway?token=');
    
    // Extract and decode token
    const url = new URL(result.paymentUrl);
    const token = url.searchParams.get('token');
    const payload = JSON.parse(Buffer.from(token, 'base64').toString('utf8'));
    expect(payload.orderId).toBe('order-123');
    expect(payload.totalAmount).toBe(2500000);
  });

  test('should trigger Circuit Breaker fallback on gateway failure (Graceful Degradation)', async () => {
    // Force payment failure simulation
    process.env.SIMULATE_PAYMENT_FAILURE = 'true';

    // Call payment link generator
    const result = await createPaymentLink('order-456', 1500000);

    // Should return fallback manual payment instructions
    expect(result.status).toBe('FALLBACK');
    expect(result.paymentUrl).toContain('manual');
    expect(result.message).toContain('tạm thời gián đoạn');
  });
});
