const CircuitBreaker = require('opossum');

// Simulate calling the external payment gateway (VNPAY/MoMo)
async function callExternalPaymentGateway(orderId, totalAmount) {
  // Simulating standard network delay
  await new Promise((resolve) => setTimeout(resolve, 300));

  // If the simulation failure flag is set, fail the request
  if (process.env.SIMULATE_PAYMENT_FAILURE === 'true') {
    throw new Error('External payment gateway server is down (503 Service Unavailable)');
  }

  // Success path: return simulated payment url
  // A signature/token is simulated to verify integrity
  const mockToken = Buffer.from(JSON.stringify({ orderId, totalAmount, exp: Date.now() + 600000 })).toString('base64');
  return {
    status: 'SUCCESS',
    paymentUrl: `http://localhost:5000/api/payments/mock-gateway?token=${mockToken}`
  };
}

// Circuit Breaker Options
const options = {
  timeout: 3000, // Timeout job after 3s
  errorThresholdPercentage: 50, // Trip breaker if >= 50% fails
  resetTimeout: 10000 // Try again (Half-Open) after 10s
};

const breaker = new CircuitBreaker(callExternalPaymentGateway, options);

// Fallback behavior when the Circuit is Open or failing
breaker.fallback(async (orderId, totalAmount, err) => {
  console.warn(`[Payment Circuit Breaker] Fallback active. Reason: ${err.message}`);
  
  // Return Graceful Degradation result
  return {
    status: 'FALLBACK',
    message: 'Cổng thanh toán tự động (VNPAY/MoMo) tạm thời gián đoạn. Bạn được chuyển sang hình thức Chuyển khoản ngân hàng thủ công (Graceful Degradation).',
    paymentUrl: `http://localhost:3000/checkout/manual?orderId=${orderId}&amount=${totalAmount}`
  };
});

// Setup event listeners for logging state transitions
breaker.on('open', () => console.warn('🔴 Payment Circuit Breaker is OPEN!'));
breaker.on('close', () => console.log('🟢 Payment Circuit Breaker is CLOSED!'));
breaker.on('halfOpen', () => console.log('🟡 Payment Circuit Breaker is HALF-OPEN!'));

module.exports = {
  createPaymentLink: (orderId, totalAmount) => breaker.fire(orderId, totalAmount)
};
