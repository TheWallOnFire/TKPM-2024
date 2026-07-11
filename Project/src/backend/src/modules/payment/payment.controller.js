const { Order, OrderItem, TicketType, Concert, sequelize, User, UserProfile, Ticket } = require('../../models');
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

      const orderIdShort = order.id.substring(0, 8);
      const amountStr = parseFloat(order.totalAmount).toLocaleString('vi-VN');
      
      let htmlContent = `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; color: #333; line-height: 1.6;">
          <h2 style="color: #6441A5;">Xin chào ${userName},</h2>
          <p>Cảm ơn bạn đã mua vé trên hệ thống TicketBox.</p>
          <p>Đơn hàng <strong>#${orderIdShort}</strong> trị giá <strong>${amountStr}đ</strong> đã được thanh toán thành công.</p>
      `;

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
        htmlContent += `
          <div style="background-color: #f8f9fa; padding: 20px; text-align: center; border-radius: 8px; margin: 20px 0; border: 1px solid #ddd;">
            <p style="margin-top: 0; font-weight: bold; color: #444;">Vui lòng xuất trình mã QR này để check-in tại cửa:</p>
            <img src="https://quickchart.io/qr?text=${qrCode}&size=300&margin=1" alt="QR Code" style="width: 250px; height: 250px; border-radius: 10px; border: 2px solid #ccc;" />
            <p style="font-family: monospace; color: #666; font-size: 12px; margin-bottom: 0; margin-top: 10px;">${qrCode}</p>
          </div>
        `;
      } else {
        htmlContent += `
          <div style="background-color: #f8f9fa; padding: 20px; text-align: center; border-radius: 8px; margin: 20px 0; border: 1px solid #ddd;">
            <p style="margin: 0; font-weight: bold; color: #444;">Vui lòng đăng nhập vào ứng dụng TicketBox để kiểm tra và lấy mã QR Code vào cửa.</p>
          </div>
        `;
      }

      htmlContent += `
          <p>Chúc bạn có một trải nghiệm sự kiện tuyệt vời!</p>
          <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;" />
          <p style="font-size: 12px; color: #999; text-align: center;">TicketBox Team</p>
        </div>
      `;

      await emailQueue.add('send-ticket-email', {
        email: user.email,
        subject: `[TicketBox] Xác nhận thanh toán thành công - Đơn hàng #${orderIdShort}`,
        content: `Xin chào ${userName},\n\nCảm ơn bạn đã mua vé. Đơn hàng #${orderIdShort} trị giá ${amountStr}đ đã được thanh toán thành công.${qrContent}\n\nChúc bạn một sự kiện vui vẻ!`,
        html: htmlContent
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
  const isMomo = !!req.body.partnerCode;
  const orderId = req.body.orderId || req.body.vnp_TxnRef;
  const status = isMomo ? (parseInt(req.body.resultCode) === 0 ? 'SUCCESS' : 'FAILED') : req.body.status;
  const paymentRef = isMomo ? req.body.transId : req.body.paymentRef;
  const paymentMethod = req.body.paymentMethod || (isMomo ? 'MOMO' : (req.body.vnp_TxnRef ? 'VNPAY' : 'MOCK'));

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
  // Support both MOCK gateway keys, VNPay gateway keys, and MoMo keys
  const orderId = req.body.orderId || req.body.vnp_TxnRef;
  const signature = req.body.signature || req.body.vnp_SecureHash;
  // vnp_Amount is multiplied by 100 on VNPay, so divide by 100
  const amount = req.body.amount || (req.body.vnp_Amount ? parseInt(req.body.vnp_Amount) / 100 : undefined);
  const paymentMethod = req.body.paymentMethod || (req.body.vnp_TxnRef ? 'VNPAY' : (req.body.partnerCode ? 'MOMO' : 'MOCK'));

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

    if (!gateway.verifyWebhookSignature(req.body)) {
      return res.status(400).json({ success: false, error: 'Layer 1: Invalid Signature. Data may be tampered.' });
    }

    // Determine if the payment was actually successful based on authentic payload
    let isSuccessPayload = false;
    const paymentRef = req.body.vnp_TransactionNo || req.body.transId || `txn_ret_${Date.now()}`;
    
    if (provider === 'VNPAY') {
      isSuccessPayload = req.body.vnp_ResponseCode === '00';
    } else if (provider === 'MOMO') {
      isSuccessPayload = parseInt(req.body.resultCode) === 0;
    } else {
      isSuccessPayload = req.body.status === 'SUCCESS' || !req.body.status;
    }

    // ---------------------------------------------------------
    // Layer 2: Database Integrity Check & Transaction Commit
    // ---------------------------------------------------------
    const transaction = await sequelize.transaction();
    try {
      const order = await Order.findByPk(orderId, {
        include: [
          { 
            model: OrderItem, 
            as: 'items',
            include: [{ model: TicketType, attributes: ['name'] }]
          },
          {
            model: Concert,
            attributes: ['id', 'title', 'eventDate', 'coverImage']
          }
        ],
        transaction
      });

      if (!order) {
        await transaction.rollback();
        return res.status(404).json({ success: false, error: 'Layer 2: Order not found in database.' });
      }

      if (order.status === 'PAID' || order.status === 'SUCCESS' || order.status === 'CANCEL') {
        // Already processed by webhook
        await transaction.rollback();
        return res.json({ 
          success: order.status === 'PAID' || order.status === 'SUCCESS', 
          message: 'Order was already processed by webhook', 
          order 
        });
      }

      // Check amount matching (only if it's a success payload)
      if (isSuccessPayload && amount && parseInt(amount) !== parseInt(order.totalAmount)) {
        await transaction.rollback();
        return res.status(400).json({ success: false, error: 'Layer 2: Payment amount mismatch.' });
      }

      const { Transaction } = require('../../models');

      if (isSuccessPayload) {
        // Update to PAID
        order.status = 'PAID';
        order.paymentMethod = provider;
        order.paymentRef = paymentRef;
        order.paidAt = new Date();
        await order.save({ transaction });

        await Transaction.create({
          orderId: order.id,
          gateway: provider,
          gatewayTransactionId: paymentRef,
          amount: order.totalAmount,
          status: 'SUCCESS',
          payload: req.body
        }, { transaction });

        await transaction.commit();

        // Send the post-purchase email asynchronously
        sendPostPurchaseEmail(order).catch(console.error);

        return res.json({ success: true, message: 'Validation Passed. Order is PAID.', order });
      } else {
        // Payment failed or was canceled by user
        order.status = 'CANCEL';
        await order.save({ transaction });

        await Transaction.create({
          orderId: order.id,
          gateway: provider,
          gatewayTransactionId: paymentRef,
          amount: order.totalAmount,
          status: 'CANCEL',
          payload: req.body
        }, { transaction });

        // Restore stock since payment failed
        for (const item of order.items) {
          const redisKey = `concert:${order.concertId}:ticket:${item.ticketTypeId}:stock`;
          await redis.incrby(redisKey, item.quantity);

          if (order.userId) {
            const userLimitKey = `user:${order.userId}:concert:${order.concertId}:ticket:${item.ticketTypeId}:purchased`;
            await redis.decrby(userLimitKey, item.quantity);
          }
        }

        await transaction.commit();
        return res.status(400).json({ success: false, error: 'Giao dịch bị huỷ hoặc thất bại trên cổng thanh toán.' });
      }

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
