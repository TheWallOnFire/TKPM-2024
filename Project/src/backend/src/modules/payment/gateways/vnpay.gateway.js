const PaymentGatewayInterface = require('./payment.interface');
const crypto = require('crypto');
const querystring = require('qs');

class VNPayGateway extends PaymentGatewayInterface {
  constructor() {
    super('VNPAY');
    this.tmnCode = process.env.VNP_TMN_CODE || 'MOCK_TMN_CODE';
    this.hashSecret = process.env.VNP_HASH_SECRET || 'MOCK_HASH_SECRET';
    this.vnpUrl = process.env.VNP_URL || 'https://sandbox.vnpayment.vn/paymentv2/vpcpay.html';
    this.returnUrl = process.env.FRONTEND_URL ? `${process.env.FRONTEND_URL}/payment-result` : 'http://localhost:3000/payment-result';
  }

  async createPaymentUrl(orderId, amount, orderInfo = 'Thanh toan ve TicketBox') {
    // Lấy thời gian hiện tại theo múi giờ Việt Nam (GMT+7)
    const offset = 7;
    const date = new Date(new Date().getTime() + offset * 3600 * 1000);
    
    const createDate = 
      date.getUTCFullYear() +
      ('0' + (date.getUTCMonth() + 1)).slice(-2) +
      ('0' + date.getUTCDate()).slice(-2) +
      ('0' + date.getUTCHours()).slice(-2) +
      ('0' + date.getUTCMinutes()).slice(-2) +
      ('0' + date.getUTCSeconds()).slice(-2);

    let vnp_Params = {
      vnp_Version: '2.1.0',
      vnp_Command: 'pay',
      vnp_TmnCode: this.tmnCode,
      vnp_Locale: 'vn',
      vnp_CurrCode: 'VND',
      vnp_TxnRef: orderId,
      vnp_OrderInfo: orderInfo,
      vnp_OrderType: 'other',
      vnp_Amount: amount * 100, // VNPay requires amount * 100
      vnp_ReturnUrl: this.returnUrl,
      vnp_IpAddr: '127.0.0.1', // Mock IP
      vnp_CreateDate: createDate,
    };

    vnp_Params = this._sortObject(vnp_Params);
    const signData = querystring.stringify(vnp_Params, { encode: false });
    const hmac = crypto.createHmac('sha512', this.hashSecret);
    const signed = hmac.update(Buffer.from(signData, 'utf-8')).digest('hex');
    vnp_Params['vnp_SecureHash'] = signed;

    const paymentUrl = this.vnpUrl + '?' + querystring.stringify(vnp_Params, { encode: false });
    
    console.log(`[VNPay] Generated Payment URL for order ${orderId}`);

    return {
      status: 'SUCCESS',
      provider: 'VNPAY',
      paymentUrl: paymentUrl
    };
  }

  verifyWebhookSignature(payload) {
    let vnp_Params = { ...payload };
    const secureHash = vnp_Params['vnp_SecureHash'];

    delete vnp_Params['vnp_SecureHash'];
    delete vnp_Params['vnp_SecureHashType'];

    vnp_Params = this._sortObject(vnp_Params);
    const signData = querystring.stringify(vnp_Params, { encode: false });
    const hmac = crypto.createHmac('sha512', this.hashSecret);
    const signed = hmac.update(Buffer.from(signData, 'utf-8')).digest('hex');

    return secureHash === signed;
  }

  async checkPaymentStatus(orderId) {
    console.log(`[VNPay Gateway] Checking status for order ${orderId} (MOCK API CALL)`);
    // Ideally this would call VNPay's querydr API
    return { status: 'UNPAID' }; // Mock fallback behavior
  }

  _sortObject(obj) {
    const sorted = {};
    const str = [];
    let key;
    for (key in obj) {
      if (Object.prototype.hasOwnProperty.call(obj, key)) {
        str.push(encodeURIComponent(key));
      }
    }
    str.sort();
    for (key = 0; key < str.length; key++) {
      sorted[str[key]] = encodeURIComponent(obj[str[key]]).replace(/%20/g, '+');
    }
    return sorted;
  }
}

module.exports = VNPayGateway;
