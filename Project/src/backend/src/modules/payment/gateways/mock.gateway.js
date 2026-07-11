const crypto = require('crypto');
const PaymentGatewayInterface = require('./payment.interface');

class MockGateway extends PaymentGatewayInterface {
  constructor() {
    super('MOCK');
  }
  async createPaymentUrl(orderId, amount) {
    // Returns a route for the standalone mock gateway service
    const baseUrl = process.env.MOCK_GATEWAY_URL || 'http://localhost:4000';
    const secretKey = process.env.MOCK_SECRET_KEY || 'mock_secret_key_123';
    const returnUrl = `${process.env.FRONTEND_URL || 'http://localhost:3000'}/orders/pending/${orderId}`;

    // Create HMAC-SHA256 signature
    const rawSignature = `amount=${amount}&orderId=${orderId}&returnUrl=${returnUrl}`;
    const signature = crypto.createHmac('sha256', secretKey).update(rawSignature).digest('hex');

    return {
      status: 'SUCCESS',
      provider: 'MOCK',
      message: 'Mock payment gateway initialized.',
      paymentUrl: `${baseUrl}/pay?orderId=${orderId}&amount=${amount}&returnUrl=${encodeURIComponent(returnUrl)}&signature=${signature}`
    };
  }

  verifyWebhookSignature(payload) {
    // Verify HMAC signatures
    const { orderId, amount, returnUrl, signature } = payload;
    const secretKey = process.env.MOCK_SECRET_KEY || 'mock_secret_key_123';

    const rawSignature = `amount=${amount}&orderId=${orderId}&returnUrl=${returnUrl}`;
    const expectedSignature = crypto.createHmac('sha256', secretKey).update(rawSignature).digest('hex');

    if (signature === expectedSignature) {
      console.log('[Mock Gateway] Webhook signature verified successfully');
      return true;
    }

    console.warn(`[Mock Gateway] Signature mismatch! Expected ${expectedSignature}, got ${signature}`);
    return false;
  }

  async checkPaymentStatus(orderId) {
    console.log(`[Mock Gateway] Checking payment status for order ${orderId}`);
    return { status: 'PAID', transactionId: `mock_txn_${Date.now()}` };
  }
}

module.exports = MockGateway;
