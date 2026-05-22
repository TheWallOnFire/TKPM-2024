const express = require('express');
const router = express.Router();
const ticketController = require('./ticket.controller');
const { authenticateToken } = require('../../middleware/auth.middleware');

/**
 * @openapi
 * /api/tickets:
 *   get:
 *     summary: Danh sách vé của user hiện tại
 *     tags: [General - Ticket]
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
 *         description: Danh sách vé
 */
router.get('/', authenticateToken, ticketController.listTickets);

/**
 * @openapi
 * /api/tickets/{id}:
 *   get:
 *     summary: Chi tiết vé + QR code
 *     tags: [General - Ticket]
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
 *         description: Chi tiết vé
 *       404:
 *         description: Vé không tồn tại
 */
router.get('/:id', authenticateToken, ticketController.getTicket);

module.exports = router;
