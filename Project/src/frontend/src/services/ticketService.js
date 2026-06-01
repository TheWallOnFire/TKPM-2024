import { USE_MOCK } from '../utils/constants';
import { mockTickets } from '../mock/data';
import api from './api';

const ticketService = {
  async getMyTickets() {
    if (USE_MOCK) {
      await new Promise(r => setTimeout(r, 400));
      return mockTickets;
    }
    return api.get('/tickets').then(res => res.tickets || []);
  },

  async getTicketById(id) {
    if (USE_MOCK) {
      await new Promise(r => setTimeout(r, 200));
      const ticket = mockTickets.find(t => t.id === id);
      if (!ticket) throw new Error('Vé không tồn tại');
      return ticket;
    }
    return api.get(`/tickets/${id}`);
  },
};

export default ticketService;
