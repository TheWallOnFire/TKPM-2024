import api from './api';

const artistService = {
  async getAll(filters = {}) {
    const params = new URLSearchParams(filters).toString();
    return api.get(`/artists${params ? `?${params}` : ''}`);
  },

  async getById(id) {
    return api.get(`/artists/${id}`).then(res => res.artist);
  },

  async create(data) {
    return api.post('/artists', data);
  },

  async update(id, data) {
    return api.put(`/artists/${id}`, data);
  },

  async uploadPdf(id, file) {
    const formData = new FormData();
    formData.append('pdf', file);
    return api.upload(`/artists/${id}/upload-pdf`, formData);
  }
};

export default artistService;
