/**
 * In-App Notification Channel
 * Creates notification records in the database for in-app display.
 * 
 * Part of the Strategy Pattern for extensible notification channels.
 */

class InAppChannel {
  constructor(NotificationModel) {
    this.Notification = NotificationModel;
    this.name = 'IN_APP';
  }

  /**
   * Create an in-app notification record
   * @param {Object} params
   * @param {string} params.userId - User ID
   * @param {string} params.type - Notification type (e.g., 'ORDER_CONFIRMED', 'CONCERT_REMINDER')
   * @param {string} params.content - Notification content
   * @returns {Promise<{success: boolean, notificationId: string}>}
   */
  async send({ userId, type, content }) {
    try {
      const notification = await this.Notification.create({
        userId,
        type: type || 'GENERAL',
        channel: 'IN_APP',
        content,
        status: 'SENT',
        sentAt: new Date()
      });

      console.log(`[InAppChannel] Created in-app notification ${notification.id} for user ${userId}`);
      return { success: true, notificationId: notification.id };
    } catch (err) {
      console.error(`[InAppChannel] Error creating notification for user ${userId}:`, err.message);
      return { success: false, reason: err.message };
    }
  }
}

module.exports = InAppChannel;
