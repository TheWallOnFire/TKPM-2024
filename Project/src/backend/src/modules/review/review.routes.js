const express = require('express');
const router = express.Router();
const reviewController = require('./review.controller');
const { authenticateToken, authorize } = require('../../middleware/auth.middleware');

/**
 * @openapi
 * /api/reviews/organizers/{organizerId}:
 *   get:
 *     summary: Danh sách đánh giá của một Organizer
 *     tags: [General - Concert]
 *     parameters:
 *       - in: path
 *         name: organizerId
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Trả về danh sách reviews
 */
router.get('/organizers/:organizerId', reviewController.listOrganizerReviews);

/**
 * @openapi
 * /api/reviews:
 *   post:
 *     summary: Viết đánh giá cho Organizer
 *     tags: [General - Concert]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       201:
 *         description: Đánh giá thành công
 */
router.post('/', authenticateToken, authorize('AUDIENCE'), reviewController.createReview);

module.exports = router;
