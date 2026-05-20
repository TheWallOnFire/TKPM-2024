const { Sequelize } = require('sequelize');

const dbName = process.env.DB_NAME || 'ticketbox_db';
const dbUser = process.env.DB_USER || 'ticketbox_user';
const dbPassword = process.env.DB_PASSWORD || 'ticketbox_secure_password';
const dbHost = process.env.DB_HOST || 'localhost';
const dbPort = process.env.DB_PORT || 5432;

console.log(`Connecting to database ${dbName} on ${dbHost}:${dbPort}...`);

const sequelize = new Sequelize(dbName, dbUser, dbPassword, {
  host: dbHost,
  port: dbPort,
  dialect: 'postgres',
  logging: process.env.NODE_ENV === 'development' ? console.log : false,
  define: {
    timestamps: false, // Match our seed.sql schema which has manual timestamps
    underscored: true // Use snake_case for database columns
  },
  pool: {
    max: 20,
    min: 2,
    acquire: 30000,
    idle: 10000
  }
});

module.exports = sequelize;
