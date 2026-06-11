/**
 * Ticket DTOs
 */

class TicketDTO {
  static toListResponse(t) {
    if (!t) return null;
    
    // Support both Prisma and Sequelize mapping
    const ticketTypes = t.ticket_types || t.TicketType || {};
    const orders = t.orders || t.Order || {};
    const concerts = orders.concerts || orders.Concert || {};
    const venues = concerts.venues || concerts.venue || {};

    return {
      id: t.id,
      orderId: t.order_id || t.orderId,
      ticketTypeId: t.ticket_type_id || t.ticketTypeId,
      userId: t.user_id || t.userId,
      qrCode: t.qr_code || t.qrCode,
      status: t.status,
      checkedInAt: t.checked_in_at || t.checkedInAt,
      createdAt: t.createdAt,
      TicketType: {
        id: ticketTypes.id,
        name: ticketTypes.name,
        price: ticketTypes.price,
        zoneId: ticketTypes.zone_id || ticketTypes.zoneId
      },
      Order: {
        id: orders.id,
        concertId: orders.concert_id || orders.concertId,
        status: orders.status,
        totalAmount: orders.total_amount || orders.totalAmount,
        paidAt: orders.paid_at || orders.paidAt,
        Concert: {
          id: concerts.id,
          title: concerts.title,
          description: concerts.description,
          artistName: concerts.concert_artists?.map(ca => ca.artists?.name).filter(Boolean).join(', ') || null,
          venue: venues.name || null,
          address: venues.address || null,
          eventDate: concerts.event_date || concerts.eventDate,
          doorsOpen: concerts.doors_open || concerts.doorsOpen,
          coverImage: concerts.cover_image || concerts.coverImage
        }
      }
    };
  }
}

module.exports = TicketDTO;
