const express = require('express');
const router = express.Router();
const paymentController = require('./payment.controller');

/**
 * @swagger
 * tags: [System - Payment]
 */

router.post('/webhook', paymentController.handleWebhook);
router.post('/trigger-link', paymentController.triggerPaymentLink);
router.post('/mark-validating/:id', paymentController.markValidating);

module.exports = router;
