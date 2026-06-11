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

  async validateCart({ concertId, items }) {
    return api.post('/orders/validate-cart', {
      concertId,
      items
    });
  },

  async getMyOrders(params = {}) {
    const query = new URLSearchParams();
    if (params.cursor) query.append('cursor', params.cursor);
    if (params.limit) query.append('limit', params.limit);
    if (params.status && params.status !== 'ALL') query.append('status', params.status);
    if (params.page) query.append('page', params.page);
    
    return api.get(`/orders?${query.toString()}`).then(res => res);
  },

  async getOrderById(id) {
    return api.get(`/orders/${id}`);
  },

  async getOrder(id) {
    return api.get(`/orders/${id}`);
  },

  async payOrder(orderId, paymentMethod) {
    return api.post(`/orders/${orderId}/pay`, { paymentMethod });
  },

  async cancelOrder(orderId) {
    return api.post(`/orders/${orderId}/cancel`);
  },

  async markValidating(orderId) {
    return api.post(`/payments/mark-validating/${orderId}`);
  },

  async getAllOrders() {
    return api.get('/orders');
  },

  async validateReturn(payload) {
    return api.post('/payments/validate-return', payload);
  },
};

export default orderService;
