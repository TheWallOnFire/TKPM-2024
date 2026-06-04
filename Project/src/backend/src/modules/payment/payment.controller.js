const { Order, OrderItem, TicketType, Ticket, User, Notification, sequelize } = require('../../models');
const { emailQueue } = require('../../config/queue');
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

    if (status === 'PAID') {
      order.status = 'PAID';
      order.paymentMethod = paymentMethod || process.env.PAYMENT_PROVIDER || 'ONLINE_GATEWAY';
      order.paymentRef = paymentRef;
      order.paidAt = new Date();
      await order.save({ transaction });

      const ticketsCreated = [];
      const user = order.userId ? await User.findByPk(order.userId, { transaction }) : null;

      for (const item of order.items) {
        for (let i = 0; i < item.quantity; i++) {
          const qrCode = `TK-${order.id.slice(0, 8)}-${item.ticketTypeId.slice(0, 4)}-${i}-${Math.random().toString(36).substr(2, 5)}`;
          const ticket = await Ticket.create({
            orderId: order.id,
            ticketTypeId: item.ticketTypeId,
            userId: order.userId,
            qrCode,
            status: 'VALID'
          }, { transaction });

          ticketsCreated.push(ticket);

          if (user) {
            const notification = await Notification.create({
              userId: order.userId,
              type: 'TICKET_CONFIRMATION',
              channel: 'EMAIL',
              content: `Your TicketBox order is paid. Ticket QR code: ${qrCode}.`,
              status: 'PENDING'
            }, { transaction });

            await emailQueue.add('send-ticket-email', {
              email: user.email,
              subject: 'Your TicketBox ticket is ready',
              content: notification.content,
              notificationId: notification.id
            });
          }
        }
      }

      await transaction.commit();
      console.log(`[Payment Webhook] Order ${orderId} marked as PAID. Generated ${ticketsCreated.length} tickets.`);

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

    order.status = 'FAILED';
    await order.save({ transaction });

    for (const item of order.items) {
      await TicketType.increment({ remainingQuantity: item.quantity }, {
        where: { id: item.ticketTypeId },
        transaction
      });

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
