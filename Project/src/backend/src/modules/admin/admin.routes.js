const express = require('express');
const router = express.Router();
const adminController = require('./admin.controller');
const { authenticateToken, authorize } = require('../../middleware/auth.middleware');

// Admin routes have specific role requirements

/**
 * @openapi
 * /api/admin/dashboard:
 *   get:
 *     summary: Thống kê tổng quan hệ thống (ADMIN, ORGANIZER)
 *     tags: [Admin - System]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Tổng quan doanh thu, vé bán, concerts, users
 */
router.get('/dashboard', authenticateToken, authorize('ADMIN', 'ORGANIZER'), adminController.getDashboard);

/**
 * @openapi
 * /api/admin/concerts/{id}/revenue:
 *   get:
 *     summary: Chi tiết doanh thu theo concert (ADMIN, ORGANIZER)
 *     tags: [Admin - Concert]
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
 *         description: Doanh thu concert theo loại vé
 */
router.get('/concerts/:id/revenue', authenticateToken, authorize('ADMIN', 'ORGANIZER'), adminController.getConcertRevenue);

/**
 * @openapi
 * /api/admin/revenue-timeline:
 *   get:
 *     summary: Thống kê doanh thu theo ngày (ADMIN, ORGANIZER)
 *     tags: [Admin - System]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: days
 *         schema:
 *           type: integer
 *           default: 30
 *         description: Số ngày cần lấy thống kê (mặc định 30)
 *     responses:
 *       200:
 *         description: Doanh thu theo ngày, vé bán theo ngày, top concerts
 */
router.get('/revenue-timeline', authenticateToken, authorize('ADMIN', 'ORGANIZER'), adminController.getRevenueTimeline);

router.get('/concerts/pending', authenticateToken, authorize('ADMIN'), adminController.listPendingConcerts);
router.patch('/concerts/:id/approval', authenticateToken, authorize('ADMIN'), adminController.updateConcertApproval);

/**
 * @openapi
 * /api/admin/users:
 *   get:
 *     summary: Danh sách users (ADMIN only)
 *     tags: [Admin - User]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: role
 *         schema:
 *           type: string
 *           enum: [ADMIN, CHECKER, AUDIENCE, ORGANIZER]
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
 *         description: Danh sách users
 */
router.get('/users/summary', authenticateToken, authorize('ADMIN'), adminController.getUserSummary);
router.post('/users', authenticateToken, authorize('ADMIN'), adminController.createUser);
router.get('/users', authenticateToken, authorize('ADMIN'), adminController.listUsers);
router.patch('/users/:id/status', authenticateToken, authorize('ADMIN'), adminController.updateUserStatus);

/**
 * @openapi
 * /api/admin/users/{id}/role:
 *   put:
 *     summary: Thay đổi quyền của user (ADMIN only)
 *     tags: [Admin - User]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               role:
 *                 type: string
 *                 enum: [ADMIN, CHECKER, AUDIENCE, ORGANIZER]
 *     responses:
 *       200:
 *         description: Cập nhật phân quyền thành công
 */
router.put('/users/:id/role', authenticateToken, authorize('ADMIN'), adminController.updateUserRole);

/**
 * @openapi
 * /api/admin/orders:
 *   get:
 *     summary: Xem toàn bộ đơn hàng trong hệ thống (ADMIN, ORGANIZER)
 *     tags: [Admin - Order]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: status
 *         schema:
 *           type: string
 *       - in: query
 *         name: concertId
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Danh sách đơn hàng
 */
router.get('/orders', authenticateToken, authorize('ADMIN', 'ORGANIZER'), adminController.listOrders);

/**
 * @openapi
 * /api/admin/orders/{id}:
 *   get:
 *     summary: Xem chi tiết đơn hàng (ADMIN, ORGANIZER)
 *     tags: [Admin - Order]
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
 *         description: Chi tiết đơn hàng
 */
router.get('/orders/:id', authenticateToken, authorize('ADMIN', 'ORGANIZER'), adminController.getOrderDetails);

module.exports = router;
