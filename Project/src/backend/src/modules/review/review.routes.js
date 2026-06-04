const express = require('express');
const router = express.Router();
const reviewController = require('./review.controller');
const { authenticateToken, authorize } = require('../../middleware/auth.middleware');

router.get('/organizers/:organizerId', reviewController.listOrganizerReviews);
router.post('/', authenticateToken, authorize('AUDIENCE'), reviewController.createReview);

module.exports = router;
