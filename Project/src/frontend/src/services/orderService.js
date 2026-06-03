import { USE_MOCK } from '../utils/constants';
import { mockOrders, mockConcerts } from '../mock/data';
import api from './api';

function generateIdempotencyKey() {
  return `idem-${Date.now()}-${Math.random().toString(36).substring(2, 10)}`;
}

const orderService = {
  async createOrder({ concertId, ticketTypeId, quantity, items, paymentMethod, guestName, guestEmail, guestPhone, guestFacebook, idempotencyKey }) {
    if (USE_MOCK) {
      await new Promise(r => setTimeout(r, 1000));
      const concert = mockConcerts.find(c => c.id === concertId);
      if (!concert) throw new Error('order.error.concertNotFound');
      const targetItems = items || [{ ticketTypeId, quantity }];
      const ticketType = concert.ticketTypes.find(tt => tt.id === targetItems[0].ticketTypeId);
      if (!ticketType) throw new Error('order.error.ticketTypeNotFound');
      if (ticketType.remainingQuantity < targetItems[0].quantity) throw new Error('order.error.notEnoughTickets');

      // Simulate atomic ticket reservation
      ticketType.remainingQuantity -= targetItems[0].quantity;

      const order = {
        id: `order-${Date.now()}`,
        userId: 'user-001',
        concertId,
        concertTitle: concert.title,
        ticketTypeId: targetItems[0].ticketTypeId,
        ticketTypeName: ticketType.name,
        ticketType: ticketType.type,
        quantity: targetItems[0].quantity,
        unitPrice: ticketType.price,
        totalAmount: ticketType.price * targetItems[0].quantity,
        status: 'PENDING',
        paymentMethod,
        idempotencyKey: idempotencyKey || generateIdempotencyKey(),
        createdAt: new Date().toISOString(),
        paidAt: null,
      };
      mockOrders.push(order);
      return { order, paymentUrl: `/payment-result?orderId=${order.id}&status=success` };
    }
    return api.post('/orders', { 
      concertId, 
      items: items || [{ ticketTypeId, quantity }], 
      paymentMethod, 
      guestName, 
      guestEmail, 
      guestPhone, 
      guestFacebook,
      idempotencyKey: idempotencyKey || generateIdempotencyKey() 
    });
  },

  async getMyOrders() {
    if (USE_MOCK) {
      await new Promise(r => setTimeout(r, 400));
      return mockOrders.filter(o => o.userId === 'user-001');
    }
    return api.get('/orders').then(res => res.orders || []);
  },

  async getOrderById(id) {
    if (USE_MOCK) {
      await new Promise(r => setTimeout(r, 300));
      const order = mockOrders.find(o => o.id === id);
      if (!order) throw new Error('order.error.notFound');
      return order;
    }
    return api.get(`/orders/${id}`);
  },

  async confirmPayment(orderId) {
    if (USE_MOCK) {
      await new Promise(r => setTimeout(r, 800));
      const order = mockOrders.find(o => o.id === orderId);
      if (!order) throw new Error('order.error.notFound');
      order.status = 'COMPLETED';
      order.paidAt = new Date().toISOString();
      return order;
    }
    return api.post(`/orders/${orderId}/confirm`);
  },

  async cancelOrder(orderId) {
    if (USE_MOCK) {
      await new Promise(r => setTimeout(r, 500));
      const order = mockOrders.find(o => o.id === orderId);
      if (!order) throw new Error('order.error.notFound');
      if (order.status !== 'PENDING') throw new Error('order.error.cannotCancel');
      order.status = 'CANCELLED';
      return { message: 'order.success.cancel' };
    }
    return api.post(`/orders/${orderId}/cancel`);
  },

  async getAllOrders() {
    if (USE_MOCK) {
      await new Promise(r => setTimeout(r, 500));
      return mockOrders;
    }
    return api.get('/orders');
  },
};

export default orderService;
