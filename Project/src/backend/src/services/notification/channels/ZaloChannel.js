/**
 * Zalo OA Notification Channel (Stub)
 * 
 * This is a stub implementation demonstrating how a Zalo OA channel
 * can be integrated following the Strategy Pattern.
 * 
 * In production, this would use the Zalo OA API to send ZNS (Zalo Notification Service)
 * messages to users who have followed the official Zalo OA.
 * 
 * Requirement: "dễ dàng bổ sung kênh thông báo mới (ví dụ: Zalo OA) 
 * trong tương lai mà không cần thay đổi lớn"
 */

class ZaloChannel {
  constructor() {
    this.name = 'ZALO_OA';
  }

  /**
   * Send a Zalo OA notification (stub — logs only)
   * @param {Object} params
   * @param {string} params.userId - User ID
   * @param {string} params.phone - Recipient phone number (used as Zalo identifier)
   * @param {string} params.templateId - Zalo ZNS template ID
   * @param {string} params.content - Notification content
   * @returns {Promise<{success: boolean}>}
   */
  async send({ userId, phone, templateId, content }) {
    if (!phone) {
      console.warn(`[ZaloChannel] Skipped: No phone number for user ${userId}`);
      return { success: false, reason: 'No phone number for Zalo lookup' };
    }

    // STUB: In production, call Zalo OA API here
    // Example: await zaloOaClient.sendZNS({ phone, templateId, templateData: {...} });
    console.log(`[ZaloChannel] 💬 STUB — Would send Zalo OA message to ${phone}: "${content.substring(0, 80)}..."`);
    
    return { success: true, stub: true };
  }
}

module.exports = ZaloChannel;
