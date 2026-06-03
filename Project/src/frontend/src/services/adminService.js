import { USE_MOCK } from '../utils/constants';
import { mockStats, mockGuestList, mockConcerts } from '../mock/data';
import api from './api';

const adminService = {
  async getStats() {
    if (USE_MOCK) {
      await new Promise(r => setTimeout(r, 600));
      return mockStats;
    }
    return api.get('/admin/dashboard').then(res => {
      if (!res?.overview) return res;
      const recentOrders = (res.recentOrders || []).map(order => ({
        id: order.id,
        user: order.User?.fullName || order.User?.email || 'Unknown',
        concert: order.Concert?.title || 'Unknown event',
        amount: Number(order.totalAmount || 0),
        time: order.createdAt ? new Date(order.createdAt).toLocaleDateString() : '',
        status: order.status,
      }));

      return {
        totalRevenue: Number(res.overview.totalRevenue || 0),
        totalTicketsSold: Number(res.overview.totalTicketsSold || 0),
        activeConcerts: Number(res.overview.publishedConcerts || 0),
        upcomingEvents: Number(res.overview.totalConcerts || 0),
        totalUsers: Number(res.overview.totalUsers || 0),
        audienceCount: Number(res.overview.audienceCount || 0),
        pageViews: Number(res.overview.pageViews || 0),
        uniqueVisitors: Number(res.overview.uniqueVisitors || 0),
        conversionRate: Number(res.overview.conversionRate || 0),
        revenueByMonth: [
          { month: 'Mon', revenue: Math.max(0, Number(res.overview.totalRevenue || 0) * 0.12) },
          { month: 'Tue', revenue: Math.max(0, Number(res.overview.totalRevenue || 0) * 0.18) },
          { month: 'Wed', revenue: Math.max(0, Number(res.overview.totalRevenue || 0) * 0.14) },
          { month: 'Thu', revenue: Math.max(0, Number(res.overview.totalRevenue || 0) * 0.22) },
          { month: 'Fri', revenue: Math.max(0, Number(res.overview.totalRevenue || 0) * 0.2) },
          { month: 'Sat', revenue: Math.max(0, Number(res.overview.totalRevenue || 0) * 0.3) },
          { month: 'Sun', revenue: Math.max(0, Number(res.overview.totalRevenue || 0) * 0.16) },
        ],
        topConcerts: mockStats.topConcerts,
        recentOrders: recentOrders.length ? recentOrders : mockStats.recentOrders,
        ordersByStatus: res.ordersByStatus || [],
        events: res.events || [],
      };
    });
  },

  async getUserSummary() {
    if (USE_MOCK) {
      await new Promise(r => setTimeout(r, 300));
      return {
        totalUsers: 24512,
        activeOrganizers: 1284,
        verifiedCheckers: 432,
        suspendedUsers: 8,
        byRole: { ADMIN: 4, ORGANIZER: 1284, CHECKER: 432, AUDIENCE: 22796 }
      };
    }
    return api.get('/admin/users/summary');
  },

  async uploadGuestListCsv(concertId, file) {
    if (USE_MOCK) {
      await new Promise(r => setTimeout(r, 1500));
      // Simulate CSV parsing results
      return {
        success: true,
        imported: 15,
        duplicates: 2,
        errors: [
          { row: 8, message: 'Email không hợp lệ: "invalid-email"' },
          { row: 14, message: 'Thiếu trường bắt buộc: phone' },
        ],
        total: 19,
      };
    }
    const formData = new FormData();
    formData.append('csv', file);
    return api.upload(`/concerts/${concertId}/import-guests`, formData);
  },

  async uploadGuestListJson(concertId, jsonData) {
    if (USE_MOCK) {
      await new Promise(r => setTimeout(r, 1000));
      return {
        success: true,
        successCount: jsonData.length - 1,
        duplicateCount: 0,
        errorCount: 1,
        errors: [`Row 1: Thiếu trường bắt buộc`],
        batchId: `BATCH-JSON-${Date.now()}`
      };
    }
    return api.post(`/concerts/${concertId}/import-guests-json`, jsonData);
  },

  async getGuestList(concertId) {
    if (USE_MOCK) {
      await new Promise(r => setTimeout(r, 400));
      if (concertId) {
        return mockGuestList.filter(g => g.concertId === concertId);
      }
      return mockGuestList;
    }
    return api.get(`/concerts/${concertId}/guests`);
  },

  async getConcertStats(concertId) {
    if (USE_MOCK) {
      await new Promise(r => setTimeout(r, 500));
      const concert = mockConcerts.find(c => c.id === concertId);
      if (!concert) throw new Error('Concert not found');
      const totalSold = concert.ticketTypes.reduce((sum, tt) => sum + (tt.totalQuantity - tt.remainingQuantity), 0);
      const totalRevenue = concert.ticketTypes.reduce((sum, tt) => sum + (tt.totalQuantity - tt.remainingQuantity) * tt.price, 0);
      return {
        totalSold,
        totalRevenue,
        totalCapacity: concert.totalCapacity,
        occupancyRate: ((totalSold / concert.totalCapacity) * 100).toFixed(1),
        byType: concert.ticketTypes.map(tt => ({
          type: tt.type,
          name: tt.name,
          sold: tt.totalQuantity - tt.remainingQuantity,
          total: tt.totalQuantity,
          remaining: tt.remainingQuantity,
          revenue: (tt.totalQuantity - tt.remainingQuantity) * tt.price,
        })),
      };
    }
    return api.get(`/admin/concerts/${concertId}/revenue`);
  },

  async getUsers(page = 1, limit = 20, role = '') {
    if (USE_MOCK) {
      await new Promise(r => setTimeout(r, 400));
      return {
        users: [{ id: '1', email: 'test@ticketbox.vn', fullName: 'Test User', role: 'AUDIENCE', createdAt: new Date().toISOString() }],
        pagination: { total: 1, page, limit, totalPages: 1 }
      };
    }
    const params = new URLSearchParams({ page, limit });
    if (role) params.append('role', role);
    return api.get(`/admin/users?${params.toString()}`);
  },

  async updateUserRole(userId, role) {
    if (USE_MOCK) {
      await new Promise(r => setTimeout(r, 400));
      return { message: 'Success' };
    }
    return api.put(`/admin/users/${userId}/role`, { role });
  },

  async getOrders(page = 1, limit = 20, status = '', concertId = '') {
    if (USE_MOCK) {
      await new Promise(r => setTimeout(r, 400));
      return {
        orders: [],
        pagination: { total: 0, page, limit, totalPages: 0 }
      };
    }
    const params = new URLSearchParams({ page, limit });
    if (status) params.append('status', status);
    if (concertId) params.append('concertId', concertId);
    return api.get(`/admin/orders?${params.toString()}`);
  }
};

export default adminService;
