const PaymentGatewayInterface = require('./payment.interface');
const crypto = require('crypto');

class MomoGateway extends PaymentGatewayInterface {
  constructor() {
    super('MOMO');
    this.partnerCode = process.env.MOMO_PARTNER_CODE || 'MOCK_PARTNER_CODE';
    this.accessKey = process.env.MOMO_ACCESS_KEY || 'MOCK_ACCESS_KEY';
    this.secretKey = process.env.MOMO_SECRET_KEY || 'MOCK_SECRET_KEY';
    this.momoUrl = process.env.MOMO_URL || 'https://test-payment.momo.vn/v2/gateway/api/create';
    this.returnUrl = process.env.FRONTEND_URL ? `${process.env.FRONTEND_URL}/payment-result` : 'http://localhost:3000/payment-result';
    this.notifyUrl = process.env.BACKEND_URL ? `${process.env.BACKEND_URL}/api/payment/webhook` : 'http://localhost:5000/api/payment/webhook';
  }

  async createPaymentUrl(orderId, amount, orderInfo = 'Thanh toan ve TicketBox') {
    const requestId = orderId + new Date().getTime();
    const orderGroupId = '';
    const autoCapture = true;
    const lang = 'vi';
    const amountStr = amount.toString();
    const extraData = '';

    const rawSignature = `accessKey=${this.accessKey}&amount=${amountStr}&extraData=${extraData}&ipnUrl=${this.notifyUrl}&orderId=${orderId}&orderInfo=${orderInfo}&partnerCode=${this.partnerCode}&redirectUrl=${this.returnUrl}&requestId=${requestId}&requestType=captureWallet`;

    const signature = crypto.createHmac('sha256', this.secretKey)
      .update(rawSignature)
      .digest('hex');

    const requestBody = JSON.stringify({
      partnerCode: this.partnerCode,
      partnerName: 'TicketBox',
      storeId: 'TicketBox',
      requestId: requestId,
      amount: amountStr,
      orderId: orderId,
      orderInfo: orderInfo,
      redirectUrl: this.returnUrl,
      ipnUrl: this.notifyUrl,
      lang: lang,
      requestType: 'captureWallet',
      autoCapture: autoCapture,
      extraData: extraData,
      orderGroupId: orderGroupId,
      signature: signature
    });

    try {
      const response = await fetch(this.momoUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: requestBody
      });
      const result = await response.json();
      
      if (result.resultCode === 0) {
        return {
          status: 'SUCCESS',
          provider: 'MOMO',
          paymentUrl: result.payUrl
        };
      } else {
        throw new Error(`MoMo Error: ${result.message}`);
      }
    } catch (err) {
      console.error('[MoMo Gateway] createPaymentUrl error:', err);
      throw err;
    }
  }

  verifyWebhookSignature(payload) {
    const {
      partnerCode, orderId, requestId, amount, orderInfo, orderType, transId,
      resultCode, message, payType, responseTime, extraData, signature
    } = payload;

    const rawSignature = `accessKey=${this.accessKey}&amount=${amount}&extraData=${extraData}&message=${message}&orderId=${orderId}&orderInfo=${orderInfo}&orderType=${orderType}&partnerCode=${partnerCode}&payType=${payType}&requestId=${requestId}&responseTime=${responseTime}&resultCode=${resultCode}&transId=${transId}`;

    const expectedSignature = crypto.createHmac('sha256', this.secretKey)
      .update(rawSignature)
      .digest('hex');

    return signature === expectedSignature;
  }

  async checkPaymentStatus(orderId) {
    const requestId = orderId + new Date().getTime();
    const rawSignature = `accessKey=${this.accessKey}&orderId=${orderId}&partnerCode=${this.partnerCode}&requestId=${requestId}`;
    
    const signature = crypto.createHmac('sha256', this.secretKey)
      .update(rawSignature)
      .digest('hex');

    const requestBody = JSON.stringify({
      partnerCode: this.partnerCode,
      requestId: requestId,
      orderId: orderId,
      signature: signature,
      lang: 'vi'
    });

    try {
      const checkUrl = 'https://test-payment.momo.vn/v2/gateway/api/query';
      const response = await fetch(checkUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: requestBody
      });
      const result = await response.json();
      if (result.resultCode === 0) {
        return { status: 'PAID' };
      } else {
        return { status: 'UNPAID' };
      }
    } catch (err) {
      console.error('[MoMo Gateway] checkPaymentStatus error:', err);
      return { status: 'UNPAID' };
    }
  }
}

module.exports = MomoGateway;
