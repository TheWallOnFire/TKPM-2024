import api from './api';

const ticketService = {
  async getMyTickets() {
    return api.get('/tickets').then(res => {
      const tickets = res.tickets || [];
      return tickets.map(t => ({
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
      }));
    });
  },

  async getTicketById(id) {
    return api.get(`/tickets/${id}`);
  },
};

export default ticketService;
