/* eslint-env jest */
const notificationController = require('../src/modules/notification/notification.controller');
const { Notification } = require('../src/models');

jest.mock('../src/models', () => ({
  Notification: {
    findAndCountAll: jest.fn(),
    count: jest.fn(),
    findOne: jest.fn()
  }
}));

describe('Notification Controller', () => {
  let req, res;

  beforeEach(() => {
    jest.clearAllMocks();
    req = { query: {}, params: {}, user: { id: 'user-1' } };
    res = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn()
    };
  });

  describe('listNotifications', () => {
    it('should return list of notifications and unread count', async () => {
      Notification.findAndCountAll.mockResolvedValueOnce({ count: 2, rows: [{ id: 'e0000000-0000-0000-0000-000000000001' }, { id: 'n-2' }] });
      Notification.count.mockResolvedValueOnce(1); // 1 unread

      await notificationController.listNotifications(req, res);
      
      expect(Notification.findAndCountAll).toHaveBeenCalled();
      expect(Notification.count).toHaveBeenCalled();
      expect(res.json).toHaveBeenCalledWith(expect.objectContaining({
        notifications: expect.any(Array),
        unreadCount: 1,
        pagination: expect.any(Object)
      }));
    });

    it('should return 500 on database error during listNotifications', async () => {
      Notification.findAndCountAll.mockRejectedValueOnce(new Error('DB Error'));

      await notificationController.listNotifications(req, res);
      expect(res.status).toHaveBeenCalledWith(500);
    });
  });

  describe('markAsRead', () => {
    it('should return 404 if notification not found', async () => {
      req.params = { id: 'e0000000-0000-0000-0000-000000000001' };
      Notification.findOne.mockResolvedValueOnce(null);

      await notificationController.markAsRead(req, res);
      expect(res.status).toHaveBeenCalledWith(404);
    });

    it('should mark notification as read', async () => {
      req.params = { id: 'e0000000-0000-0000-0000-000000000001' };
      const mockNotif = { id: 'e0000000-0000-0000-0000-000000000001', status: 'PENDING', save: jest.fn() };
      Notification.findOne.mockResolvedValueOnce(mockNotif);

      await notificationController.markAsRead(req, res);
      
      expect(mockNotif.status).toBe('READ');
      expect(mockNotif.save).toHaveBeenCalled();
      expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ message: expect.any(String) }));
    });

    it('should return 400 if notification ID is invalid', async () => {
      req.params = { id: 'invalid-id' };
      await notificationController.markAsRead(req, res);
      expect(res.status).toHaveBeenCalledWith(400);
    });

    it('should return 500 on database error during markAsRead', async () => {
      req.params = { id: 'a0000000-0000-0000-0000-000000000001' };
      Notification.findOne.mockRejectedValueOnce(new Error('DB Error'));

      await notificationController.markAsRead(req, res);
      expect(res.status).toHaveBeenCalledWith(500);
    });
  });
});
