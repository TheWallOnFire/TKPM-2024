/**
 * NotificationDispatcher — Strategy Pattern
 * 
 * Central dispatcher that routes notifications to multiple channels.
 * New channels can be added by simply registering them — no existing code changes needed.
 * 
 * Architecture Decision Record (ADR):
 *   Pattern: Strategy Pattern
 *   Reason: The requirement states "dễ dàng bổ sung kênh thông báo mới (ví dụ: Zalo OA, SMS)
 *           trong tương lai mà không cần thay đổi lớn". Strategy Pattern satisfies this by
 *           decoupling the notification logic from the delivery mechanism.
 * 
 * Usage:
 *   const dispatcher = require('./services/notification/NotificationDispatcher');
 *   await dispatcher.dispatch({
 *     userId: 'xxx',
 *     email: 'user@example.com',
 *     phone: '0901234567',
 *     type: 'ORDER_CONFIRMED',
 *     subject: 'Xác nhận đơn hàng',
 *     content: 'Đơn hàng #123 đã được xác nhận.'
 *   });
 * 
 * Adding a new channel:
 *   1. Create a new class in channels/ implementing send(params)
 *   2. Register it in this file with dispatcher.registerChannel(new MyChannel())
 *   That's it! No other code changes required.
 */

const { Notification } = require('../../models');
const { emailQueue } = require('../../config/queue');

const EmailChannel = require('./channels/EmailChannel');
const InAppChannel = require('./channels/InAppChannel');
const SmsChannel = require('./channels/SmsChannel');
const ZaloChannel = require('./channels/ZaloChannel');

class NotificationDispatcher {
  constructor() {
    this.channels = [];
  }

  /**
   * Register a notification channel
   * @param {Object} channel - Channel instance with a send() method
   */
  registerChannel(channel) {
    if (typeof channel.send !== 'function') {
      throw new Error(`Channel ${channel.name || 'unknown'} must implement a send() method`);
    }
    this.channels.push(channel);
    console.log(`[NotificationDispatcher] Registered channel: ${channel.name}`);
  }

  /**
   * Dispatch a notification to all registered channels
   * @param {Object} payload - Notification payload
   * @param {string} payload.userId - Target user ID
   * @param {string} [payload.email] - User email (for EmailChannel)
   * @param {string} [payload.phone] - User phone (for SmsChannel, ZaloChannel)
   * @param {string} payload.type - Notification type
   * @param {string} [payload.subject] - Email subject
   * @param {string} payload.content - Notification content
   * @param {string} [payload.notificationId] - Existing notification record ID
   * @param {string[]} [payload.channelFilter] - Optional: only send to these channels
   * @returns {Promise<Object>} Results per channel
   */
  async dispatch(payload) {
    const results = {};
    const targetChannels = payload.channelFilter
      ? this.channels.filter(ch => payload.channelFilter.includes(ch.name))
      : this.channels;

    for (const channel of targetChannels) {
      try {
        results[channel.name] = await channel.send(payload);
      } catch (err) {
        console.error(`[NotificationDispatcher] Channel ${channel.name} failed:`, err.message);
        results[channel.name] = { success: false, error: err.message };
      }
    }

    return results;
  }

  /**
   * Get list of registered channel names
   */
  getChannelNames() {
    return this.channels.map(ch => ch.name);
  }
}

// Create singleton dispatcher with all channels registered
const dispatcher = new NotificationDispatcher();

// Register active channels
dispatcher.registerChannel(new EmailChannel(emailQueue));
dispatcher.registerChannel(new InAppChannel(Notification));
dispatcher.registerChannel(new SmsChannel());
dispatcher.registerChannel(new ZaloChannel());

module.exports = dispatcher;
