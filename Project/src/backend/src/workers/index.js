// Background Job Worker Entrypoint (BullMQ)
const { Worker } = require('bullmq');
const Redis = require('ioredis');
const fs = require('fs');
require('dotenv').config();

console.log('==========================================');
console.log('🔧 [DEBUG] TicketBox Worker Initializing...');
console.log(`🔧 [DEBUG] NODE_ENV    = ${process.env.NODE_ENV || 'not set'}`);
console.log(`🔧 [DEBUG] DB_HOST     = ${process.env.DB_HOST || 'localhost'}`);
console.log(`🔧 [DEBUG] DB_NAME     = ${process.env.DB_NAME || 'ticketbox_db'}`);
console.log(`🔧 [DEBUG] REDIS_HOST  = ${process.env.REDIS_HOST || 'localhost'}`);
console.log(`🔧 [DEBUG] REDIS_PORT  = ${process.env.REDIS_PORT || 6379}`);
console.log('==========================================');

const { sequelize, Concert, Ticket, Order, User, UserProfile, Venue, OrderItem, Guest } = require('../models');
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

// 0. Worker for Order Creation
const orderCreationWorker = new Worker('order-creation-queue', async (job) => {
  const { orderId, userId, concertId, totalAmount, idempotencyKey, now, orderItems, redisKeysToRevert } = job.data;
  console.log(`[Order Creation Worker] Processing order ${orderId}...`);

  const transaction = await sequelize.transaction();
  try {
    const order = await Order.create({
      id: orderId,
      userId,
      concertId,
      totalAmount,
      status: 'PENDING',
      idempotencyKey,
      createdAt: new Date(now)
    }, { transaction });

    for (const oi of orderItems) {
      await OrderItem.create({
        orderId: order.id,
        ticketTypeId: oi.ticketTypeId,
        quantity: oi.quantity,
        unitPrice: oi.unitPrice
      }, { transaction });
    }

    await transaction.commit();
    console.log(`[Order Creation Worker] Order ${orderId} successfully inserted into DB.`);

    // Schedule order expiry (15 minutes + 30s buffer)
    const ORDER_EXPIRY_MS = 15 * 60 * 1000;
    const { orderExpiryQueue } = require('../config/queue');
    await orderExpiryQueue.add('expire-order', { orderId: order.id }, {
      delay: ORDER_EXPIRY_MS + 30000,
      jobId: `expire-${order.id}`
    });

    // Invalidate concert cache
    const { deleteCache, deleteCachePattern } = require('../config/redis');
    await deleteCache(`concerts:detail:${concertId}`);
    await deleteCachePattern('concerts:list:*');

    return { success: true, orderId };
  } catch (err) {
    if (transaction.finished !== 'commit' && transaction.finished !== 'rollback') {
      await transaction.rollback();
    }
    console.error(`[Order Creation Worker] Error inserting order ${orderId}:`, err);

    // Rollback Redis decrements
    if (redisKeysToRevert && redisKeysToRevert.length > 0) {
      for (const { stockKey, userLimitKey, quantity } of redisKeysToRevert) {
        await redis.incrby(stockKey, quantity);
        await redis.decrby(userLimitKey, quantity);
      }
      console.log(`[Order Creation Worker] Rolled back Redis stock for order ${orderId}`);
    }

    throw err;
  }
}, { connection });

// 1. Worker for Email Notifications
const emailWorker = new Worker('email-queue', async (job) => {
  if (job.name === 'send-reminders') {
    console.log('[Email Worker] Running repeatable 24h concert reminder scan...');
    const { Op } = require('sequelize');
    const now = new Date();
    const startRange = new Date(now.getTime());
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
      const orders = await Order.findAll({
        where: { concertId: concert.id, status: 'PAID' },
        include: [
          {
            model: User,
            include: [{ model: UserProfile, as: 'profile' }]
          }
        ]
      });

      console.log(`[Email Worker] Concert '${concert.title}' has ${orders.length} PAID orders to remind.`);

      const notifiedEmails = new Set();
      for (const order of orders) {
        const email = order.User?.email;
        const name = order.User?.profile?.fullName || email;

        if (!email || notifiedEmails.has(email)) continue;
        notifiedEmails.add(email);

        const tickets = await Ticket.findAll({ where: { orderId: order.id } });
        const qrContent = tickets.length === 1
          ? ` Vui lòng mang theo QR Code ${tickets[0].qrCode} để check-in tại cửa.`
          : ' Vui lòng đăng nhập vào ứng dụng để kiểm tra và lấy mã QR Code vào cửa.';

        const { emailQueue } = require('../config/queue');
        await emailQueue.add('send-ticket-email', {
          email,
          subject: `Nhắc nhở: Concert ${concert.title} sẽ diễn ra trong 24 giờ tới!`,
          content: `Chào ${name}, concert '${concert.title}' bạn đặt vé sẽ chính thức diễn ra vào ngày ${concert.eventDate.toLocaleString('vi-VN')} tại ${concert.venue?.name || 'N/A'}.${qrContent} Chúc bạn có một đêm nhạc tuyệt vời!`
        });
        console.log(`[Email Worker] Enqueued reminder email for ${email}`);
      }
    }
    return { success: true, processedConcertsCount: upcomingConcerts.length };
  }



  const { email, subject, content } = job.data;
  console.log(`[Email Worker] Processing job ${job.id}: Send email to ${email}`);

  try {
    if (!process.env.SMTP_USER || !process.env.SMTP_PASS) {
      throw new Error('SMTP_USER or SMTP_PASS is not configured.');
    }

    const nodemailer = require('nodemailer');
    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST || 'smtp.gmail.com',
      port: parseInt(process.env.SMTP_PORT || '587', 10),
      secure: process.env.SMTP_PORT === '465', // true for 465, false for other ports
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS
      }
    });

    const mailOptions = {
      from: `"TicketBox" <${process.env.SMTP_USER}>`,
      to: email,
      subject: subject,
      text: content,
      html: job.data.html || content.replace(/\n/g, '<br>')
    };

    const info = await transporter.sendMail(mailOptions);
    console.log(`[Email Worker] Email sent to ${email}: ${info.messageId}`);

    return { success: true };
  } catch (err) {
    console.error(`[Email Worker] Error processing job ${job.id}:`, err);
    throw err;
  }
}, { connection });



// 3. Worker for AI Artist Bio Processing
const aiBioService = require('../services/aiBio.service');
const aiWorker = new Worker('ai-bio-queue', async (job) => {
  const { filePath, artistId } = job.data;
  console.log(`[AI Worker] Processing job ${job.id}: Generate bio for artist ${artistId} using PDF ${filePath}`);

  if (!fs.existsSync(filePath)) {
    throw new Error(`PDF file not found at path: ${filePath}`);
  }

  try {
    const result = await aiBioService.processArtistPdf({ filePath, artistId, redis });
    console.log(`[AI Worker] Updated bio for artist ${artistId} using ${result.source}`);
    return result;
  } catch (err) {
    console.error('[AI Worker] Error generating artist bio:', err);
    throw err;
  } finally {
    try {
      fs.unlinkSync(filePath);
    } catch (e) {
      console.warn('[AI Worker] Failed to delete temp PDF file:', e.message);
    }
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

        // Ticket generation is now on-demand via the Ticket API
        console.log(`[Order Expiry Worker] Order ${orderId} recovered.`);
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

// 5. Worker for Guest Import
const readline = require('readline');
const path = require('path');
const guestImportWorker = new Worker('guest-import-queue', async (job) => {
  if (job.name === 'scan-csv-folder') {
    console.log('[Guest Import Worker] Scanning for scheduled CSV files...');
    const uploadDir = path.join(__dirname, '../../uploads/guests');
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    
    const files = fs.readdirSync(uploadDir);
    let enqueuedCount = 0;
    for (const file of files) {
      if (file.endsWith('.csv')) {
        // Convention: guest_<order>.csv
        if (file.toLowerCase().startsWith('guest_') && file.toLowerCase().endsWith('.csv')) {
          const oldPath = path.join(uploadDir, file);
          const processingPath = path.join(uploadDir, `processing_${file}`);
          
          // Rename to prevent re-processing in next tick if it takes too long
          fs.renameSync(oldPath, processingPath);
          
          const { guestImportQueue } = require('../config/queue');
          await guestImportQueue.add('process-csv', {
            filePath: processingPath,
            isScheduled: true
          });
          console.log(`[Guest Import Worker] Found scheduled CSV ${file}, enqueued for processing.`);
          enqueuedCount++;
        } else {
          console.warn(`[Guest Import Worker] File ${file} does not match convention guest_[order].csv.`);
        }
      }
    }
    return { success: true, enqueuedCount };
  }

  const { filePath, isScheduled } = job.data;
  let concertId = job.data.concertId || null;
  console.log(`[Guest Import Worker] Processing job ${job.id} from file ${path.basename(filePath)}`);

  if (!fs.existsSync(filePath)) {
    throw new Error(`CSV file not found at path: ${filePath}`);
  }

  let importedCount = 0;
  let errorCount = 0;

  try {
    const fileStream = fs.createReadStream(filePath);
    const rl = readline.createInterface({
      input: fileStream,
      crlfDelay: Infinity
    });

    let lineIndex = 0;
    for await (const line of rl) {
      if (isScheduled && lineIndex === 0) {
        const concertName = line.trim();
        if (!concertName) {
          throw new Error('Concert name is empty at line 1.');
        }
        const concert = await Concert.findOne({ where: { title: concertName } });
        if (!concert) {
          throw new Error(`Concert with title "${concertName}" not found.`);
        }
        concertId = concert.id;
        lineIndex++;
        continue;
      }

      const expectedHeaderIndex = isScheduled ? 1 : 0;
      if (lineIndex === expectedHeaderIndex) {
        lineIndex++;
        if (line.toLowerCase().includes('name') || line.toLowerCase().includes('tên')) {
          continue; // Skip header
        }
      }

      const parts = line.split(',');
      if (parts.length >= 1) {
        const name = parts[0].trim();
        const isConfirmed = parts.length > 1 ? (parts[1].trim().toLowerCase() === 'true' || parts[1].trim() === '1') : false;

        if (name) {
          try {
            // Upsert logic to handle duplicates
            const [guest, created] = await Guest.findOrCreate({
              where: { concertId, name },
              defaults: { isConfirmed }
            });

            if (!created && guest.isConfirmed !== isConfirmed) {
              guest.isConfirmed = isConfirmed;
              await guest.save();
            }
            importedCount++;
          } catch (dbErr) {
            console.error(`[Guest Import Worker] Error saving guest ${name}:`, dbErr.message);
            errorCount++;
          }
        } else {
          errorCount++;
        }
      } else {
        errorCount++;
      }
    }

    console.log(`[Guest Import Worker] Finished job ${job.id}. Imported/Updated: ${importedCount}, Errors/Skipped: ${errorCount}`);
    return { success: true, importedCount, errorCount };
  } catch (err) {
    console.error('[Guest Import Worker] Error processing CSV:', err);
    throw err;
  } finally {
    try {
      fs.unlinkSync(filePath);
    } catch (e) {
      console.warn('[Guest Import Worker] Failed to delete temp CSV file:', e.message);
    }
  }
}, { connection });

// Error handling
emailWorker.on('failed', (job, err) => console.error(`Job ${job.id} on email-queue failed:`, err));

aiWorker.on('failed', (job, err) => console.error(`Job ${job.id} on ai-bio-queue failed:`, err));
orderExpiryWorker.on('failed', (job, err) => console.error(`Job ${job.id} on order-expiry-queue failed:`, err));
orderCreationWorker.on('failed', (job, err) => console.error(`Job ${job.id} on order-creation-queue failed:`, err));
guestImportWorker.on('failed', (job, err) => console.error(`Job ${job.id} on guest-import-queue failed:`, err));



// Schedule repeatable reminder job every hour on startup
(async () => {
  try {
    const { emailQueue, guestImportQueue } = require('../config/queue');
    const repeatableJobs = await emailQueue.getRepeatableJobs();
    for (const job of repeatableJobs) {
      if (job.name === 'send-reminders') {
        await emailQueue.removeRepeatableByKey(job.key);
      }
    }
    // Repeat daily at 00:00 AM
    await emailQueue.add('send-reminders', {}, {
      repeat: { pattern: '0 0 * * *' }
    });
    console.log('⏰ Repeatable daily concert reminder job registered (00:00 AM).');

    // Register CSV Scanner Job (e.g., every 30 minutes)
    const guestRepeatableJobs = await guestImportQueue.getRepeatableJobs();
    for (const job of guestRepeatableJobs) {
      if (job.name === 'scan-csv-folder') {
        await guestImportQueue.removeRepeatableByKey(job.key);
      }
    }
    await guestImportQueue.add('scan-csv-folder', {}, {
      repeat: { pattern: '*/30 * * * *' } // Every 30 minutes
    });
    console.log('⏰ Repeatable scheduled CSV scan job registered (every 30 mins).');

  } catch (err) {
    console.error('Failed to register repeatable jobs:', err.message);
  }
})();

console.log('✅ Background Workers are active and listening to queues.');
