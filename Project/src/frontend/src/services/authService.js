import { USE_MOCK } from '../utils/constants';
import { mockUsers } from '../mock/data';
import api from './api';
import { normalizeUser } from '../utils/user';

// Simple JWT-like token for mock (base64 encoded JSON)
function createMockToken(user) {
  const payload = {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    exp: Date.now() + 24 * 60 * 60 * 1000,
  };
  return btoa(unescape(encodeURIComponent(JSON.stringify(payload))));
}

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
    if (USE_MOCK) {
      await new Promise(r => setTimeout(r, 600));
      const user = mockUsers.find(u => u.email === email && u.password === password);
      if (!user) throw new Error('auth.error.invalidCredentials');
      const token = createMockToken(user);
      return { token, user: normalizeUser({ id: user.id, name: user.name, email: user.email, role: user.role, phone: user.phone }) };
    }
    return api.post('/auth/login', { email, password }).then(res => ({ ...res, user: normalizeUser(res.user) }));
  },

  async register(data) {
    if (USE_MOCK) {
      await new Promise(r => setTimeout(r, 800));
      const exists = mockUsers.find(u => u.email === data.email);
      if (exists) throw new Error('auth.error.emailInUse');
      const newUser = {
        id: `user-${Date.now()}`,
        name: data.fullName,
        email: data.email,
        password: data.password,
        role: data.role || 'AUDIENCE',
        phone: data.phone || '',
      };
      mockUsers.push(newUser);
      const token = createMockToken(newUser);
      return { token, user: normalizeUser({ id: newUser.id, name: newUser.name, fullName: newUser.name, email: newUser.email, role: newUser.role, phone: newUser.phone }) };
    }
    return api.post('/auth/register', data).then(res => ({ ...res, user: normalizeUser(res.user) }));
  },

  async getProfile() {
    if (USE_MOCK) {
      await new Promise(r => setTimeout(r, 300));
      const token = localStorage.getItem('ticketbox_token');
      if (!token) throw new Error('Unauthorized');
      const payload = parseToken(token);
      if (!payload || payload.exp < Date.now()) throw new Error('Token expired');
      const user = mockUsers.find(u => u.id === payload.id);
      if (!user) throw new Error('User not found');
      return normalizeUser({ id: user.id, name: user.name, email: user.email, role: user.role, phone: user.phone });
    }
    return api.get('/auth/me').then(res => normalizeUser(res.user));
  },

  async updateProfile(data) {
    if (USE_MOCK) {
      await new Promise(r => setTimeout(r, 500));
      return { message: 'auth.success.updateProfile', user: data };
    }
    return api.put('/auth/me', data).then(res => ({ ...res, user: normalizeUser(res.user) }));
  },

  async changePassword(data) {
    if (USE_MOCK) {
      await new Promise(r => setTimeout(r, 500));
      return { message: 'auth.success.changePassword' };
    }
    return api.put('/auth/change-password', data);
  },
};

export default authService;
