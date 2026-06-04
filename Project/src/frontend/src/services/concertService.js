import api from './api';

const concertService = {
  async getAll(filters = {}) {
    const params = new URLSearchParams(filters).toString();
    return api.get(`/concerts${params ? `?${params}` : ''}`);
  },

  async getById(id) {
    return api.get(`/concerts/${id}`).then(res => res.concert);
  },

  async create(data) {
    return api.post('/concerts', data);
  },

  async update(id, data) {
    return api.put(`/concerts/${id}`, data);
  },

  async delete(id) {
    return api.delete(`/concerts/${id}`);
  },
};

export default concertService;
