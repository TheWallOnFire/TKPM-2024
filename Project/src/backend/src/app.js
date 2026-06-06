const express = require('express');
const http = require('http');
const socketIo = require('socket.io');
const cors = require('cors');
const rateLimit = require('express-rate-limit');
require('dotenv').config();

console.log('==========================================');
console.log('🔧 [DEBUG] TicketBox Backend Initializing...');
console.log(`🔧 [DEBUG] NODE_ENV    = ${process.env.NODE_ENV || 'not set'}`);
console.log(`🔧 [DEBUG] PORT        = ${process.env.PORT || 5000}`);
console.log(`🔧 [DEBUG] DB_HOST     = ${process.env.DB_HOST || 'localhost'}`);
console.log(`🔧 [DEBUG] DB_PORT     = ${process.env.DB_PORT || 5432}`);
console.log(`🔧 [DEBUG] DB_NAME     = ${process.env.DB_NAME || 'ticketbox_db'}`);
console.log(`🔧 [DEBUG] REDIS_HOST  = ${process.env.REDIS_HOST || 'localhost'}`);
console.log(`🔧 [DEBUG] REDIS_PORT  = ${process.env.REDIS_PORT || 6379}`);
console.log('==========================================');

const { sequelize } = require('./models');
const { ensureRuntimeSchema } = require('./config/schemaMigrations');
console.log('✅ [DEBUG] Sequelize models loaded.');

const app = express();
const server = http.createServer(app);
console.log('✅ [DEBUG] Express app and HTTP server created.');

// 1. Setup Socket.IO with CORS
const io = socketIo(server, {
  cors: {
    origin: '*', // Adjust in production
    methods: ['GET', 'POST']
  }
});
console.log('✅ [DEBUG] Socket.IO attached with CORS: origin=*');

// 2. Global Middlewares
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
console.log('✅ [DEBUG] Global middlewares registered (cors, json, urlencoded).');

// Request logging middleware
app.use((req, res, next) => {
  const start = Date.now();
  res.on('finish', () => {
    if (req.originalUrl === '/health') return;
    const duration = Date.now() - start;
    console.log(`📡 [REQ] ${req.method} ${req.originalUrl} → ${res.statusCode} (${duration}ms)`);
  });
  next();
});

// 3. Simple Rate Limiting for Public API Endpoints
const apiLimiter = rateLimit({
  windowMs: 1 * 60 * 1000, // 1 minute
  max: parseInt(process.env.RATE_LIMIT_MAX) || 100, // Configurable via env, default 100
  message: { error: 'Too many requests from this IP, please try again after a minute.' }
});
app.use('/api/', apiLimiter);
console.log(`✅ [DEBUG] Rate limiter applied: ${parseInt(process.env.RATE_LIMIT_MAX) || 100} req/min per IP on /api/*`);

// 3.1 Setup Swagger API Documentation
const swaggerJsdoc = require('swagger-jsdoc');
const swaggerUi = require('swagger-ui-express');

const swaggerOptions = {
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'TicketBox API Documentation',
      version: '1.0.0',
      description: 'API Server documentation for the TicketBox high-concurrency ticket selling system',
      contact: {
        name: 'Developer Team'
      }
    },
    servers: [
      {
        url: 'http://localhost:5000',
        description: 'Development Server'
      }
    ],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT'
        }
      }
    },
    tags: [
      { name: 'General - Auth', description: 'Xác thực & Quản lý tài khoản' },
      { name: 'General - Concert', description: 'Khám phá & Xem sự kiện' },
      { name: 'General - Order', description: 'Đặt vé & Quản lý đơn hàng cá nhân' },
      { name: 'General - Ticket', description: 'Quản lý vé của tôi' },
      { name: 'General - Notification', description: 'Thông báo cá nhân' },
      { name: 'Admin - System', description: 'Dashboard & Quản trị hệ thống' },
      { name: 'Admin - Concert', description: 'Tạo & Quản lý Concerts' },
      { name: 'Admin - User', description: 'Quản lý tài khoản & Phân quyền' },
      { name: 'Admin - Order', description: 'Quản lý toàn bộ đơn hàng' },
      { name: 'Staff - Check-in', description: 'Hệ thống soát vé tại sự kiện' },
      { name: 'System - Payment', description: 'Cổng thanh toán nội bộ' }
    ]
  },
  apis: ['./src/app.js', './src/modules/**/*.js']
};

const swaggerDocs = swaggerJsdoc(swaggerOptions);
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerDocs));
console.log('✅ [DEBUG] Swagger UI available at /api-docs');

// ========================================
// Mount Module Routes
// ========================================

// Auth (register, login, me, change-password)
app.use('/api/auth', require('./modules/auth/auth.routes'));
console.log('✅ [DEBUG] Route mounted: /api/auth');

// Concerts (CRUD + import-guests + guests)
app.use('/api/concerts', require('./modules/concert/concert.routes'));
console.log('✅ [DEBUG] Route mounted: /api/concerts');

// Artists (CRUD + upload-pdf)
app.use('/api/artists', require('./modules/artist/artist.routes'));
console.log('✅ [DEBUG] Route mounted: /api/artists');

// Orders (create, list, detail, pay)
app.use('/api/orders', require('./modules/order/order.routes'));
console.log('✅ [DEBUG] Route mounted: /api/orders');

// Tickets (list, detail)
app.use('/api/tickets', require('./modules/ticket/ticket.routes'));
console.log('✅ [DEBUG] Route mounted: /api/tickets');

// Check-in (verify, sync, stats)
app.use('/api/checkin', require('./modules/checkin/checkin.routes'));
console.log('✅ [DEBUG] Route mounted: /api/checkin');

// Organizer (role-scoped dashboard and event management)
app.use('/api/organizer', require('./modules/organizer/organizer.routes'));
console.log('✅ [DEBUG] Route mounted: /api/organizer');

// Payments (provider webhook, trigger-link)
app.use('/api/payments', require('./modules/payment/payment.routes'));
console.log('✅ [DEBUG] Route mounted: /api/payments');

// Notifications (list, mark-read)
app.use('/api/notifications', require('./modules/notification/notification.routes'));
console.log('✅ [DEBUG] Route mounted: /api/notifications');

app.use('/api/reviews', require('./modules/review/review.routes'));
console.log('✅ [DEBUG] Route mounted: /api/reviews');

// Admin (dashboard, revenue, users)
app.use('/api/admin', require('./modules/admin/admin.routes'));
console.log('✅ [DEBUG] Route mounted: /api/admin');

// 4. Basic Routes
/**
 * @openapi
 * /health:
 *   get:
 *     summary: Health check endpoint
 *     description: Returns server status, current timestamp, and uptime
 *     responses:
 *       200:
 *         description: Server is online
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 status:
 *                   type: string
 *                   example: UP
 *                 timestamp:
 *                   type: string
 *                   format: date-time
 *                 uptime:
 *                   type: number
 *                   example: 10.5
 */
app.get('/health', (req, res) => {
  res.json({
    status: 'UP',
    timestamp: new Date(),
    uptime: process.uptime()
  });
});

// 5. Socket.IO Connection Event
io.on('connection', (socket) => {
  console.log(`New client connected: ${socket.id}`);
  
  socket.on('subscribeConcert', (concertId) => {
    socket.join(`concert:${concertId}`);
    console.log(`Client ${socket.id} subscribed to concert: ${concertId}`);
  });

  socket.on('join_ticket_room', ({ ticketId }) => {
    socket.join(`ticket_room_${ticketId}`);
    console.log(`Client ${socket.id} joined ticket room: ${ticketId}`);
  });

  socket.on('leave_ticket_room', ({ ticketId }) => {
    socket.leave(`ticket_room_${ticketId}`);
    console.log(`Client ${socket.id} left ticket room: ${ticketId}`);
  });

  socket.on('disconnect', () => {
    console.log(`Client disconnected: ${socket.id}`);
  });
});

// Make `io` accessible in controllers/modules
app.set('io', io);

// 6. Start Server
const PORT = process.env.PORT || 5000;

async function startServer() {
  console.log('🔄 [DEBUG] Attempting database connection...');
  try {
    await sequelize.authenticate();
    console.log('🟢 [DEBUG] Database connection established successfully.');

    // Sync database schema (create tables if not exist)
    await sequelize.sync({ alter: false });
    await ensureRuntimeSchema(sequelize);
    console.log('Runtime schema migrations applied.');
    console.log('🟢 [DEBUG] Database schema synchronized.');
    
    server.listen(PORT, '0.0.0.0', () => {
      console.log('==========================================');
      console.log(`🚀 TicketBox API Server running on port ${PORT}`);
      console.log(`📖 Swagger Docs: http://localhost:${PORT}/api-docs`);
      console.log(`❤️  Health Check: http://localhost:${PORT}/health`);
      console.log('==========================================');
    });
  } catch (err) {
    console.error('🔴 [DEBUG] Unable to connect to the database:', err.message);
    console.error('🔴 [DEBUG] Full error:', err);
    console.error('🔴 [DEBUG] Retrying in 5 seconds...');
    setTimeout(startServer, 5000);
  }
}

startServer();
