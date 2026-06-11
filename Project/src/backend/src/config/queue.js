const { Queue } = require('bullmq');
const Redis = require('ioredis');

const redisHost = process.env.REDIS_HOST || 'localhost';
const redisPort = parseInt(process.env.REDIS_PORT || '6379', 10);

console.log(`Connecting to Redis for Queues at ${redisHost}:${redisPort}...`);

const connection = new Redis({
  host: redisHost,
  port: redisPort,
  maxRetriesPerRequest: null // Required by BullMQ
});

connection.on('error', (err) => {
  console.error('Redis Connection Error in Queue Config:', err);
});

// Initialize queues
const emailQueue = new Queue('email-queue', { connection });
const csvQueue = new Queue('csv-import-queue', { connection });
const aiQueue = new Queue('ai-bio-queue', { connection });
const orderExpiryQueue = new Queue('order-expiry-queue', { connection });
const orderCreationQueue = new Queue('order-creation-queue', { connection });
const ticketQueue = new Queue('ticket-generation-queue', { connection });

console.log('✅ BullMQ Queues initialized: email-queue, csv-import-queue, ai-bio-queue, order-expiry-queue, order-creation-queue, ticket-generation-queue');

module.exports = {
  connection,
  emailQueue,
  csvQueue,
  aiQueue,
  orderExpiryQueue,
  orderCreationQueue,
  ticketQueue
};
