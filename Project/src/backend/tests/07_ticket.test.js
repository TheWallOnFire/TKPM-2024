/* eslint-env jest */
const ticketController = require('../src/modules/ticket/ticket.controller');
const { Ticket } = require('../src/models');

jest.mock('../src/models', () => ({
  Ticket: {
    findAndCountAll: jest.fn(),
    findOne: jest.fn()
  },
  TicketType: {},
  Order: {},
  Concert: {}
}));

describe('Ticket Controller', () => {
  let req, res;

  beforeEach(() => {
    jest.clearAllMocks();
    req = { query: {}, params: {}, user: { id: 'user-1' } };
    res = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn()
    };
  });

  describe('listTickets', () => {
    it('should return tickets with pagination', async () => {
      Ticket.findAndCountAll.mockResolvedValueOnce({ count: 1, rows: [{ id: 'd0000000-0000-0000-0000-000000000001' }] });

      await ticketController.listTickets(req, res);
      expect(Ticket.findAndCountAll).toHaveBeenCalled();
      expect(res.json).toHaveBeenCalledWith(expect.objectContaining({
        tickets: [{ id: 'd0000000-0000-0000-0000-000000000001' }],
        pagination: expect.any(Object)
      }));
    });

    it('should return 500 on database error', async () => {
      Ticket.findAndCountAll.mockRejectedValueOnce(new Error('DB Error'));

      await ticketController.listTickets(req, res);
      expect(res.status).toHaveBeenCalledWith(500);
    });
  });

  describe('getTicket', () => {
    it('should return 404 if ticket not found or belongs to others', async () => {
      req.params = { id: 'd0000000-0000-0000-0000-000000000001' };
      Ticket.findOne.mockResolvedValueOnce(null);

      await ticketController.getTicket(req, res);
      expect(res.status).toHaveBeenCalledWith(404);
      expect(res.json).toHaveBeenCalledWith({ error: expect.any(String) });
    });

    it('should return ticket details', async () => {
      req.params = { id: 'd0000000-0000-0000-0000-000000000001' };
      Ticket.findOne.mockResolvedValueOnce({ id: 'd0000000-0000-0000-0000-000000000001', qrCode: 'ABC' });

      await ticketController.getTicket(req, res);
      expect(res.json).toHaveBeenCalledWith({ ticket: { id: 'd0000000-0000-0000-0000-000000000001', qrCode: 'ABC' } });
    });

    it('should return 400 if ID is invalid', async () => {
      req.params = { id: 'invalid-id' };
      await ticketController.getTicket(req, res);
      expect(res.status).toHaveBeenCalledWith(400);
    });

    it('should return 500 on database error', async () => {
      req.params = { id: 'f0000000-0000-0000-0000-000000000001' };
      Ticket.findOne.mockRejectedValueOnce(new Error('DB Error'));

      await ticketController.getTicket(req, res);
      expect(res.status).toHaveBeenCalledWith(500);
    });
  });
});
