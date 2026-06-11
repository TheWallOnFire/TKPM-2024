const express = require('express');
const router = express.Router();
const orderController = require('./order.controller');
const { authenticateToken } = require('../../middleware/auth.middleware');
const { strictOrderRateLimiter } = require('../../middleware/rateLimit.middleware');

/**
 * @openapi
 * /api/orders:
 *   post:
 *     summary: Tạo đơn hàng mua vé
 *     tags: [General - Order]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [concertId, items, idempotencyKey]
 *             properties:
 *               concertId:
 *                 type: string
 *                 example: e0000000-0000-0000-0000-000000000001
 *               idempotencyKey:
 *                 type: string
 *                 example: order-user1-1716283200000
 *               items:
 *                 type: array
 *                 items:
 *                   type: object
 *                   required: [ticketTypeId, quantity]
 *                   properties:
 *                     ticketTypeId:
 *                       type: string
 *                     quantity:
 *                       type: integer
 *                       minimum: 1
 *     responses:
 *       201:
 *         description: Đơn hàng đã tạo thành công
 *       400:
 *         description: Lỗi validation hoặc hết vé
 */
/**
 * @openapi
 * /api/orders/validate-cart:
 *   post:
 *     summary: Kiểm tra giỏ hàng có hợp lệ không
 *     tags: [General - Order]
 *     security:
 *       - bearerAuth: []
 */
router.post('/validate-cart', authenticateToken, orderController.validateCart);

router.post('/', authenticateToken, strictOrderRateLimiter, orderController.createOrder);

/**
 * @openapi
 * /api/orders:
 *   get:
 *     summary: Danh sách đơn hàng của user hiện tại
 *     tags: [General - Order]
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
 *         description: Danh sách đơn hàng
 */
router.get('/', authenticateToken, orderController.listOrders);

/**
 * @openapi
 * /api/orders/{id}:
 *   get:
 *     summary: Chi tiết đơn hàng
 *     tags: [General - Order]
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
router.get('/:id', authenticateToken, orderController.getOrder);

/**
 * @openapi
 * /api/orders/{id}/pay:
 *   post:
 *     summary: Kích hoạt thanh toán đơn hàng
 *     tags: [General - Order]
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
 *         description: Đường dẫn thanh toán
 */
router.post('/:id/pay', authenticateToken, orderController.payOrder);

/**
 * @openapi
 * /api/orders/{id}/cancel:
 *   post:
 *     summary: Hủy đơn hàng chủ động
 *     tags: [General - Order]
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
 *         description: Đơn hàng đã hủy thành công
 *       400:
 *         description: Đơn hàng không thể hủy
 */
router.post('/:id/cancel', authenticateToken, orderController.cancelOrder);

module.exports = router;