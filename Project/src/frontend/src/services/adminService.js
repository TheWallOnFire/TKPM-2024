import { USE_MOCK } from '../utils/constants';
import { mockStats, mockGuestList, mockConcerts } from '../mock/data';
import api from './api';

const adminService = {
  async getStats() {
    if (USE_MOCK) {
      await new Promise(r => setTimeout(r, 600));
      return mockStats;
    }
    return api.get('/admin/stats');
  },

  async uploadArtistPdf(concertId, file) {
    if (USE_MOCK) {
      await new Promise(r => setTimeout(r, 2000));
      // Simulate AI processing
      return {
        success: true,
        generatedBio: `Đây là bản giới thiệu nghệ sĩ được tạo tự động bởi AI từ file "${file.name}". Nội dung đã được tối ưu hóa để hiển thị trên trang chi tiết concert, bao gồm thông tin về sự nghiệp, các giải thưởng nổi bật và phong cách âm nhạc đặc trưng của nghệ sĩ.`,
      };
    }
    const formData = new FormData();
    formData.append('pdf', file);
    return api.upload(`/admin/concerts/${concertId}/artist-bio`, formData);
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
    return api.upload(`/admin/concerts/${concertId}/guest-list`, formData);
  },

  async getGuestList(concertId) {
    if (USE_MOCK) {
      await new Promise(r => setTimeout(r, 400));
      if (concertId) {
        return mockGuestList.filter(g => g.concertId === concertId);
      }
      return mockGuestList;
    }
    return api.get(`/admin/concerts/${concertId}/guest-list`);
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
    return api.get(`/admin/concerts/${concertId}/stats`);
  },
};

export default adminService;
