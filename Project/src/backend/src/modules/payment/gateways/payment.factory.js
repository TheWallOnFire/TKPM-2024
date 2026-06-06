const MockGateway = require('./mock.gateway');
const MomoGateway = require('./momo.gateway');
const VNPayGateway = require('./vnpay.gateway');

const getPaymentGateway = (gatewayName) => {
  // Determine which gateway to use
  // Using environment variables or the passed string

  // If USE_MOCK_PAYMENT is explicitly true, and the requested gateway is MOCK
  // This allows testing in local development
  if (process.env.USE_MOCK_PAYMENT === 'true' && gatewayName === 'MOCK') {
    return new MockGateway();
  }

  // Support MoMo gateway
  if (gatewayName === 'MOMO') {
    return new MomoGateway();
  }

  // Support VNPay gateway
  if (gatewayName === 'VNPAY') {
    return new VNPayGateway();
  }

  // Default fallback if no match
  throw new Error(`Unsupported Payment Gateway: ${gatewayName}`);
};

module.exports = {
  getPaymentGateway
};
