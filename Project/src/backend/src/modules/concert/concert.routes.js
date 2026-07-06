const express = require('express');
const router = express.Router();
const concertController = require('./concert.controller');
const { authenticateToken, authorize } = require('../../middleware/auth.middleware');

// ========== Public Routes ==========

/**
 * @openapi
 * /api/concerts:
 *   get:
 *     summary: Danh sách concerts (public, cached)
 *     tags: [General - Concert]
 *     parameters:
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           default: 1
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 10
 *       - in: query
 *         name: search
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Danh sách concerts với phân trang
 */
router.get('/', concertController.listConcerts);


/**
 * @openapi
 * /api/concerts/{id}:
 *   get:
 *     summary: Chi tiết concert (public, cached)
 *     tags: [General - Concert]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Chi tiết concert kèm ticket types
 *       404:
 *         description: Không tìm thấy concert
 */
router.get('/:id', concertController.getConcert);

/**
 * @openapi
 * /api/concerts/{id}/ticket-types:
 *   get:
 *     summary: Lấy trạng thái vé theo thời gian thực (dành cho polling)
 *     tags: [General - Concert]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Mảng các loại vé và số lượng còn lại
 *       404:
 *         description: Không tìm thấy concert
 */
router.get('/:id/ticket-types', concertController.getTicketTypes);

// ========== Admin Routes ==========

/**
 * @openapi
 * /api/concerts:
 *   post:
 *     summary: Tạo concert mới (ADMIN only)
 *     tags: [Admin - Concert]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [title, venue, eventDate, saleStartDate]
 *             properties:
 *               title:
 *                 type: string
 *               venue:
 *                 type: string
 *               eventDate:
 *                 type: string
 *                 format: date-time
 *               saleStartDate:
 *                 type: string
 *                 format: date-time
 *               ticketTypes:
 *                 type: array
 *                 items:
 *                   type: object
 *                   properties:
 *                     name:
 *                       type: string
 *                     price:
 *                       type: number
 *                     totalQuantity:
 *                       type: integer
 *                     maxPerUser:
 *                       type: integer
 *                     zoneId:
 *                       type: string
 *     responses:
 *       201:
 *         description: Concert đã tạo
 */
router.post('/', authenticateToken, authorize('ADMIN', 'ORGANIZER'), concertController.createConcert);

/**
 * @openapi
 * /api/concerts/{id}:
 *   put:
 *     summary: Cập nhật concert (ADMIN only)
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
 *         description: Concert đã cập nhật
 */
router.put('/:id', authenticateToken, authorize('ADMIN', 'ORGANIZER'), concertController.updateConcert);

/**
 * @openapi
 * /api/concerts/{id}:
 *   delete:
 *     summary: Hủy concert (ADMIN only)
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
 *         description: Concert đã hủy
 */
router.delete('/:id', authenticateToken, authorize('ADMIN', 'ORGANIZER'), concertController.deleteConcert);





module.exports = router;
