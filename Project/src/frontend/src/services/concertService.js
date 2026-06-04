import { USE_MOCK } from '../utils/constants';
import { mockConcerts } from '../mock/data';
import api from './api';

const concertService = {
  async getAll(filters = {}) {
    if (USE_MOCK) {
      await new Promise(r => setTimeout(r, 500));
      let concerts = [...mockConcerts];
      if (filters.status) {
        concerts = concerts.filter(c => c.status === filters.status);
      }
      if (filters.search) {
        const q = filters.search.toLowerCase();
        concerts = concerts.filter(c =>
          c.title.toLowerCase().includes(q) ||
          c.city.toLowerCase().includes(q) ||
          c.venue.toLowerCase().includes(q)
        );
      }
      if (filters.city) {
        concerts = concerts.filter(c => c.city === filters.city);
      }
      return { concerts, total: concerts.length };
    }
    const params = new URLSearchParams(filters).toString();
    return api.get(`/concerts?${params}`);
  },

  async getById(id) {
    if (USE_MOCK) {
      await new Promise(r => setTimeout(r, 400));
      const concert = mockConcerts.find(c => c.id === id);
      if (!concert) throw new Error('order.error.concertNotFound');
      return concert;
    }
    return api.get(`/concerts/${id}`).then(res => res.concert);
  },

  async create(data) {
    if (USE_MOCK) {
      await new Promise(r => setTimeout(r, 800));
      const newConcert = {
        id: `concert-${Date.now()}`,
        ...data,
        status: 'DRAFT',
        ticketTypes: data.ticketTypes.map((tt, i) => ({
          ...tt,
          id: `tt-new-${Date.now()}-${i}`,
          remainingQuantity: tt.totalQuantity,
        })),
      };
      mockConcerts.push(newConcert);
      return newConcert;
    }
    return api.post('/concerts', data);
  },

  async update(id, data) {
    if (USE_MOCK) {
      await new Promise(r => setTimeout(r, 600));
      const index = mockConcerts.findIndex(c => c.id === id);
      if (index === -1) throw new Error('order.error.concertNotFound');
      mockConcerts[index] = { ...mockConcerts[index], ...data };
      return mockConcerts[index];
    }
    return api.put(`/concerts/${id}`, data);
  },

  async delete(id) {
    if (USE_MOCK) {
      await new Promise(r => setTimeout(r, 500));
      const index = mockConcerts.findIndex(c => c.id === id);
      if (index === -1) throw new Error('order.error.concertNotFound');
      mockConcerts[index].status = 'CANCELLED';
      return { success: true };
    }
    return api.delete(`/concerts/${id}`);
  },
};

export default concertService;
