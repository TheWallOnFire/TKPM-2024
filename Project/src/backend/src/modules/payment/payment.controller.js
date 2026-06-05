const { Order, OrderItem, TicketType, sequelize } = require('../../models');
const Redis = require('ioredis');

const redisHost = process.env.REDIS_HOST || 'localhost';
const redisPort = parseInt(process.env.REDIS_PORT || '6379', 10);
const redis = new Redis({ host: redisHost, port: redisPort });

exports.handleWebhook = async (req, res) => {
  const { orderId, status, paymentRef, paymentMethod } = req.body;
  console.log(`[Payment Webhook] Received Order: ${orderId}, Status: ${status}`);

  if (!orderId || !status) {
    return res.status(400).json({ error: 'Missing required parameters: orderId, status' });
  }

  // Verify signature using the factory pattern
  try {
    const { getPaymentGateway } = require('./gateways/payment.factory');
    const provider = paymentMethod || process.env.PAYMENT_PROVIDER || 'MOCK';
    const gateway = getPaymentGateway(provider);

    if (!gateway.verifyWebhookSignature(req.body)) {
      return res.status(400).json({ error: 'Invalid webhook signature' });
    }
  } catch (err) {
    console.error(`[Payment Webhook] Gateway error: ${err.message}`);
    return res.status(500).json({ error: 'Gateway configuration error' });
  }

  const transaction = await sequelize.transaction();

  try {
    const order = await Order.findByPk(orderId, {
      include: [{ model: OrderItem, as: 'items' }],
      transaction
    });

    if (!order) {
      await transaction.rollback();
      return res.status(404).json({ error: 'Order not found' });
    }

    if (order.status !== 'PENDING') {
      await transaction.rollback();
      return res.json({ message: 'Order was already processed', currentStatus: order.status });
    }

    if (status === 'PAID' || status === 'SUCCESS') {
      order.status = 'SUCCESS';
      order.paymentMethod = paymentMethod || process.env.PAYMENT_PROVIDER || 'ONLINE_GATEWAY';
      order.paymentRef = paymentRef;
      order.paidAt = new Date();
      await order.save({ transaction });

      const { Transaction } = require('../../models');
      await Transaction.create({
        orderId: order.id,
        gateway: paymentMethod || process.env.PAYMENT_PROVIDER || 'ONLINE_GATEWAY',
        gatewayTransactionId: paymentRef || `mock_txn_${Date.now()}`,
        amount: order.totalAmount,
        status: 'SUCCESS',
        payload: req.body
      }, { transaction });

      for (const item of order.items) {
        await TicketType.decrement({ remainingQuantity: item.quantity }, {
          where: { id: item.ticketTypeId },
          transaction
        });
      }

      await transaction.commit();
      console.log(`[Payment Webhook] Order ${orderId} marked as PAID. Enqueued ticket generation.`);

      const { ticketQueue } = require('../../config/queue');
      await ticketQueue.add('generate-tickets', { orderId: order.id });

      const io = req.app.get('io');
      if (io) {
        for (const item of order.items) {
          const tt = await TicketType.findByPk(item.ticketTypeId);
          if (tt) {
            io.to(`concert:${order.concertId}`).emit('ticketUpdate', {
              concertId: order.concertId,
              ticketTypeId: tt.id,
              remainingQuantity: tt.remainingQuantity
            });
          }
        }
      }

      return res.json({ success: true, message: 'Payment webhook processed successfully' });
    }

    order.status = 'CANCEL';
    await order.save({ transaction });

    const { Transaction } = require('../../models');
    await Transaction.create({
      orderId: order.id,
      gateway: paymentMethod || process.env.PAYMENT_PROVIDER || 'ONLINE_GATEWAY',
      gatewayTransactionId: paymentRef || `mock_txn_${Date.now()}`,
      amount: order.totalAmount,
      status: 'CANCEL',
      payload: req.body
    }, { transaction });

    for (const item of order.items) {
      const redisKey = `concert:${order.concertId}:ticket:${item.ticketTypeId}:stock`;
      await redis.incrby(redisKey, item.quantity);

      if (order.userId) {
        const userLimitKey = `user:${order.userId}:concert:${order.concertId}:ticket:${item.ticketTypeId}:purchased`;
        await redis.decrby(userLimitKey, item.quantity);
      }
    }

    await transaction.commit();
    return res.json({ success: true, message: 'Payment marked as failed, stock reverted' });
  } catch (err) {
    if (transaction.finished !== 'commit' && transaction.finished !== 'rollback') {
      await transaction.rollback();
    }
    console.error('[Payment Webhook] Transaction Error:', err);
    return res.status(500).json({ error: 'Internal Server Error during webhook processing' });
  }
};

exports.triggerPaymentLink = async (req, res) => {
  const { orderId, totalAmount } = req.body;
  if (!orderId || !totalAmount) {
    return res.status(400).json({ error: 'Missing orderId or totalAmount' });
  }

  const { createPaymentLink } = require('../../services/paymentService');

  try {
    const result = await createPaymentLink(orderId, totalAmount);
    return res.json(result);
  } catch (err) {
    console.error('[Payment Router] Payment Link trigger error:', err);
    return res.status(500).json({ error: err.message });
  }
};

exports.markValidating = async (req, res) => {
  const { id } = req.params;
  try {
    const order = await Order.findByPk(id);
    if (!order) return res.status(404).json({ error: 'Order not found' });
    if (order.status === 'PENDING') {
      order.status = 'VALIDATING';
      await order.save();
    }
    return res.json({ success: true, order });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
};
