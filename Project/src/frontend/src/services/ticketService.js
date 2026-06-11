import api from './api';

function mapTicket(t) {
  return {
    id: t.id,
    orderId: t.orderId,
    concertId: t.Order?.concertId,
    concertTitle: t.Order?.Concert?.title,
    concertDate: t.Order?.Concert?.eventDate,
    venue: t.Order?.Concert?.venue,
    ticketTypeId: t.TicketType?.id || t.ticketTypeId,
    ticketType: t.TicketType?.name,
    ticketTypeName: t.TicketType?.name,
    seatInfo: t.TicketType?.zoneId || 'General',
    qrData: t.qrCode,
    color: '#06b6d4',
    status: t.Order?.status || 'PAID',
    purchaseDate: t.Order?.createdAt || t.createdAt,
    expiryDate: t.Order?.Concert?.eventDate,
  };
}

const ticketService = {
  async getMyTickets(params = {}) {
    const query = new URLSearchParams(params).toString();
    return api.get(`/tickets${query ? `?${query}` : ''}`).then(res => {
      const tickets = res.tickets || [];
      return tickets.map(mapTicket);
    });
  },

  async getMyGroupedTickets() {
    return api.get('/tickets/grouped').then(res => res.groups || []);
  },

  async getMyTicketsPage(params = {}) {
    const query = new URLSearchParams(params).toString();
    return api.get(`/tickets${query ? `?${query}` : ''}`).then(res => {
      const tickets = res.tickets || [];
      return {
        tickets: tickets.map(mapTicket),
        pagination: res.pagination || {
          total: tickets.length,
          page: params.page || 1,
          limit: params.limit || tickets.length,
          totalPages: 1,
        },
      };
    });
  },

  async getTicketById(id) {
    return api.get(`/tickets/${id}`);
  },

  async generateTicket(concertId, ticketTypeId) {
    return api.post('/tickets/generate', { concertId, ticketTypeId });
  },
};

export default ticketService;
