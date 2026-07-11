/* eslint-disable no-unused-vars */
/**
 * Interface definition for Payment Gateways
 * 
 * Since JavaScript does not have native interfaces, this serves as a base class
 * that documents the required contract for all payment gateway implementations.
 */
class PaymentGatewayInterface {
  constructor(providerName = 'UNKNOWN') {
    this.providerName = providerName;
  }
  /**
     * Creates a payment URL to redirect the user for checkout.
     * @param {string} orderId - The unique identifier of the order.
     * @param {number} amount - The total amount to be paid.
     * @param {string} [orderInfo] - Optional information about the order.
     * @returns {Promise<string>} The payment URL.
     */
  async createPaymentUrl(orderId, amount, orderInfo) {
    throw new Error('Method "createPaymentUrl" must be implemented.');
  }

  /**
   * Bước 2: Xác minh tính hợp lệ của Webhook (Chữ ký bảo mật)
   * Phải được ghi đè bởi lớp con.
   * @param {Object} payload 
   * @returns {boolean}
   */
  verifyWebhookSignature(payload) {
    throw new Error(`[${this.providerName}] Phương thức verifyWebhookSignature() chưa được xây dựng.`);
  }

  /**
   * Bước 3: (Tùy chọn) Chủ động gọi sang cổng thanh toán để hỏi trạng thái đơn
   * Phải được ghi đè bởi lớp con.
   * @param {string} orderId 
   * @returns {Object} { status: 'PAID' | 'UNPAID', transactionId?: string }
   */
  async checkPaymentStatus(orderId) {
    throw new Error(`[${this.providerName}] Phương thức checkPaymentStatus() chưa được xây dựng.`);
  }
}

module.exports = PaymentGatewayInterface;
