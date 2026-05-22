const express = require('express');
const router = express.Router();
const notificationController = require('./notification.controller');
const { authenticateToken } = require('../../middleware/auth.middleware');

/**
 * @openapi
 * /api/notifications:
 *   get:
 *     summary: Danh sách thông báo của user hiện tại
 *     tags: [General - Notification]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *     responses:
 *       200:
 *         description: Danh sách thông báo kèm unreadCount
 */
router.get('/', authenticateToken, notificationController.listNotifications);

/**
 * @openapi
 * /api/notifications/{id}/read:
 *   put:
 *     summary: Đánh dấu thông báo đã đọc
 *     tags: [General - Notification]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Đã đánh dấu đọc
 */
router.put('/:id/read', authenticateToken, notificationController.markAsRead);

module.exports = router;
