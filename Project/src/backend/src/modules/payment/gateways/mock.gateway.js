const PaymentGatewayInterface = require('./payment.interface');

class MockGateway extends PaymentGatewayInterface {
  async createPaymentUrl(orderId, amount) {
    // Returns a local route for the frontend to render the mock payment page
    const baseUrl = process.env.FRONTEND_URL || 'http://localhost:5173';
    return {
      status: 'SUCCESS',
      provider: 'MOCK',
      message: 'Mock payment gateway initialized.',
      paymentUrl: `${baseUrl}/mock-payment?orderId=${orderId}&amount=${amount}`
    };
  }

  verifyWebhookSignature(payload) {
    // Always return true or check a simple mock signature
    return payload.signature === 'mock_secret_signature';
  }
}

module.exports = MockGateway;
