const express = require('express');
const router = express.Router();
const paymentController = require('./payment.controller');

router.get('/mock-gateway', paymentController.renderMockGateway);
router.post('/webhook', paymentController.handleWebhook);
router.post('/trigger-link', paymentController.triggerPaymentLink);

module.exports = router;
