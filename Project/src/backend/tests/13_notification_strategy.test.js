/* eslint-env jest */
const NotificationDispatcher = require('../src/services/notification/NotificationDispatcher');
const EmailChannel = require('../src/services/notification/channels/EmailChannel');
const InAppChannel = require('../src/services/notification/channels/InAppChannel');
const SmsChannel = require('../src/services/notification/channels/SmsChannel');
const ZaloChannel = require('../src/services/notification/channels/ZaloChannel');

jest.mock('../src/config/db', () => ({
  define: jest.fn((name, attributes, options) => ({
    name, attributes, options,
    hasMany: jest.fn(), belongsTo: jest.fn(), hasOne: jest.fn(), belongsToMany: jest.fn()
  }))
}));
jest.mock('../src/config/queue', () => ({
  emailQueue: { add: jest.fn() },
  csvImportQueue: { add: jest.fn() },
  aiBioQueue: { add: jest.fn() },
  orderExpiryQueue: { add: jest.fn() },
  ticketGenerationQueue: { add: jest.fn() }
}));
jest.mock('../src/config/redis', () => ({
  redis: { on: jest.fn(), get: jest.fn(), set: jest.fn() },
  deleteCache: jest.fn(),
  deleteCachePattern: jest.fn()
}));

describe('Notification Strategy', () => {
  describe('Channels', () => {
    it('EmailChannel should enqueue job', async () => {
      const mockQueue = { add: jest.fn().mockResolvedValue({ id: 'job-1' }) };
      const channel = new EmailChannel(mockQueue);

      const result = await channel.send({ email: 'test@test.com', subject: 'Test', content: 'Hello' });
      expect(result).toEqual({ success: true, jobId: 'job-1' });
      expect(mockQueue.add).toHaveBeenCalled();
    });

    it('EmailChannel should skip if no email', async () => {
      const mockQueue = { add: jest.fn() };
      const channel = new EmailChannel(mockQueue);

      const result = await channel.send({ userId: 'u1' });
      expect(result.success).toBe(false);
      expect(mockQueue.add).not.toHaveBeenCalled();
    });

    it('InAppChannel should create DB record', async () => {
      const mockModel = { create: jest.fn().mockResolvedValue({ id: 'notif-1' }) };
      const channel = new InAppChannel(mockModel);

      const result = await channel.send({ userId: 'u1', content: 'Hello' });
      expect(result).toEqual({ success: true, notificationId: 'notif-1' });
      expect(mockModel.create).toHaveBeenCalled();
    });

    it('SmsChannel should return false if webhook not configured', async () => {
      const channel = new SmsChannel();
      const result = await channel.send({ phone: '123', content: 'test content' });
      expect(result.success).toBe(false);
      expect(result.reason).toBe('SMS provider is not configured');
    });

    it('ZaloChannel should return false if webhook not configured', async () => {
      const channel = new ZaloChannel();
      const result = await channel.send({ phone: '123', content: 'test content' });
      expect(result.success).toBe(false);
      expect(result.reason).toBe('Zalo provider is not configured');
    });
  });

  describe('NotificationDispatcher', () => {
    it('should register channels and return names', () => {
      const names = NotificationDispatcher.getChannelNames();
      expect(names).toContain('EMAIL');
      expect(names).toContain('IN_APP');
      expect(names).toContain('SMS');
      expect(names).toContain('ZALO_OA');
    });

    it('should dispatch to all channels by default', async () => {
      const mockChannel1 = { name: 'CH1', send: jest.fn().mockResolvedValue({ success: true }) };
      const mockChannel2 = { name: 'CH2', send: jest.fn().mockResolvedValue({ success: true }) };

      // Clear existing for test
      NotificationDispatcher.channels = [];
      NotificationDispatcher.registerChannel(mockChannel1);
      NotificationDispatcher.registerChannel(mockChannel2);

      const payload = { userId: '1', content: 'test' };
      const results = await NotificationDispatcher.dispatch(payload);

      expect(mockChannel1.send).toHaveBeenCalledWith(payload);
      expect(mockChannel2.send).toHaveBeenCalledWith(payload);
      expect(results).toEqual({
        CH1: { success: true },
        CH2: { success: true }
      });
    });

    it('should dispatch only to specified channels if channelFilter is provided', async () => {
      const mockChannel1 = { name: 'CH1', send: jest.fn().mockResolvedValue({ success: true }) };
      const mockChannel2 = { name: 'CH2', send: jest.fn().mockResolvedValue({ success: true }) };

      NotificationDispatcher.channels = [];
      NotificationDispatcher.registerChannel(mockChannel1);
      NotificationDispatcher.registerChannel(mockChannel2);

      const payload = { userId: '1', content: 'test', channelFilter: ['CH1'] };
      const results = await NotificationDispatcher.dispatch(payload);

      expect(mockChannel1.send).toHaveBeenCalledWith(payload);
      expect(mockChannel2.send).not.toHaveBeenCalled();
      expect(results).toHaveProperty('CH1');
      expect(results).not.toHaveProperty('CH2');
    });

    it('should handle channel errors gracefully', async () => {
      const mockChannel1 = { name: 'CH1', send: jest.fn().mockRejectedValue(new Error('Send failed')) };

      NotificationDispatcher.channels = [];
      NotificationDispatcher.registerChannel(mockChannel1);

      const results = await NotificationDispatcher.dispatch({ userId: '1' });
      expect(results).toEqual({ CH1: { success: false, error: 'Send failed' } });
    });
  });
});
