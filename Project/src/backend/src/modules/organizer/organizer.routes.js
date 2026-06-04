const express = require('express');
const router = express.Router();
const organizerController = require('./organizer.controller');
const { authenticateToken, authorize } = require('../../middleware/auth.middleware');

router.get('/dashboard', authenticateToken, authorize('ORGANIZER', 'ADMIN'), organizerController.getDashboard);
router.get('/events', authenticateToken, authorize('ORGANIZER', 'ADMIN'), organizerController.listEvents);

module.exports = router;
