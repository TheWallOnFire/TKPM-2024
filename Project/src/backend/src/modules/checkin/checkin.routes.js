const express = require('express');
const router = express.Router();
const checkinController = require('./checkin.controller');
const { authenticateToken, authorize } = require('../../middleware/auth.middleware');

router.get('/events', authenticateToken, authorize('CHECKER', 'ADMIN'), checkinController.listCheckinEvents);
router.get('/recent', authenticateToken, authorize('CHECKER', 'ADMIN'), checkinController.getRecentScans);
router.get('/offline-bundle/:concertId', authenticateToken, authorize('CHECKER', 'ADMIN'), checkinController.getOfflineBundle);
router.get('/search', authenticateToken, authorize('CHECKER', 'ADMIN', 'ORGANIZER'), checkinController.searchTickets);

/**
 * @openapi
 * /api/checkin/verify:
 *   post:
 *     summary: Quét QR hoặc xác thực khách mời để check-in
 *     tags: [Staff - Check-in]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               qrCode:
 *                 type: string
 *                 description: Mã QR trên vé
 *               guestId:
 *                 type: string
 *                 description: ID khách mời (nếu check-in guest)
 *               deviceId:
 *                 type: string
 *                 description: ID thiết bị quét
 *     responses:
 *       200:
 *         description: Check-in thành công
 *       404:
 *         description: Vé/Khách mời không tồn tại
 *       409:
 *         description: Đã check-in rồi
 */
router.post('/verify', authenticateToken, authorize('CHECKER', 'ADMIN'), checkinController.verifyCheckin);
router.patch('/guests/:guestId/status', authenticateToken, authorize('CHECKER', 'ADMIN'), checkinController.updateGuestAttendance);

/**
 * @openapi
 * /api/checkin/sync:
 *   post:
 *     summary: Đồng bộ batch check-in offline từ PWA
 *     tags: [Staff - Check-in]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [records]
 *             properties:
 *               records:
 *                 type: array
 *                 items:
 *                   type: object
 *                   properties:
 *                     qrCode:
 *                       type: string
 *                     guestId:
 *                       type: string
 *                     checkedAt:
 *                       type: string
 *                       format: date-time
 *                     deviceId:
 *                       type: string
 *     responses:
 *       200:
 *         description: Kết quả đồng bộ
 */
router.post('/sync', authenticateToken, authorize('CHECKER', 'ADMIN'), checkinController.syncOfflineCheckins);

/**
 * @openapi
 * /api/checkin/stats/{concertId}:
 *   get:
 *     summary: Thống kê check-in theo concert
 *     tags: [Staff - Check-in]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: concertId
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Thống kê check-in (tổng, theo zone, khách mời)
 */
router.get('/stats/:concertId', authenticateToken, authorize('CHECKER', 'ADMIN'), checkinController.getCheckinStats);

module.exports = router;
