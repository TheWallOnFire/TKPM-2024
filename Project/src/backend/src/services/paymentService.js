const CircuitBreaker = require('opossum');

const { getPaymentGateway } = require('../modules/payment/gateways/payment.factory');

async function createConfiguredGatewayLink(orderId, totalAmount) {
  const provider = (process.env.PAYMENT_PROVIDER || '').toUpperCase();

  if (!provider || provider === 'NONE') {
    return {
      status: 'UNCONFIGURED',
      provider: provider || 'NONE',
      message: 'Payment provider is not configured. Set PAYMENT_PROVIDER and gateway credentials before enabling online payment.',
      paymentUrl: null,
    };
  }

  try {
    const gateway = getPaymentGateway(provider);
    return await gateway.createPaymentUrl(orderId, totalAmount);
  } catch (error) {
    throw new Error(`Payment gateway configuration error: ${error.message}`);
  }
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

  // Query transaction status for cross-checking
  queryTransactionStatus: async (orderId) => {
    console.log(`[Payment Service] Querying transaction status for order ${orderId} from gateway...`);

    // Fallback order to determine provider (ideally passed as an argument, but we can check DB or assume env default)
    // For now, we will use the environment default or a mock since the order is not passed in full here
    // But ideally, the worker should pass the order.paymentMethod.
    const provider = process.env.PAYMENT_PROVIDER || 'MOCK';
    try {
      const gateway = getPaymentGateway(provider);
      return await gateway.checkPaymentStatus(orderId);
    } catch (err) {
      console.warn(`[Payment Service] Failed to query transaction status: ${err.message}`);
      return { status: 'UNPAID' };
    }
  }
};
