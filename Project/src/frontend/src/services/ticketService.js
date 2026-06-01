import { USE_MOCK } from '../utils/constants';
import { mockTickets } from '../mock/data';
import api from './api';

const ticketService = {
  async getMyTickets() {
    if (USE_MOCK) {
      await new Promise(r => setTimeout(r, 400));
      return mockTickets;
    }
    return api.get('/tickets').then(res => {
      const tickets = res.tickets || [];
      return tickets.map(t => ({
        id: t.id,
        orderId: t.orderId,
        concertId: t.Order?.concertId,
        concertTitle: t.Order?.Concert?.title,
        concertDate: t.Order?.Concert?.eventDate,
        venue: t.Order?.Concert?.venue,
        ticketType: t.TicketType?.name,
        ticketTypeName: t.TicketType?.name,
        seatInfo: t.TicketType?.zoneId || 'General',
        qrData: t.qrCode,
        color: '#06b6d4',
        status: t.Order?.status || 'PAID',
        purchaseDate: t.Order?.createdAt || t.createdAt,
        expiryDate: t.Order?.Concert?.eventDate
      }));
    });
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
