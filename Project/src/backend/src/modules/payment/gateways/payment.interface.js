/**
 * Interface definition for Payment Gateways
 * 
 * Since JavaScript does not have native interfaces, this serves as a base class
 * that documents the required contract for all payment gateway implementations.
 */
class PaymentGatewayInterface {
  /**
     * Creates a payment URL to redirect the user for checkout.
     * @param {string} orderId - The unique identifier of the order.
     * @param {number} amount - The total amount to be paid.
     * @returns {Promise<string>} The payment URL.
     */
  async createPaymentUrl(orderId, amount) {
    throw new Error('Method "createPaymentUrl" must be implemented.');
  }

  /**
     * Verifies the webhook signature sent by the payment provider.
     * @param {Object} payload - The webhook payload.
     * @returns {boolean} True if the signature is valid, false otherwise.
     */
  verifyWebhookSignature(payload) {
    throw new Error('Method "verifyWebhookSignature" must be implemented.');
  }
}

module.exports = PaymentGatewayInterface;
