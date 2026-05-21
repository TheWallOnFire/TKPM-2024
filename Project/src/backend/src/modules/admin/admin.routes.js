const express = require('express');
const router = express.Router();
const adminController = require('./admin.controller');
const { authenticateToken, authorize } = require('../../middleware/auth.middleware');

// All admin routes require ADMIN role
router.use(authenticateToken, authorize('ADMIN'));

/**
 * @openapi
 * /api/admin/dashboard:
 *   get:
 *     summary: Thống kê tổng quan hệ thống (ADMIN only)
 *     tags: [Admin]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Tổng quan doanh thu, vé bán, concerts, users
 */
router.get('/dashboard', adminController.getDashboard);

/**
 * @openapi
 * /api/admin/concerts/{id}/revenue:
 *   get:
 *     summary: Chi tiết doanh thu theo concert (ADMIN only)
 *     tags: [Admin]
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
router.get('/concerts/:id/revenue', adminController.getConcertRevenue);

/**
 * @openapi
 * /api/admin/users:
 *   get:
 *     summary: Danh sách users (ADMIN only)
 *     tags: [Admin]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: role
 *         schema:
 *           type: string
 *           enum: [ADMIN, CHECKER, AUDIENCE]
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
router.get('/users', adminController.listUsers);

module.exports = router;
