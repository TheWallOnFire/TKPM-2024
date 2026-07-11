const express = require('express');
const router = express.Router();
const organizerController = require('./organizer.controller');
const { authenticateToken, authorize } = require('../../middleware/auth.middleware');

/**
 * @openapi
 * /api/organizer/dashboard:
 *   get:
 *     summary: Lấy dữ liệu thống kê Dashboard của Organizer
 *     tags: [Admin - System]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Trả về thống kê doanh thu và vé
 */
router.get('/dashboard', authenticateToken, authorize('ORGANIZER', 'ADMIN'), organizerController.getDashboard);

/**
 * @openapi
 * /api/organizer/events:
 *   get:
 *     summary: Lấy danh sách các sự kiện do Organizer quản lý
 *     tags: [Admin - Concert]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Danh sách sự kiện
 */
router.get('/events', authenticateToken, authorize('ORGANIZER', 'ADMIN'), organizerController.listEvents);

module.exports = router;
