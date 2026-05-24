// API Configuration
export const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001/api';
export const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || 'http://localhost:3001';
export const USE_MOCK = import.meta.env.VITE_USE_MOCK !== 'false'; // default true

// Roles
export const ROLES = {
  AUDIENCE: 'AUDIENCE',
  ORGANIZER: 'ORGANIZER',
  CHECKER: 'CHECKER',
};

// Ticket Types
export const TICKET_TYPES = {
  SVIP: { key: 'SVIP', label: 'SVIP', color: '#ec4899', gradient: 'linear-gradient(135deg, #ec4899, #8b5cf6)' },
  VIP: { key: 'VIP', label: 'VIP', color: '#f59e0b', gradient: 'linear-gradient(135deg, #f59e0b, #d97706)' },
  CAT1: { key: 'CAT1', label: 'CAT 1', color: '#06b6d4', gradient: 'linear-gradient(135deg, #06b6d4, #0891b2)' },
  CAT2: { key: 'CAT2', label: 'CAT 2', color: '#10b981', gradient: 'linear-gradient(135deg, #10b981, #059669)' },
  GA: { key: 'GA', label: 'General Admission', color: '#8b5cf6', gradient: 'linear-gradient(135deg, #8b5cf6, #7c3aed)' },
};

// Order Status
export const ORDER_STATUS = {
  PENDING: 'PENDING',
  PROCESSING: 'PROCESSING',
  COMPLETED: 'COMPLETED',
  FAILED: 'FAILED',
  CANCELLED: 'CANCELLED',
  REFUNDED: 'REFUNDED',
};

// Concert Status
export const CONCERT_STATUS = {
  DRAFT: 'DRAFT',
  PUBLISHED: 'PUBLISHED',
  ON_SALE: 'ON_SALE',
  SOLD_OUT: 'SOLD_OUT',
  COMPLETED: 'COMPLETED',
  CANCELLED: 'CANCELLED',
};

// Payment Methods
export const PAYMENT_METHODS = {
  VNPAY: { key: 'VNPAY', label: 'VNPAY', icon: '💳' },
  MOMO: { key: 'MOMO', label: 'MoMo', icon: '📱' },
};

// Checkout timer (15 minutes)
export const CHECKOUT_TIMEOUT_MS = 15 * 60 * 1000;

// Max items per page
export const PAGE_SIZE = 12;
