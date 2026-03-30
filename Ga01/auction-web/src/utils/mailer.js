// utils/mailer.js
import nodemailer from 'nodemailer';
import dotenv from 'dotenv';
import Handlebars from 'handlebars';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

// Load .env
dotenv.config();

// Resolve __dirname for ES module
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const TEMPLATES_DIR = path.join(__dirname, '..', 'views', 'emails');

// Create transporter for Gmail + App Password
const transporter = nodemailer.createTransport({
  host: process.env.MAIL_HOST || 'smtp.gmail.com',
  port: Number(process.env.MAIL_PORT) || 587,
  secure: false, // 587 = STARTTLS (an toàn + dễ dùng)
  auth: {
    user: process.env.MAIL_USER,
    pass: process.env.MAIL_PASS, // APP PASSWORD 16 ký tự
  },
  tls: {
    rejectUnauthorized: false,
  },
});

// Test transporter (optional)
transporter.verify(function (error, success) {
  if (error) {
    console.error('❌ SMTP ERROR:', error);
  } else {
    console.log('📧 SMTP Ready to send mail');
  }
});

// Export sendMail function
export async function sendMail({ to, subject, html }) {
  console.log('➡️ Sending mail to:', to);
  return transporter.sendMail({
    from: `"Online Auction" <${process.env.MAIL_USER}>`,
    to,
    subject,
    html,
  });
}

export { transporter };

// ========== HANDLEBARS TEMPLATE EMAIL ==========

// Register Handlebars helpers
Handlebars.registerHelper('formatNumber', function (value) {
  if (value == null) return '';
  return new Intl.NumberFormat('en-US').format(value);
});

Handlebars.registerHelper('eq', function (a, b) {
  return a === b;
});

Handlebars.registerHelper('not', function (value) {
  return !value;
});

Handlebars.registerHelper('and', function (a, b) {
  return a && b;
});

Handlebars.registerHelper('or', function (a, b) {
  return a || b;
});

// Template cache to avoid re-reading files
const templateCache = new Map();

/**
 * Compile a Handlebars template from the emails directory (with caching)
 * @param {string} templateName - Name of .hbs file (without extension)
 * @returns {Handlebars.TemplateDelegate}
 */
function compileTemplate(templateName) {
  if (templateCache.has(templateName)) {
    return templateCache.get(templateName);
  }
  const filePath = path.join(TEMPLATES_DIR, `${templateName}.hbs`);
  const source = fs.readFileSync(filePath, 'utf-8');
  const compiled = Handlebars.compile(source);
  templateCache.set(templateName, compiled);
  return compiled;
}

/**
 * Send email using a Handlebars template
 * @param {Object} options
 * @param {string} options.to - Recipient email
 * @param {string} options.subject - Email subject
 * @param {string} options.template - Template name (e.g. 'seller-new-bid')
 * @param {Object} options.context - Data to pass into the template
 */
export async function sendTemplateMail({ to, subject, template, context }) {
  const compiled = compileTemplate(template);
  const html = compiled(context);
  console.log('➡️ Sending template mail to:', to, '| template:', template);
  return transporter.sendMail({
    from: `"Online Auction" <${process.env.MAIL_USER}>`,
    to,
    subject,
    html,
  });
}
