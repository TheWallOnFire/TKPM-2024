const { Order, OrderItem, TicketType, sequelize, User, UserProfile, Ticket } = require('../../models');
const { emailQueue } = require('../../config/queue');
const crypto = require('crypto');
const Redis = require('ioredis');

async function sendPostPurchaseEmail(order) {
  try {
    const user = await User.findByPk(order.userId, {
      include: [{ model: UserProfile, as: 'profile' }]
    });

    if (user && user.email) {
      const userName = user.profile?.fullName || 'Khách hàng';
      const totalQuantity = order.items.reduce((sum, item) => sum + item.quantity, 0);
      let qrContent = '\n\nVui lòng đăng nhập vào ứng dụng TicketBox để kiểm tra và lấy mã QR Code vào cửa.';

      if (totalQuantity === 1) {
        const ticketItem = order.items[0];
        const qrCode = crypto.randomUUID();
        
        await Ticket.create({
          orderId: order.id,
          ticketTypeId: ticketItem.ticketTypeId,
          userId: order.userId,
          qrCode: qrCode,
          status: 'VALID'
        });
        
        qrContent = `\n\nVui lòng mang theo mã QR sau đây để check-in tại cửa:\nQR CODE: ${qrCode}`;
      }

      await emailQueue.add('send-ticket-email', {
        email: user.email,
        subject: `[TicketBox] Xác nhận thanh toán thành công - Đơn hàng #${order.id.substring(0, 8)}`,
        content: `Xin chào ${userName},\n\nCảm ơn bạn đã mua vé. Đơn hàng #${order.id.substring(0, 8)} trị giá ${parseFloat(order.totalAmount).toLocaleString('vi-VN')}đ đã được thanh toán thành công.${qrContent}\n\nChúc bạn một sự kiện vui vẻ!`
      });
      console.log(`[Payment] Queued purchase email for order ${order.id}`);
    }
  } catch (err) {
    console.error(`[Payment] Failed to send email for order ${order.id}:`, err);
  }
}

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
      order.status = 'PAID';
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

      // In 3NF, stock is computed dynamically — no remainingQuantity to decrement
      // Redis stock was already decremented during order creation

      await transaction.commit();
      console.log(`[Payment Webhook] Order ${orderId} marked as PAID.`);

      // Send the post-purchase email asynchronously
      sendPostPurchaseEmail(order).catch(console.error);
      
      const io = req.app.get('io');
      if (io) {
        for (const item of order.items) {
          const tt = await TicketType.findByPk(item.ticketTypeId);
          if (tt) {
            io.to(`concert:${order.concertId}`).emit('ticketUpdate', {
              concertId: order.concertId,
              ticketTypeId: tt.id,
              remainingQuantity: tt.totalQuantity // Approximation; real value from Redis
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

exports.validateReturn = async (req, res) => {
  const { orderId, amount, signature, paymentMethod } = req.body;

  if (!orderId || !signature) {
    return res.status(400).json({ success: false, error: 'Missing required parameters on Return URL' });
  }

  try {
    // ---------------------------------------------------------
    // Layer 1: Signature Verification (Hash check)
    // ---------------------------------------------------------
    const { getPaymentGateway } = require('./gateways/payment.factory');
    const provider = paymentMethod || process.env.PAYMENT_PROVIDER || 'MOCK';
    const gateway = getPaymentGateway(provider);

    // Using the same webhook verification logic for the return URL payload
    if (!gateway.verifyWebhookSignature(req.body)) {
      return res.status(400).json({ success: false, error: 'Layer 1: Invalid Signature. Data may be tampered.' });
    }

    // ---------------------------------------------------------
    // Layer 2: Check Payment Status directly with Gateway
    // ---------------------------------------------------------
    const gatewayStatus = await gateway.checkPaymentStatus(orderId);
    if (!gatewayStatus || gatewayStatus.status !== 'SUCCESS') {
      return res.status(400).json({ success: false, error: 'Layer 2: Gateway did not confirm this payment as successful.' });
    }

    // ---------------------------------------------------------
    // Layer 3: Database Integrity Check & Transaction Commit
    // ---------------------------------------------------------
    const transaction = await sequelize.transaction();
    try {
      const order = await Order.findByPk(orderId, {
        include: [{ model: OrderItem, as: 'items' }],
        transaction
      });

      if (!order) {
        await transaction.rollback();
        return res.status(404).json({ success: false, error: 'Layer 3: Order not found in database.' });
      }

      // Check amount matching
      if (amount && parseInt(amount) !== parseInt(order.totalAmount)) {
        await transaction.rollback();
        return res.status(400).json({ success: false, error: 'Layer 3: Payment amount mismatch.' });
      }

      if (order.status === 'PAID') {
        // Already processed by webhook
        await transaction.rollback();
        return res.json({ success: true, message: 'Order was already processed by webhook', order });
      }

      // Update to PAID
      order.status = 'PAID';
      order.paymentMethod = provider;
      order.paidAt = new Date();
      await order.save({ transaction });

      const { Transaction } = require('../../models');
      await Transaction.create({
        orderId: order.id,
        gateway: provider,
        gatewayTransactionId: `txn_ret_${Date.now()}`,
        amount: order.totalAmount,
        status: 'SUCCESS',
        payload: req.body
      }, { transaction });

      await transaction.commit();

      // Send the post-purchase email asynchronously
      sendPostPurchaseEmail(order).catch(console.error);

      return res.json({ success: true, message: '3-Layer Validation Passed. Order is PAID.', order });

    } catch (err) {
      if (transaction.finished !== 'commit' && transaction.finished !== 'rollback') {
        await transaction.rollback();
      }
      throw err;
    }

  } catch (error) {
    console.error('[Return Validation Error]:', error);
    return res.status(500).json({ success: false, error: 'Internal Server Error during validation' });
  }
};
