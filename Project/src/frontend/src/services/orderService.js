import api from './api';

function generateIdempotencyKey() {
  return `idem-${Date.now()}-${Math.random().toString(36).substring(2, 10)}`;
}

const orderService = {
  async createOrder({ concertId, ticketTypeId, quantity, items, paymentMethod, guestName, guestEmail, guestPhone, guestFacebook, idempotencyKey }) {
    return api.post('/orders', {
      concertId,
      items: items || [{ ticketTypeId, quantity }],
      paymentMethod,
      guestName,
      guestEmail,
      guestPhone,
      guestFacebook,
      idempotencyKey: idempotencyKey || generateIdempotencyKey(),
    });
  },

  async getMyOrders(params = {}) {
    const query = new URLSearchParams();
    if (params.cursor) query.append('cursor', params.cursor);
    if (params.limit) query.append('limit', params.limit);
    
    return api.get(`/orders?${query.toString()}`).then(res => res);
  },

  async getOrderById(id) {
    return api.get(`/orders/${id}`);
  },

  async getOrder(id) {
    return api.get(`/orders/${id}`);
  },

  async payOrder(orderId) {
    return api.post(`/orders/${orderId}/pay`);
  },

  async cancelOrder(orderId) {
    return api.post(`/orders/${orderId}/cancel`);
  },

  async getAllOrders() {
    return api.get('/orders');
  },
};

export default orderService;
