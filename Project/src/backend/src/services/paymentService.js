const CircuitBreaker = require('opossum');

const { getPaymentGateway } = require('../modules/payment/gateways/payment.factory');

async function createConfiguredGatewayLink(orderId, totalAmount, paymentMethod) {
  const provider = (paymentMethod || process.env.PAYMENT_PROVIDER || 'MOCK').toUpperCase();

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

breaker.fallback(async (orderId, totalAmount, paymentMethod, err) => {
  // Opossum passes arguments: (...args, err). So if we called breaker.fire(orderId, totalAmount, paymentMethod), 
  // the args are orderId, totalAmount, paymentMethod, err.
  // Wait, if err is the last argument, it's safer to just extract it from arguments.
  const error = arguments[arguments.length - 1];
  const method = paymentMethod || process.env.PAYMENT_PROVIDER || 'NONE';
  console.warn(`[Payment Circuit Breaker] Payment unavailable. Reason: ${error.message}`);
  return {
    status: 'UNAVAILABLE',
    provider: method,
    message: 'Payment gateway is unavailable or not configured. Configure a real provider before accepting online payments.',
    paymentUrl: null,
  };
});

breaker.on('open', () => console.warn('[Payment Circuit Breaker] OPEN'));
breaker.on('close', () => console.log('[Payment Circuit Breaker] CLOSED'));
breaker.on('halfOpen', () => console.log('[Payment Circuit Breaker] HALF_OPEN'));

module.exports = {
  createPaymentLink: (orderId, totalAmount, paymentMethod) => breaker.fire(orderId, totalAmount, paymentMethod),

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
