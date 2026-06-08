import api from './api';
import { normalizeUser } from '../utils/user';

export function parseToken(token) {
  try {
    const base64Url = token.split('.')[1] || token;
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
    return JSON.parse(decodeURIComponent(escape(atob(base64))));
  } catch {
    return null;
  }
}

const authService = {
  async login(email, password) {
    return api.post('/auth/login', { email, password }).then(res => ({ ...res, user: normalizeUser(res.user) }));
  },

  async adminLogin(email, password) {
    return api.post('/auth/login/admin', { email, password }).then(res => ({ ...res, user: normalizeUser(res.user) }));
  },

  async checkerLogin(email, password) {
    return api.post('/auth/login/checker', { email, password }).then(res => ({ ...res, user: normalizeUser(res.user) }));
  },

  async register(data) {
    return api.post('/auth/register', data).then(res => ({ ...res, user: normalizeUser(res.user) }));
  },

  async getProfile() {
    return api.get('/auth/me').then(res => normalizeUser(res.user));
  },

  async updateProfile(data) {
    return api.put('/auth/me', data).then(res => ({ ...res, user: normalizeUser(res.user) }));
  },

  async changePassword(data) {
    return api.put('/auth/change-password', data);
  },
};

export default authService;
