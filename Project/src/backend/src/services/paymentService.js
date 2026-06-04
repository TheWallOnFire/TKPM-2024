const CircuitBreaker = require('opossum');

async function createConfiguredGatewayLink() {
  const provider = (process.env.PAYMENT_PROVIDER || '').toUpperCase();

  if (!provider || provider === 'NONE') {
    return {
      status: 'UNCONFIGURED',
      provider: provider || 'NONE',
      message: 'Payment provider is not configured. Set PAYMENT_PROVIDER and gateway credentials before enabling online payment.',
      paymentUrl: null,
    };
  }

  throw new Error(`Payment provider ${provider} is selected but no adapter is configured.`);
}

const options = {
  timeout: 3000,
  errorThresholdPercentage: 50,
  resetTimeout: 10000,
};

const breaker = new CircuitBreaker(createConfiguredGatewayLink, options);

breaker.fallback(async (_orderId, _totalAmount, err) => {
  console.warn(`[Payment Circuit Breaker] Payment unavailable. Reason: ${err.message}`);
  return {
    status: 'UNAVAILABLE',
    provider: process.env.PAYMENT_PROVIDER || 'NONE',
    message: 'Payment gateway is unavailable or not configured. Configure a real provider before accepting online payments.',
    paymentUrl: null,
  };
});

breaker.on('open', () => console.warn('[Payment Circuit Breaker] OPEN'));
breaker.on('close', () => console.log('[Payment Circuit Breaker] CLOSED'));
breaker.on('halfOpen', () => console.log('[Payment Circuit Breaker] HALF_OPEN'));

module.exports = {
  createPaymentLink: (orderId, totalAmount) => breaker.fire(orderId, totalAmount),
};
