import api from './api';

function formatTimelineDate(value) {
  if (!value) return '';
  return new Date(value).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

const adminService = {
  async getStats() {
    const [dashboard, timeline] = await Promise.all([
      api.get('/admin/dashboard'),
      api.get('/admin/revenue-timeline?days=30'),
    ]);

    if (!dashboard?.overview) return dashboard;

    const recentOrders = (dashboard.recentOrders || []).map(order => ({
      id: order.id,
      user: order.User?.fullName || order.User?.email || order.guestName || order.guestEmail || 'Unknown',
      concert: order.Concert?.title || 'Unknown event',
      amount: Number(order.totalAmount || 0),
      time: order.createdAt ? new Date(order.createdAt).toLocaleDateString() : '',
      status: order.status,
    }));

    const revenueByMonth = (timeline.dailyRevenue || []).map(item => ({
      month: formatTimelineDate(item.date),
      revenue: Number(item.revenue || 0),
      orderCount: Number(item.orderCount || 0),
    }));

    return {
      totalRevenue: Number(dashboard.overview.totalRevenue || 0),
      totalTicketsSold: Number(dashboard.overview.totalTicketsSold || 0),
      activeConcerts: Number(dashboard.overview.publishedConcerts || 0),
      upcomingEvents: Number(dashboard.overview.totalConcerts || 0),
      totalUsers: Number(dashboard.overview.totalUsers || 0),
      audienceCount: Number(dashboard.overview.audienceCount || 0),
      pageViews: Number(dashboard.overview.pageViews || 0),
      uniqueVisitors: Number(dashboard.overview.uniqueVisitors || 0),
      conversionRate: Number(dashboard.overview.conversionRate || 0),
      periodOrders: Number(timeline.summary?.totalOrders || 0),
      avgDailyRevenue: Number(timeline.summary?.avgDailyRevenue || 0),
      revenueByMonth,
      topConcerts: timeline.topConcerts || [],
      recentOrders,
      ordersByStatus: dashboard.ordersByStatus || [],
      events: dashboard.events || [],
    };
  },

  async getUserSummary() {
    return api.get('/admin/users/summary');
  },

  async uploadGuestListCsv(concertId, file, ticketTypeId = '') {
    const formData = new FormData();
    formData.append('csv', file);
    if (ticketTypeId) formData.append('ticketTypeId', ticketTypeId);
    return api.upload(`/concerts/${concertId}/import-guests`, formData);
  },

  async uploadGuestListJson(concertId, jsonData) {
    return api.post(`/concerts/${concertId}/import-guests-json`, jsonData);
  },

  async getGuestList(concertId) {
    return api.get(`/concerts/${concertId}/guests`);
  },

  async getConcertStats(concertId) {
    return api.get(`/admin/concerts/${concertId}/revenue`);
  },

  async getManagedConcerts() {
    return api.get('/organizer/events');
  },

  async getPendingConcerts() {
    return api.get('/admin/concerts/pending');
  },

  async updateConcertApproval(concertId, status, reason = '') {
    return api.request(`/admin/concerts/${concertId}/approval`, {
      method: 'PATCH',
      body: JSON.stringify({ status, reason }),
    });
  },

  async updateConcertStatus(concertId, status) {
    return api.put(`/concerts/${concertId}`, { status });
  },

  async getUsers(page = 1, limit = 20, role = '') {
    const params = new URLSearchParams({ page, limit });
    if (role) params.append('role', role);
    return api.get(`/admin/users?${params.toString()}`);
  },

  async updateUserRole(userId, role) {
    return api.put(`/admin/users/${userId}/role`, { role });
  },

  async updateUserStatus(userId, data) {
    return api.request(`/admin/users/${userId}/status`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  },

  async getOrders(page = 1, limit = 20, status = '', concertId = '') {
    const params = new URLSearchParams({ page, limit });
    if (status) params.append('status', status);
    if (concertId) params.append('concertId', concertId);
    return api.get(`/admin/orders?${params.toString()}`);
  },

  async getNotifications(limit = 10) {
    return api.get(`/notifications?limit=${limit}`);
  },

  async markNotificationRead(id) {
    return api.put(`/notifications/${id}/read`, {});
  },

  // Artist Management
  async getArtists(page = 1, limit = 20, search = '') {
    const params = new URLSearchParams({ page, limit });
    if (search) params.append('search', search);
    return api.get(`/artists?${params.toString()}`);
  },

  async getArtist(id) {
    return api.get(`/artists/${id}`);
  },

  async createArtist(data) {
    return api.post('/artists', data);
  },

  async updateArtist(id, data) {
    return api.put(`/artists/${id}`, data);
  },

  async uploadArtistPdf(id, file) {
    const formData = new FormData();
    formData.append('pdf', file);
    return api.upload(`/artists/${id}/upload-pdf`, formData);
  },

  // Checker Staff Management
  async listCheckers(page = 1, limit = 20) {
    const params = new URLSearchParams({ page, limit });
    const res = await api.get(`/admin/checkers?${params.toString()}`);
    return res;
  },

  async getCheckerConcerts(checkerId) {
    return api.get(`/admin/checkers/${checkerId}/concerts`);
  },

  async assignCheckerConcerts(checkerId, concertIds) {
    return api.post(`/admin/checkers/${checkerId}/assign-concerts`, { concertIds });
  },

  async removeCheckerConcert(checkerId, concertId) {
    return api.delete(`/admin/checkers/${checkerId}/concerts/${concertId}`);
  },

  async createCheckerUser(data) {
    return api.post('/admin/users', data);
  },

  async updateUser(userId, data) {
    return api.put(`/admin/users/${userId}`, data);
  },

  async deleteUser(userId) {
    return api.delete(`/admin/users/${userId}`);
  },

  async getAllConcerts() {
    const res = await api.get('/concerts?limit=1000');
    // Handle both possible response formats
    if (res.concerts) return { concerts: res.concerts };
    if (res.data?.concerts) return { concerts: res.data.concerts };
    return { concerts: [] };
  },
};

export default adminService;
