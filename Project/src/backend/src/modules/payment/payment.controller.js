const { Order, OrderItem, TicketType, Ticket, User, Notification, sequelize } = require('../../models');
const { emailQueue } = require('../../config/queue');
const Redis = require('ioredis');

const redisHost = process.env.REDIS_HOST || 'localhost';
const redisPort = parseInt(process.env.REDIS_PORT || '6379', 10);
const redis = new Redis({ host: redisHost, port: redisPort });

// GET /api/payments/mock-gateway
exports.renderMockGateway = async (req, res) => {
  const { token } = req.query;
  if (!token) {
    return res.status(400).send('Missing token parameter');
  }

  try {
    const payload = JSON.parse(Buffer.from(token, 'base64').toString('utf8'));
    const { orderId, totalAmount } = payload;

    // Send a simple, responsive HTML page representing a payment gateway selection screen
    res.send(`
      <!DOCTYPE html>
      <html>
      <head>
        <title>TicketBox Simulated Payment Gateway</title>
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <style>
          body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; background: #f3f4f6; display: flex; align-items: center; justify-content: center; height: 100vh; margin: 0; }
          .card { background: white; padding: 2rem; border-radius: 12px; box-shadow: 0 4px 6px -1px rgba(0,0,0,0.1); max-width: 400px; width: 100%; text-align: center; }
          h2 { color: #1e3a8a; margin-top: 0; }
          .amount { font-size: 1.5rem; font-weight: bold; color: #10b981; margin: 1rem 0; }
          .btn { display: block; width: 100%; padding: 0.75rem; border: none; border-radius: 6px; font-weight: bold; cursor: pointer; margin-bottom: 0.5rem; transition: background 0.2s; }
          .btn-success { background: #10b981; color: white; }
          .btn-success:hover { background: #059669; }
          .btn-fail { background: #ef4444; color: white; }
          .btn-fail:hover { background: #dc2626; }
        </style>
      </head>
      <body>
        <div class="card">
          <h2>CỔNG THANH TOÁN GIẢ LẬP</h2>
          <p>Mã Đơn Hàng: <code>${orderId}</code></p>
          <div class="amount">${parseFloat(totalAmount).toLocaleString('vi-VN')} VND</div>
          <button class="btn btn-success" onclick="submitPayment('PAID')">Xác nhận Thanh Toán Thành Công</button>
          <button class="btn btn-fail" onclick="submitPayment('FAILED')">Xác nhận Thanh Toán Thất Bại</button>
        </div>

        <script>
          async function submitPayment(status) {
            try {
              const res = await fetch('/api/payments/webhook', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  orderId: '${orderId}',
                  status: status,
                  paymentRef: status === 'PAID' ? 'REF-' + Math.random().toString(36).substr(2, 9).toUpperCase() : null
                })
              });
              if (res.ok) {
                if (status === 'PAID') {
                  window.location.href = 'http://localhost:3000/checkout/success?orderId=${orderId}';
                } else {
                  window.location.href = 'http://localhost:3000/checkout/fail?orderId=${orderId}';
                }
              } else {
                alert('Có lỗi xảy ra khi xử lý webhook.');
              }
            } catch (e) {
              console.error(e);
              alert('Không thể kết nối API Server.');
            }
          }
        </script>
      </body>
      </html>
    `);
  } catch (err) {
    res.status(400).send('Invalid token payload');
  }
};

// POST /api/payments/webhook (IPN Callback)
exports.handleWebhook = async (req, res) => {
  const { orderId, status, paymentRef } = req.body;
  console.log(`[Payment Webhook] IPN received for Order: ${orderId}, Status: ${status}`);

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
      // Retaining idempotency - if webhook is retried, return success if already processed
      return res.json({ message: 'Order was already processed', currentStatus: order.status });
    }

    if (status === 'PAID') {
      // 1. Update Order Status
      order.status = 'PAID';
      order.paymentMethod = 'MOCK_GATEWAY';
      order.paymentRef = paymentRef;
      order.paidAt = new Date();
      await order.save({ transaction });

      const ticketsCreated = [];
      const user = await User.findByPk(order.userId, { transaction });

      // 2. Generate Tickets for each OrderItem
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

          // 3. Create Notification record
          const notification = await Notification.create({
            userId: order.userId,
            type: 'TICKET_CONFIRMATION',
            channel: 'EMAIL',
            content: `Chào ${user.fullName}, đơn hàng vé của bạn tại TicketBox đã thành công! Mã vé QR của bạn là: ${qrCode}. Sơ đồ và địa điểm đã được cập nhật trong ứng dụng.`,
            status: 'PENDING'
          }, { transaction });

          // 4. Enqueue BullMQ Notification Job
          await emailQueue.add('send-ticket-email', {
            email: user.email,
            subject: 'Vé Concert TicketBox của bạn đã sẵn sàng!',
            content: notification.content,
            notificationId: notification.id
          });
        }
      }

      await transaction.commit();
      console.log(`[Payment Webhook] Order ${orderId} marked as PAID. Generated ${ticketsCreated.length} tickets.`);

      // 5. Emit Socket.IO event to update ticket stock real-time
      const io = req.app.get('io');
      if (io) {
        for (const item of order.items) {
          // Fetch new remaining count
          const tt = await TicketType.findByPk(item.ticketTypeId);
          if (tt) {
            io.to(`concert:${order.concertId}`).emit('ticketUpdate', {
              concertId: order.concertId,
              ticketTypeId: tt.id,
              remainingQuantity: tt.remainingQuantity
            });
            console.log(`[Socket.IO] Emitted ticketUpdate for concert ${order.concertId}, type ${tt.id}, stock ${tt.remainingQuantity}`);
          }
        }
      }

      return res.json({ success: true, message: 'Payment webhook processed successfully' });
    } else {
      // payment failed or timed out: rollback inventory
      order.status = 'FAILED';
      await order.save({ transaction });

      // Rollback ticket quantities in DB
      for (const item of order.items) {
        await TicketType.increment({ remainingQuantity: item.quantity }, {
          where: { id: item.ticketTypeId },
          transaction
        });

        // Rollback ticket quantities on Redis
        const redisKey = `concert:${order.concertId}:ticket:${item.ticketTypeId}:stock`;
        await redis.incrby(redisKey, item.quantity);
        
        // Rollback user limit on Redis
        const userLimitKey = `user:${order.userId}:concert:${order.concertId}:ticket:${item.ticketTypeId}:purchased`;
        await redis.decrby(userLimitKey, item.quantity);

        console.log(`[Payment Webhook] Restored Redis stock and user limit for ticket type ${item.ticketTypeId} by ${item.quantity}`);
      }

      await transaction.commit();
      console.log(`[Payment Webhook] Order ${orderId} marked as FAILED. Stocks restored.`);
      return res.json({ success: true, message: 'Payment marked as failed, stock reverted' });
    }
  } catch (err) {
    if (transaction.finished !== 'commit' && transaction.finished !== 'rollback') {
      await transaction.rollback();
    }
    console.error('[Payment Webhook] Transaction Error:', err);
    return res.status(500).json({ error: 'Internal Server Error during webhook processing' });
  }
};

// POST /api/payments/trigger-test-link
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
