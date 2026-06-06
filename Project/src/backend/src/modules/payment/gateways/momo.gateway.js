const PaymentGatewayInterface = require('./payment.interface');
const crypto = require('crypto');

class MomoGateway extends PaymentGatewayInterface {
  constructor() {
    super('MOMO');
    this.partnerCode = process.env.MOMO_PARTNER_CODE || 'MOCK_MOMO';
    this.accessKey = process.env.MOMO_ACCESS_KEY || 'MOCK_ACCESS';
    this.secretKey = process.env.MOMO_SECRET_KEY || 'MOCK_SECRET';
    this.momoUrl = process.env.MOMO_URL || 'https://test-payment.momo.vn/v2/gateway/api/create';
    this.redirectUrl = process.env.FRONTEND_URL ? `${process.env.FRONTEND_URL}/payment-result` : 'http://localhost:3000/payment-result';
    this.ipnUrl = process.env.BACKEND_URL ? `${process.env.BACKEND_URL}/api/webhooks/payment` : 'http://localhost:5000/api/webhooks/payment';
  }

  async createPaymentUrl(orderId, amount, orderInfo = 'Thanh toan ve TicketBox') {
    const requestId = orderId;
    const requestType = 'captureWallet';
    const extraData = '';

    // MoMo requires specific signature format
    const rawSignature = `accessKey=${this.accessKey}&amount=${amount}&extraData=${extraData}&ipnUrl=${this.ipnUrl}&orderId=${orderId}&orderInfo=${orderInfo}&partnerCode=${this.partnerCode}&redirectUrl=${this.redirectUrl}&requestId=${requestId}&requestType=${requestType}`;

    const signature = crypto.createHmac('sha256', this.secretKey)
      .update(rawSignature)
      .digest('hex');

    const requestBody = {
      partnerCode: this.partnerCode,
      accessKey: this.accessKey,
      requestId,
      amount,
      orderId,
      orderInfo,
      redirectUrl: this.redirectUrl,
      ipnUrl: this.ipnUrl,
      extraData,
      requestType,
      signature,
      lang: 'vi'
    };

    console.log(`[MoMo Gateway] Generating payment URL for order ${orderId}`);

    // In a real app we'd fetch this from MoMo's API to get the payUrl.
    // For this boilerplate, we'll return a mock URL structured like MoMo's.
    return {
      status: 'SUCCESS',
      provider: 'MOMO',
      paymentUrl: `http://localhost:3000/mock-bank?orderId=${orderId}&amount=${amount}&provider=MOMO` // Simulated return
    };
  }

  verifyWebhookSignature(payload) {
    const { partnerCode, orderId, requestId, amount, orderInfo, orderType, transId, resultCode, message, payType, responseTime, extraData, signature } = payload;

    const rawSignature = `accessKey=${this.accessKey}&amount=${amount}&extraData=${extraData}&message=${message}&orderId=${orderId}&orderInfo=${orderInfo}&orderType=${orderType}&partnerCode=${partnerCode}&payType=${payType}&requestId=${requestId}&responseTime=${responseTime}&resultCode=${resultCode}&transId=${transId}`;

    const expectedSignature = crypto.createHmac('sha256', this.secretKey)
      .update(rawSignature)
      .digest('hex');

    return signature === expectedSignature;
  }

  async checkPaymentStatus(orderId) {
    console.log(`[MoMo Gateway] Checking status for order ${orderId} (MOCK API CALL)`);
    return { status: 'UNPAID' }; // Mock fallback behavior
  }
}

module.exports = MomoGateway;
