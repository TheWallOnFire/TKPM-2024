const express = require('express');
const http = require('http');
const socketIo = require('socket.io');
const cors = require('cors');
const rateLimit = require('express-rate-limit');
require('dotenv').config();
const { sequelize } = require('./models');

const app = express();
const server = http.createServer(app);

// 1. Setup Socket.IO with CORS
const io = socketIo(server, {
  cors: {
    origin: '*', // Adjust in production
    methods: ['GET', 'POST']
  }
});

// 2. Global Middlewares
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// 3. Simple Rate Limiting for Public API Endpoints
const apiLimiter = rateLimit({
  windowMs: 1 * 60 * 1000, // 1 minute
  max: 100, // Limit each IP to 100 requests per window
  message: { error: 'Too many requests from this IP, please try again after a minute.' }
});
app.use('/api/', apiLimiter);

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

// Mount Module Routes
app.use('/api/payments', require('./modules/payment/payment.routes'));
app.use('/api/concerts', require('./modules/concert/concert.routes'));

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
  try {
    await sequelize.authenticate();
    console.log('🟢 Database connection established successfully.');
    
    server.listen(PORT, () => {
      console.log('========================================');
      console.log(`🚀 TicketBox API Server running on port ${PORT}`);
      console.log('========================================');
    });
  } catch (err) {
    console.error('🔴 Unable to connect to the database:', err);
    process.exit(1);
  }
}

startServer();
