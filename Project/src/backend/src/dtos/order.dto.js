/**
 * Order DTOs
 */

class OrderDTO {
  static toDetailResponse(order) {
    if (!order) return null;
    
    // Check if order is a Sequelize instance
    const data = typeof order.toJSON === 'function' ? order.toJSON() : order;

    return {
      id: data.id,
      userId: data.userId,
      concertId: data.concertId,
      totalAmount: data.totalAmount,
      status: data.status,
      paymentMethod: data.paymentMethod,
      createdAt: data.createdAt,
      paidAt: data.paidAt,
      idempotencyKey: data.idempotencyKey,
      items: data.items ? data.items.map(item => ({
        id: item.id,
        ticketTypeId: item.ticketTypeId,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        TicketType: item.TicketType ? {
          name: item.TicketType.name,
          zoneId: item.TicketType.zoneId
        } : null
      })) : [],
      Concert: data.Concert ? {
        title: data.Concert.title,
        eventDate: data.Concert.eventDate,
        venue: data.Concert.venue ? data.Concert.venue.name : null
      } : null
    };
  }
}

module.exports = OrderDTO;
