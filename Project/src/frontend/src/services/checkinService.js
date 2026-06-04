import api from './api';

const checkinService = {
  async getEvents() {
    return api.get('/checkin/events').then(res => res.events || []);
  },

  async getStats(concertId) {
    return api.get(`/checkin/stats/${concertId}`);
  },

  async getRecentScans(concertId) {
    const params = concertId ? `?concertId=${encodeURIComponent(concertId)}` : '';
    return api.get(`/checkin/recent${params}`).then(res => res.scans || []);
  },

  async verify({ qrCode, guestId, deviceId }) {
    return api.post('/checkin/verify', { qrCode, guestId, deviceId });
  },

  async getOfflineBundle(concertId) {
    return api.get(`/checkin/offline-bundle/${concertId}`);
  },

  async sync(records) {
    return api.post('/checkin/sync', { records });
  },
};

export default checkinService;
