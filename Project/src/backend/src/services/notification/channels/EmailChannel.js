/**
 * Email Notification Channel
 * Sends notifications via email using the BullMQ email queue.
 * 
 * Part of the Strategy Pattern for extensible notification channels.
 * Requirement: "dễ dàng bổ sung kênh thông báo mới mà không cần thay đổi lớn"
 */

class EmailChannel {
  constructor(emailQueue) {
    this.emailQueue = emailQueue;
    this.name = 'EMAIL';
  }

  /**
   * Send an email notification
   * @param {Object} params
   * @param {string} params.userId - User ID
   * @param {string} params.email - Recipient email address
   * @param {string} params.subject - Email subject
   * @param {string} params.content - Email body content
   * @param {string} params.notificationId - Notification record ID for status tracking
   * @returns {Promise<{success: boolean, jobId: string}>}
   */
  async send({ userId, email, subject, content, notificationId }) {
    if (!email) {
      console.warn(`[EmailChannel] Skipped: No email address for user ${userId}`);
      return { success: false, reason: 'No email address' };
    }

    const job = await this.emailQueue.add('send-ticket-email', {
      email,
      subject,
      content,
      notificationId
    });

    console.log(`[EmailChannel] Enqueued email job ${job.id} to ${email}`);
    return { success: true, jobId: job.id };
  }
}

module.exports = EmailChannel;
