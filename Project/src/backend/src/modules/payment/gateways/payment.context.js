const PaymentGatewayInterface = require('./payment.interface');

class PaymentContext {
  constructor(strategy) {
    if (!strategy || !(strategy instanceof PaymentGatewayInterface)) {
      throw new Error('Valid Payment Strategy is required');
    }
    this.strategy = strategy;
  }

  setStrategy(strategy) {
    if (!strategy || !(strategy instanceof PaymentGatewayInterface)) {
      throw new Error('Valid Payment Strategy is required');
    }
    this.strategy = strategy;
  }

  async createPaymentUrl(orderId, amount, orderInfo) {
    try {
      return await this.strategy.createPaymentUrl(orderId, amount, orderInfo);
    } catch (error) {
      console.error(`[PaymentContext] createPaymentUrl Error:`, error);
      throw new Error(`Payment Strategy Error: ${error.message}`);
    }
  }

  verifyWebhookSignature(payload) {
    try {
      return this.strategy.verifyWebhookSignature(payload);
    } catch (error) {
      console.error(`[PaymentContext] verifyWebhookSignature Error:`, error);
      throw new Error(`Payment Strategy Error: ${error.message}`);
    }
  }

  async checkPaymentStatus(orderId) {
    try {
      return await this.strategy.checkPaymentStatus(orderId);
    } catch (error) {
      console.error(`[PaymentContext] checkPaymentStatus Error:`, error);
      throw new Error(`Payment Strategy Error: ${error.message}`);
    }
  }
}

module.exports = PaymentContext;
