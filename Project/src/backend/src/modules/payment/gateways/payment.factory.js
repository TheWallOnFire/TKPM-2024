const MockGateway = require('./mock.gateway');
const VNPayGateway = require('./vnpay.gateway');
const MomoGateway = require('./momo.gateway');
const PaymentContext = require('./payment.context');

const getPaymentGateway = (gatewayName) => {
  let strategy;

  // Support Mock gateway for local development
  if (process.env.USE_MOCK_PAYMENT === 'true' && gatewayName === 'MOCK') {
    strategy = new MockGateway();
  } 
  // Support VNPay gateway
  else if (gatewayName === 'VNPAY') {
    strategy = new VNPayGateway();
  } 
  // Support MoMo gateway
  else if (gatewayName === 'MOMO') {
    strategy = new MomoGateway();
  }
  // Default fallback if no match
  else {
    throw new Error(`Unsupported Payment Gateway: ${gatewayName}`);
  }

  // Return the configured Strategy wrapped in the Context to ensure error handling and unified interface
  return new PaymentContext(strategy);
};

module.exports = {
  getPaymentGateway
};
