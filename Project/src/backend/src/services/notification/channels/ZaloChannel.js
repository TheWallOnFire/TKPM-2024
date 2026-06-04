class ZaloChannel {
  constructor() {
    this.name = 'ZALO_OA';
  }

  async send({ userId, phone, templateId, content }) {
    if (!phone) {
      console.warn(`[ZaloChannel] Skipped: No phone number for user ${userId}`);
      return { success: false, reason: 'No phone number for Zalo lookup' };
    }

    if (!process.env.ZALO_WEBHOOK_URL) {
      return { success: false, reason: 'Zalo provider is not configured' };
    }

    const response = await fetch(process.env.ZALO_WEBHOOK_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone, templateId, content })
    });

    if (!response.ok) {
      return { success: false, reason: `Zalo provider returned HTTP ${response.status}` };
    }

    return { success: true };
  }
}

module.exports = ZaloChannel;
