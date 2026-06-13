/* eslint-env jest */
const ticketController = require('../src/modules/ticket/ticket.controller');

// Mock Prisma
jest.mock('../src/config/prisma', () => ({
  tickets: {
    count: jest.fn(),
    findMany: jest.fn(),
    findFirst: jest.fn(),
    create: jest.fn()
  },
  order_items: {
    findMany: jest.fn()
  }
}));

const prisma = require('../src/config/prisma');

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
      prisma.tickets.count.mockResolvedValueOnce(1);
      prisma.tickets.findMany.mockResolvedValueOnce([
        {
          id: 'd0000000-0000-0000-0000-000000000001',
          ticket_types: { id: 'tt1', name: 'VIP', price: 1000, zone_id: 'z1' },
          orders: {
            id: 'order1', concert_id: 'c1', status: 'SUCCESS',
            concerts: { id: 'c1', title: 'Concert A', venue: 'Venue A' }
          }
        }
      ]);

      await ticketController.listTickets(req, res);

      expect(prisma.tickets.count).toHaveBeenCalled();
      expect(prisma.tickets.findMany).toHaveBeenCalled();
      expect(res.json).toHaveBeenCalledWith(expect.objectContaining({
        tickets: expect.any(Array),
        pagination: expect.any(Object)
      }));
      expect(res.json.mock.calls[0][0].tickets[0].id).toBe('d0000000-0000-0000-0000-000000000001');
    });

    it('should return 500 on database error', async () => {
      prisma.tickets.count.mockRejectedValueOnce(new Error('DB Error'));

      await ticketController.listTickets(req, res);
      expect(res.status).toHaveBeenCalledWith(500);
    });
  });

  describe('getTicket', () => {
    it('should return 404 if ticket not found or belongs to others', async () => {
      req.params = { id: 'd0000000-0000-0000-0000-000000000001' };
      prisma.tickets.findFirst.mockResolvedValueOnce(null);

      await ticketController.getTicket(req, res);
      expect(res.status).toHaveBeenCalledWith(404);
      expect(res.json).toHaveBeenCalledWith({ error: expect.any(String) });
    });

    it('should return ticket details', async () => {
      req.params = { id: 'd0000000-0000-0000-0000-000000000001' };
      prisma.tickets.findFirst.mockResolvedValueOnce({
        id: 'd0000000-0000-0000-0000-000000000001',
        qr_code: 'ABC',
        ticket_types: { id: 'tt1', name: 'VIP', price: 1000, zone_id: 'z1' },
        orders: {
          id: 'order1', concert_id: 'c1', status: 'SUCCESS',
          concerts: { id: 'c1', title: 'Concert A', venue: 'Venue A', address: '123 St' }
        }
      });

      await ticketController.getTicket(req, res);
      expect(res.json).toHaveBeenCalledWith({
        ticket: expect.objectContaining({
          id: 'd0000000-0000-0000-0000-000000000001',
          qrCode: 'ABC'
        })
      });
    });

    it('should return 400 if ID is invalid', async () => {
      req.params = { id: 'invalid-id' };
      await ticketController.getTicket(req, res);
      expect(res.status).toHaveBeenCalledWith(400);
    });

    it('should return 500 on database error', async () => {
      req.params = { id: 'f0000000-0000-0000-0000-000000000001' };
      prisma.tickets.findFirst.mockRejectedValueOnce(new Error('DB Error'));

      await ticketController.getTicket(req, res);
      expect(res.status).toHaveBeenCalledWith(500);
    });
  });
  describe('getGroupedTickets', () => {
    it('should return grouped tickets', async () => {
      prisma.order_items.findMany.mockResolvedValueOnce([
        {
          quantity: 2,
          ticket_types: { id: 'tt1', name: 'VIP', price: 1000, zone_id: 'z1' },
          orders: {
            id: 'order1', concert_id: 'c1', status: 'SUCCESS',
            concerts: { id: 'c1', title: 'Concert A', event_date: '2024-12-01', venue: 'Venue A' }
          }
        }
      ]);
      prisma.tickets.findMany.mockResolvedValueOnce([
        { id: 't1', qr_code: 'QR1', status: 'UNUSED', order_id: 'order1', orders: { concert_id: 'c1' }, ticket_type_id: 'tt1', createdAt: new Date() }
      ]);

      await ticketController.getGroupedTickets(req, res);
      expect(res.json).toHaveBeenCalledWith({
        groups: expect.arrayContaining([
          expect.objectContaining({
            concertId: 'c1',
            availableToGenerate: 1
          })
        ])
      });
    });

    it('should return 500 on database error', async () => {
      prisma.order_items.findMany.mockRejectedValueOnce(new Error('DB Error'));
      await ticketController.getGroupedTickets(req, res);
      expect(res.status).toHaveBeenCalledWith(500);
    });
  });

  describe('generateTicket', () => {
    it('should return 400 if missing concertId or ticketTypeId', async () => {
      req.body = { concertId: 'c1' }; // missing ticketTypeId
      await ticketController.generateTicket(req, res);
      expect(res.status).toHaveBeenCalledWith(400);
    });

    it('should return 400 if no purchased tickets', async () => {
      req.body = { concertId: 'c1', ticketTypeId: 'tt1' };
      prisma.order_items.findMany.mockResolvedValueOnce([]);
      await ticketController.generateTicket(req, res);
      expect(res.status).toHaveBeenCalledWith(400);
    });

    it('should return 400 if generated tickets >= purchased tickets', async () => {
      req.body = { concertId: 'c1', ticketTypeId: 'tt1' };
      prisma.order_items.findMany.mockResolvedValueOnce([{ quantity: 1, order_id: 'order1' }]);
      prisma.tickets.count.mockResolvedValueOnce(1); // Already 1 ticket generated
      await ticketController.generateTicket(req, res);
      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({ error: 'Bạn đã tạo đủ số vé tương ứng với số lượng đã mua.' });
    });

    it('should generate a new ticket successfully', async () => {
      req.body = { concertId: 'c1', ticketTypeId: 'tt1' };
      prisma.order_items.findMany.mockResolvedValueOnce([{ quantity: 2, order_id: 'order1' }]);
      prisma.tickets.count.mockResolvedValueOnce(1); // 1 generated, 2 purchased -> can generate 1 more
      prisma.tickets.create.mockResolvedValueOnce({
        id: 'new_ticket_id', qr_code: 'NEW_QR', status: 'UNUSED', createdAt: new Date()
      });

      await ticketController.generateTicket(req, res);
      expect(res.status).toHaveBeenCalledWith(201);
      expect(res.json).toHaveBeenCalledWith({
        message: 'Tạo vé thành công.',
        ticket: expect.objectContaining({ id: 'new_ticket_id', qrCode: 'NEW_QR' })
      });
    });

    it('should return 500 on database error', async () => {
      req.body = { concertId: 'c1', ticketTypeId: 'tt1' };
      prisma.order_items.findMany.mockRejectedValueOnce(new Error('DB Error'));
      await ticketController.generateTicket(req, res);
      expect(res.status).toHaveBeenCalledWith(500);
    });
  });
});
