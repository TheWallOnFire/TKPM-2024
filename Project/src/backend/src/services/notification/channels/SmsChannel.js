/**
 * SMS Notification Channel (Stub)
 * 
 * This is a stub implementation demonstrating how a new notification channel
 * can be added to the system following the Strategy Pattern.
 * 
 * In production, this would integrate with an SMS gateway like Twilio, 
 * FPT SMS Gateway, or VietGuys SMS API.
 * 
 * Requirement: "dễ dàng bổ sung kênh thông báo mới (ví dụ: SMS) 
 * trong tương lai mà không cần thay đổi lớn"
 */

class SmsChannel {
  constructor() {
    this.name = 'SMS';
  }

  /**
   * Send an SMS notification (stub — logs only)
   * @param {Object} params
   * @param {string} params.userId - User ID
   * @param {string} params.phone - Recipient phone number
   * @param {string} params.content - SMS content (max 160 chars recommended)
   * @returns {Promise<{success: boolean}>}
   */
  async send({ userId, phone, content }) {
    if (!phone) {
      console.warn(`[SmsChannel] Skipped: No phone number for user ${userId}`);
      return { success: false, reason: 'No phone number' };
    }

    // STUB: In production, call SMS gateway API here
    // Example: await twilioClient.messages.create({ to: phone, body: content });
    console.log(`[SmsChannel] 📱 STUB — Would send SMS to ${phone}: "${content.substring(0, 80)}..."`);
    
    return { success: true, stub: true };
  }
}

module.exports = SmsChannel;
