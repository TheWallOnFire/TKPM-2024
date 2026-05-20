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
    const duration = Date.now() - start;
    console.log(`📡 [REQ] ${req.method} ${req.originalUrl} → ${res.statusCode} (${duration}ms)`);
  });
  next();
});

// 3. Simple Rate Limiting for Public API Endpoints
const apiLimiter = rateLimit({
  windowMs: 1 * 60 * 1000, // 1 minute
  max: 100, // Limit each IP to 100 requests per window
  message: { error: 'Too many requests from this IP, please try again after a minute.' }
});
app.use('/api/', apiLimiter);
console.log('✅ [DEBUG] Rate limiter applied: 100 req/min per IP on /api/*');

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
    }
  },
  apis: ['./src/app.js', './src/modules/**/*.js']
};

const swaggerDocs = swaggerJsdoc(swaggerOptions);
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerDocs));
console.log('✅ [DEBUG] Swagger UI available at /api-docs');

// Mount Module Routes
app.use('/api/payments', require('./modules/payment/payment.routes'));
console.log('✅ [DEBUG] Route mounted: /api/payments');
app.use('/api/concerts', require('./modules/concert/concert.routes'));
console.log('✅ [DEBUG] Route mounted: /api/concerts');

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

// Mock endpoints to show template response
/**
 * @openapi
 * /api/auth/login:
 *   post:
 *     summary: Authenticate user
 *     description: Authenticates a user by email and password, returning a JWT token.
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - email
 *               - password
 *             properties:
 *               email:
 *                 type: string
 *                 example: organizer@ticketbox.vn
 *               password:
 *                 type: string
 *                 example: Admin@1234
 *     responses:
 *       200:
 *         description: Login successful
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 token:
 *                   type: string
 *                   example: eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
 *                 user:
 *                   type: object
 *                   properties:
 *                     id:
 *                       type: string
 *                     email:
 *                       type: string
 *                     role:
 *                       type: string
 */
app.post('/api/auth/login', (req, res) => {
  const { email, password } = req.body;
  res.json({ message: 'Login endpoint template. Implement actual logic in auth module.' });
});

/**
 * @openapi
 * /api/concerts:
 *   get:
 *     summary: Get list of concerts
 *     description: Retrieve all active and published concerts.
 *     responses:
 *       200:
 *         description: List of concerts retrieved
 */
app.get('/api/concerts', (req, res) => {
  res.json({ message: 'Concert list endpoint template. Implement actual logic in concert module.' });
});

// 5. Socket.IO Connection Event
io.on('connection', (socket) => {
  console.log(`New client connected: ${socket.id}`);
  
  socket.on('subscribeConcert', (concertId) => {
    socket.join(`concert:${concertId}`);
    console.log(`Client ${socket.id} subscribed to concert: ${concertId}`);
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
