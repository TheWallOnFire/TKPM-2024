class SmsChannel {
  constructor() {
    this.name = 'SMS';
  }

  async send({ userId, phone, content }) {
    if (!phone) {
      console.warn(`[SmsChannel] Skipped: No phone number for user ${userId}`);
      return { success: false, reason: 'No phone number' };
    }

    if (!process.env.SMS_WEBHOOK_URL) {
      return { success: false, reason: 'SMS provider is not configured' };
    }

    const response = await fetch(process.env.SMS_WEBHOOK_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone, content })
    });

    if (!response.ok) {
      return { success: false, reason: `SMS provider returned HTTP ${response.status}` };
    }

    return { success: true };
  }
}

module.exports = SmsChannel;
