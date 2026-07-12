const axios = require('axios');

const API_URL = process.env.API_URL || 'http://localhost:5001/api';

const apiClient = axios.create({
  baseURL: API_URL,
  validateStatus: () => true // Allow handling all status codes in tests
});

/**
 * Generate a random user and log them in to get a token.
 * Since this is a test, you might want to call the real register/login endpoints.
 */
async function registerAndLogin(email, password = 'password123', fullName = 'Test User') {
  // Register
  await apiClient.post('/auth/register', {
    email,
    password,
    fullName,
    phone: '0123456789'
  });
  
  // Login
  const loginRes = await apiClient.post('/auth/login', {
    email,
    password
  });
  
  return loginRes.data.token;
}

/**
 * Perform a login for an existing user
 */
async function login(email, password = 'password123') {
  let endpoint = '/auth/login';
  if (email.includes('admin')) {
    endpoint = '/auth/login/admin';
  } else if (email.includes('checker')) {
    endpoint = '/auth/login/checker';
  }
  const loginRes = await apiClient.post(endpoint, {
    email,
    password
  });
  return loginRes.data.token;
}

module.exports = {
  apiClient,
  registerAndLogin,
  login,
  API_URL
};
