const PaymentGatewayInterface = require('./payment.interface');

class MockGateway extends PaymentGatewayInterface {
  async createPaymentUrl(orderId, amount) {
    // Returns a local route for the frontend to render the mock payment page
    const baseUrl = process.env.FRONTEND_URL || 'http://localhost:3000';
    return {
      status: 'SUCCESS',
      provider: 'MOCK',
      message: 'Mock payment gateway initialized.',
      paymentUrl: `${baseUrl}/mock-payment?orderId=${orderId}&amount=${amount}`
    };
  }

  verifyWebhookSignature(payload) {
    // In a real gateway, this would verify HMAC signatures.
    // For mock, we simply return true if payload contains our expected secret (or just true)
    console.log('[Mock Gateway] Verifying webhook signature');
    return true;
  }

  async checkPaymentStatus(orderId) {
    console.log(`[Mock Gateway] Checking payment status for order ${orderId}`);
    return { status: 'PAID', transactionId: `mock_txn_${Date.now()}` };
  }
}

module.exports = MockGateway;
