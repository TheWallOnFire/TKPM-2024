const express = require('express');
const router = express.Router();
const paymentController = require('./payment.controller');

/**
 * @openapi
 * /api/payments/webhook:
 *   post:
 *     summary: Webhook xử lý thanh toán từ Cổng
 *     tags: [System - Payment]
 *     responses:
 *       200:
 *         description: OK
 */
router.post('/webhook', paymentController.handleWebhook);

/**
 * @openapi
 * /api/payments/trigger-link:
 *   post:
 *     summary: Tạo link thanh toán
 *     tags: [System - Payment]
 *     responses:
 *       200:
 *         description: Trả về URL thanh toán
 */
router.post('/trigger-link', paymentController.triggerPaymentLink);

/**
 * @openapi
 * /api/payments/mark-validating/{id}:
 *   post:
 *     summary: Đánh dấu đơn hàng đang chờ xác nhận
 *     tags: [System - Payment]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Trạng thái đổi thành VALIDATING
 */
router.post('/mark-validating/:id', paymentController.markValidating);

/**
 * @openapi
 * /api/payments/validate-return:
 *   post:
 *     summary: Xác thực return url sau thanh toán
 *     tags: [System - Payment]
 *     responses:
 *       200:
 *         description: Trả về trạng thái xác thực
 */
router.post('/validate-return', paymentController.validateReturn);

module.exports = router;
