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
    
    const response = await fetch(`${import.meta.env.VITE_API_URL}/api/artists/${id}/upload-pdf`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${localStorage.getItem('ticketbox_token')}`
      },
      body: formData
    });
    
    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error || 'Lỗi upload PDF');
    }
    
    return response.json();
  }
};

export default artistService;
