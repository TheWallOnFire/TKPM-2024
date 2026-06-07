// Background Job Worker Entrypoint (BullMQ)
const { Worker } = require('bullmq');
const Redis = require('ioredis');
const fs = require('fs');
const pdfParse = require('pdf-parse');
require('dotenv').config();

console.log('==========================================');
console.log('🔧 [DEBUG] TicketBox Worker Initializing...');
console.log(`🔧 [DEBUG] NODE_ENV    = ${process.env.NODE_ENV || 'not set'}`);
console.log(`🔧 [DEBUG] DB_HOST     = ${process.env.DB_HOST || 'localhost'}`);
console.log(`🔧 [DEBUG] DB_NAME     = ${process.env.DB_NAME || 'ticketbox_db'}`);
console.log(`🔧 [DEBUG] REDIS_HOST  = ${process.env.REDIS_HOST || 'localhost'}`);
console.log(`🔧 [DEBUG] REDIS_PORT  = ${process.env.REDIS_PORT || 6379}`);
console.log('==========================================');

const { sequelize, Concert, GuestList, Notification, Ticket, Order, User, UserProfile, Venue, TicketType, OrderItem } = require('../models');
console.log('✅ [DEBUG] Sequelize models loaded in worker.');

const redisHost = process.env.REDIS_HOST || 'localhost';
const redisPort = parseInt(process.env.REDIS_PORT || '6379', 10);

console.log(`🔄 [DEBUG] Connecting to Redis at ${redisHost}:${redisPort}...`);

const connection = new Redis({
  host: redisHost,
  port: redisPort,
  maxRetriesPerRequest: null
});

connection.on('connect', () => console.log('🟢 [DEBUG] BullMQ Redis connection established.'));
connection.on('error', (err) => console.error('🔴 [DEBUG] BullMQ Redis connection error:', err.message));

const redis = new Redis({
  host: redisHost,
  port: redisPort
});

redis.on('connect', () => console.log('🟢 [DEBUG] Stock Redis connection established.'));
redis.on('error', (err) => console.error('🔴 [DEBUG] Stock Redis connection error:', err.message));

console.log('👷 TicketBox background worker starting...');

// 1. Worker for Email Notifications
const emailWorker = new Worker('email-queue', async (job) => {
  if (job.name === 'send-reminders') {
    console.log('[Email Worker] Running repeatable 24h concert reminder scan...');
    const { Op } = require('sequelize');
    const now = new Date();
    const startRange = new Date(now.getTime() + 23 * 3600 * 1000);
    const endRange = new Date(now.getTime() + 24 * 3600 * 1000);

    const upcomingConcerts = await Concert.findAll({
      where: {
        eventDate: {
          [Op.between]: [startRange, endRange]
        }
      },
      include: [{ model: Venue, as: 'venue' }]
    });

    console.log(`[Email Worker] Found ${upcomingConcerts.length} concerts starting in 23-24 hours.`);

    for (const concert of upcomingConcerts) {
      const tickets = await Ticket.findAll({
        where: { status: 'VALID' },
        include: [
          {
            model: Order,
            where: { concertId: concert.id, status: 'PAID' }
          },
          {
            model: User,
            include: [{ model: UserProfile, as: 'profile' }]
          }
        ]
      });

      console.log(`[Email Worker] Concert '${concert.title}' has ${tickets.length} tickets to remind.`);

      for (const ticket of tickets) {
        const user = ticket.User;
        if (!user) continue;

        const existing = await Notification.findOne({
          where: {
            userId: user.id,
            type: 'CONCERT_REMINDER',
            content: {
              [Op.like]: `%${concert.title}%`
            }
          }
        });

        if (!existing) {
          const notification = await Notification.create({
            userId: user.id,
            type: 'CONCERT_REMINDER',
            channel: 'EMAIL',
            content: `Chào ${user.profile?.fullName || user.email}, concert '${concert.title}' bạn đặt vé sẽ chính thức diễn ra vào ngày ${concert.eventDate.toLocaleString('vi-VN')} tại ${concert.venue?.name || 'N/A'}. Vui lòng mang theo QR Code ${ticket.qrCode} để check-in tại cửa. Chúc bạn có một đêm nhạc tuyệt vời!`,
            status: 'PENDING'
          });

          const { emailQueue } = require('../config/queue');
          await emailQueue.add('send-ticket-email', {
            email: user.email,
            subject: `Nhắc nhở: Concert ${concert.title} sẽ diễn ra trong 24 giờ tới!`,
            content: notification.content,
            notificationId: notification.id
          });
          console.log(`[Email Worker] Enqueued reminder email for user ${user.email} (Ticket: ${ticket.id})`);
        }
      }
    }
    return { success: true, processedConcertsCount: upcomingConcerts.length };
  }

  const { email, subject, content, notificationId } = job.data;
  console.log(`[Email Worker] Processing job ${job.id}: Send email to ${email}`);

  try {
    if (!process.env.EMAIL_WEBHOOK_URL) {
      throw new Error('EMAIL_WEBHOOK_URL is not configured.');
    }

    const response = await fetch(process.env.EMAIL_WEBHOOK_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, subject, content, notificationId })
    });

    if (!response.ok) {
      throw new Error(`Email provider returned HTTP ${response.status}`);
    }

    // Update Notification status in DB
    if (notificationId) {
      await Notification.update(
        { status: 'SENT', sentAt: new Date() },
        { where: { id: notificationId } }
      );
    }
    return { success: true };
  } catch (err) {
    console.error(`[Email Worker] Error processing job ${job.id}:`, err);
    if (notificationId) {
      await Notification.update(
        { status: 'FAILED' },
        { where: { id: notificationId } }
      );
    }
    throw err;
  }
}, { connection });

// 2. Worker for CSV Guest List Import
const csvWorker = new Worker('csv-import-queue', async (job) => {
  const { filePath, concertId, sponsorId, ticketTypeId } = job.data;
  console.log(`[CSV Worker] Processing job ${job.id}: Import file ${filePath} for concert ${concertId}`);

  if (!fs.existsSync(filePath)) {
    throw new Error(`CSV file not found at path: ${filePath}`);
  }

  const csv = require('csv-parser');
  const crypto = require('crypto');
  const guests = [];

  return new Promise((resolve, reject) => {
    fs.createReadStream(filePath)
      .pipe(csv())
      .on('data', (data) => {
        // Find column regardless of exact case/spaces
        const getCol = (keyName) => {
          const key = Object.keys(data).find(k => k.trim().toLowerCase() === keyName.toLowerCase());
          return key ? data[key].trim() : '';
        };

        const name = getCol('tên') || getCol('guest_name') || getCol('name') || getCol('ten');
        const email = getCol('email') || getCol('guest_email');
        const phone = getCol('sđt') || getCol('guest_phone') || getCol('phone') || getCol('sdt');

        if (name) {
          guests.push({ guestName: name, guestEmail: email, guestPhone: phone });
        }
      })
      .on('end', async () => {
        const transaction = await sequelize.transaction();
        try {
          if (guests.length === 0) {
            await transaction.rollback();
            return resolve({ success: true, importedCount: 0, message: 'No valid guests found' });
          }

          // 1. Create GuestList record
          const guestList = await GuestList.create({
            concertId,
            sponsorId: sponsorId || null,
            totalQuota: guests.length,
            importedCount: guests.length,
            status: 'COMPLETED'
          }, { transaction });

          // 2. Bulk Create Tickets
          const ticketsToInsert = guests.map((guest) => ({
            ticketTypeId: ticketTypeId,
            guestListId: guestList.id,
            guestName: guest.guestName,
            guestEmail: guest.guestEmail,
            guestPhone: guest.guestPhone,
            qrCode: crypto.randomUUID(),
            status: 'UNUSED'
          }));

          await Ticket.bulkCreate(ticketsToInsert, { transaction });

          await transaction.commit();
          console.log(`[CSV Worker] Successfully imported ${guests.length} guests for concert ${concertId}`);

          // Optional: Enqueue email job for guests with email
          const { emailQueue } = require('../config/queue');
          for (const t of ticketsToInsert) {
            if (t.guestEmail) {
              await emailQueue.add('send-ticket-email', {
                email: t.guestEmail,
                subject: `Your VIP Ticket - ${t.guestName}`,
                content: `Kính chào ${t.guestName},\n\nĐây là mã QR vé tham dự sự kiện của bạn: ${t.qrCode}.\nVui lòng xuất trình mã này tại quầy soát vé VIP.\n\nTrân trọng,`
              });
            }
          }

          // Clean up temporary file
          try {
            fs.unlinkSync(filePath);
          } catch (e) {
            console.warn('[CSV Worker] Failed to delete temp CSV file:', e.message);
          }

          resolve({ success: true, importedCount: guests.length });
        } catch (err) {
          await transaction.rollback();
          console.error('[CSV Worker] Error importing CSV:', err);
          reject(err);
        }
      })
      .on('error', (error) => reject(error));
  });
}, { connection });

// 3. Worker for AI Artist Bio Processing
const aiWorker = new Worker('ai-bio-queue', async (job) => {
  const { filePath, artistId } = job.data;
  console.log(`[AI Worker] Processing job ${job.id}: Generate bio for artist ${artistId} using PDF ${filePath}`);

  if (!fs.existsSync(filePath)) {
    throw new Error(`PDF file not found at path: ${filePath}`);
  }

  try {
    // 3.1 Extract text using pdf-parse
    const dataBuffer = fs.readFileSync(filePath);
    const pdfData = await pdfParse(dataBuffer);
    const rawText = pdfData.text || '';

    // Clean text
    const cleanText = rawText
      .replace(/\s+/g, ' ')
      .trim()
      .substring(0, 4000); // Limit context size for prompt

    // Fetch Artist details to construct fallback or metadata context
    const { Artist } = require('../models');
    const artist = await Artist.findByPk(artistId);
    if (!artist) {
      throw new Error(`Artist ${artistId} not found in database.`);
    }

    let artistBio = '';
    const apiKey = process.env.GEMINI_API_KEY;

    if (apiKey && apiKey !== 'YOUR_GEMINI_API_KEY') {
      try {
        console.log('[AI Worker] Calling Gemini API for bio generation...');
        const prompt = `Bạn là một trợ lý AI. Dưới đây là thông tin thô trích xuất từ hồ sơ nghệ sĩ hoặc press kit của nghệ sĩ '${artist.name}'. Hãy viết một đoạn giới thiệu ngắn gọn, hấp dẫn và chuyên nghiệp về nghệ sĩ này (bằng tiếng Việt, khoảng 150-200 từ). Không thêm các ký tự định dạng markdown tiêu đề lớn, không cần tiêu đề hay lời dẫn, hãy trả về trực tiếp đoạn văn bản nội dung bio.\n\nHồ sơ nghệ sĩ thô:\n${cleanText}`;

        const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${apiKey}`;
        const response = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{
              parts: [{ text: prompt }]
            }]
          })
        });

        if (!response.ok) {
          throw new Error(`Gemini API returned status ${response.status}: ${await response.text()}`);
        }

        const resData = await response.json();
        if (resData.candidates && resData.candidates[0] && resData.candidates[0].content && resData.candidates[0].content.parts) {
          artistBio = resData.candidates[0].content.parts[0].text.trim();
        } else {
          throw new Error('Invalid Gemini API response structure');
        }
      } catch (geminiErr) {
        console.error('[AI Worker] Gemini API call failed.', geminiErr.message);
        throw geminiErr;
      }
    } else {
      throw new Error('GEMINI_API_KEY is not configured.');
    }

    // 3.2 Update Artist bio
    await Artist.update(
      { bio: artistBio, updatedAt: new Date() },
      { where: { id: artistId } }
    );

    console.log(`[AI Worker] Updated bio for artist ${artistId}`);

    // Clean up temporary file
    try {
      fs.unlinkSync(filePath);
    } catch (e) {
      console.warn('[AI Worker] Failed to delete temp PDF file:', e.message);
    }

    return { success: true, bio: artistBio };
  } catch (err) {
    console.error('[AI Worker] Error generating artist bio:', err);
    throw err;
  }
}, { connection });


// 4. Worker for Auto Expiry Order
const orderExpiryWorker = new Worker('order-expiry-queue', async (job) => {
  const { orderId } = job.data;
  console.log(`[Order Expiry Worker] Checking order ${orderId} for expiry...`);

  const transaction = await sequelize.transaction();
  try {
    const order = await Order.findByPk(orderId, {
      include: [{ model: OrderItem, as: 'items' }],
      transaction
    });

    if (order && (order.status === 'PENDING' || order.status === 'VALIDATING')) {
      // 1. Cross-check with Payment Gateway
      const { queryTransactionStatus } = require('../services/paymentService');
      const gatewayStatus = await queryTransactionStatus(order.id);

      if (gatewayStatus.status === 'PAID') {
        // Trường hợp B: Giao dịch đã thanh toán nhưng rớt Webhook
        console.log(`[Order Expiry Worker] Cross-check found order ${orderId} is PAID on gateway. Completing order instead of expiry...`);
        order.status = 'SUCCESS';
        order.paymentMethod = process.env.PAYMENT_PROVIDER || 'ONLINE_GATEWAY';
        order.paidAt = new Date();
        await order.save({ transaction });

        const { ticketQueue } = require('../config/queue');
        await ticketQueue.add('generate-tickets', { orderId: order.id });

        console.log(`[Order Expiry Worker] Order ${orderId} recovered. Enqueued ticket generation.`);
      } else {
        // Trường hợp A: Thực sự chưa trả tiền
        console.log(`[Order Expiry Worker] Cross-check confirmed order ${orderId} is UNPAID. Expiring order...`);
        order.status = 'CANCEL';
        await order.save({ transaction });

        // Revert stock in Redis (no DB remainingQuantity in 3NF)
        for (const item of order.items) {
          // Revert stock on Redis
          const redisKey = `concert:${order.concertId}:ticket:${item.ticketTypeId}:stock`;
          await redis.incrby(redisKey, item.quantity);

          // Revert user limit on Redis
          if (order.userId) {
            const userLimitKey = `user:${order.userId}:concert:${order.concertId}:ticket:${item.ticketTypeId}:purchased`;
            await redis.decrby(userLimitKey, item.quantity);
          }

          console.log(`[Order Expiry Worker] Restored Redis stock and user limit for ticket type ${item.ticketTypeId} by ${item.quantity}`);
        }
        console.log(`[Order Expiry Worker] Order ${orderId} has expired. Stock reverted.`);
      }
    }

    await transaction.commit();
    return { success: true };
  } catch (err) {
    await transaction.rollback();
    console.error('[Order Expiry Worker] Error processing expiry:', err);
    throw err;
  }
}, { connection });

// Error handling
emailWorker.on('failed', (job, err) => console.error(`Job ${job.id} on email-queue failed:`, err));
csvWorker.on('failed', (job, err) => console.error(`Job ${job.id} on csv-import-queue failed:`, err));
aiWorker.on('failed', (job, err) => console.error(`Job ${job.id} on ai-bio-queue failed:`, err));
orderExpiryWorker.on('failed', (job, err) => console.error(`Job ${job.id} on order-expiry-queue failed:`, err));

// 5. Worker for Ticket Generation (Async)
const ticketWorker = new Worker('ticket-generation-queue', async (job) => {
  const { orderId } = job.data;
  console.log(`[Ticket Worker] Processing ticket generation for order ${orderId}...`);

  const transaction = await sequelize.transaction();
  try {
    const order = await Order.findByPk(orderId, {
      include: [{ model: OrderItem, as: 'items' }],
      transaction
    });

    if (!order || (order.status !== 'PAID' && order.status !== 'SUCCESS')) {
      await transaction.rollback();
      return { success: false, message: 'Order is not PAID/SUCCESS or does not exist.' };
    }

    const crypto = require('crypto');
    const ticketsCreated = [];
    const user = order.userId ? await User.findByPk(order.userId, { transaction }) : null;

    for (const item of order.items) {
      for (let i = 0; i < item.quantity; i++) {
        const qrCode = crypto.randomUUID();
        const ticket = await Ticket.create({
          orderId: order.id,
          ticketTypeId: item.ticketTypeId,
          userId: order.userId,
          qrCode,
          status: 'UNUSED'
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

          const { emailQueue } = require('../config/queue');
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
    console.log(`[Ticket Worker] Successfully generated ${ticketsCreated.length} tickets for order ${orderId}.`);
    return { success: true, count: ticketsCreated.length };
  } catch (err) {
    await transaction.rollback();
    console.error(`[Ticket Worker] Error generating tickets for order ${orderId}:`, err);
    throw err;
  }
}, { connection });

ticketWorker.on('failed', (job, err) => console.error(`Job ${job.id} on ticket-generation-queue failed:`, err));

// Schedule repeatable reminder job every hour on startup
(async () => {
  try {
    const { emailQueue } = require('../config/queue');
    const repeatableJobs = await emailQueue.getRepeatableJobs();
    for (const job of repeatableJobs) {
      if (job.name === 'send-reminders') {
        await emailQueue.removeRepeatableByKey(job.key);
      }
    }
    // Repeat every 1 hour
    await emailQueue.add('send-reminders', {}, {
      repeat: { every: 3600000 }
    });
    console.log('⏰ Repeatable 24h concert reminder job registered.');
  } catch (err) {
    console.error('Failed to register repeatable reminder job:', err.message);
  }
})();

console.log('✅ Background Workers are active and listening to queues.');
