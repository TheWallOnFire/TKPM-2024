/* eslint-env jest */
const checkinController = require('../src/modules/checkin/checkin.controller');
const { Ticket, CheckInSync } = require('../src/models');

jest.mock('../src/models', () => {
  const mockTransaction = { commit: jest.fn(), rollback: jest.fn() };
  return {
    sequelize: { transaction: jest.fn(() => mockTransaction), col: jest.fn(), fn: jest.fn(), literal: jest.fn() },
    Ticket: {
      findOne: jest.fn(),
      count: jest.fn(),
      findAll: jest.fn()
    },
    GuestList: {
      findByPk: jest.fn(),
      count: jest.fn()
    },
    CheckInSync: {
      create: jest.fn()
    },
    TicketType: {},
    Order: {},
    Concert: {
      findByPk: jest.fn()
    }
  };
});

describe('Checkin Controller', () => {
  let req, res;

  beforeEach(() => {
    jest.clearAllMocks();
    req = { body: {}, params: {}, user: { id: 'checker-1' }, app: { get: jest.fn() } };
    res = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn()
    };
  });

  describe('verifyCheckin', () => {
    it('should return 400 if qrCode and guestId missing', async () => {
      await checkinController.verifyCheckin(req, res);
      expect(res.status).toHaveBeenCalledWith(400);
    });

    it('should return 404 if ticket qrCode invalid', async () => {
      req.body = { qrCode: 'INVALID' };
      Ticket.findOne.mockResolvedValueOnce(null);

      await checkinController.verifyCheckin(req, res);
      expect(res.status).toHaveBeenCalledWith(404);
    });

    it('should return 409 if ticket already used', async () => {
      req.body = { qrCode: 'VALID' };
      Ticket.findOne.mockResolvedValueOnce({ status: 'USED', Order: { status: 'PAID' } });

      await checkinController.verifyCheckin(req, res);
      expect(res.status).toHaveBeenCalledWith(409);
    });

    it('should successfully checkin ticket and create sync record', async () => {
      req.body = { qrCode: 'VALID' };
      const mockTicket = { id: 'f0000000-0000-0000-0000-000000000001', status: 'VALID', Order: { status: 'PAID', concertId: 'c0000000-0000-0000-0000-000000000001' }, save: jest.fn() };
      Ticket.findOne.mockResolvedValueOnce(mockTicket);

      await checkinController.verifyCheckin(req, res);
      expect(mockTicket.status).toBe('USED');
      expect(mockTicket.save).toHaveBeenCalled();
      expect(CheckInSync.create).toHaveBeenCalled();
      expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ success: true }));
    });
  });

  describe('syncOfflineCheckins', () => {
    it('should process a batch of offline checkins correctly', async () => {
      req.body = {
        records: [
          { qrCode: 'VALID_TICKET', checkedAt: new Date(), deviceId: 'b1000000-0000-0000-0000-000000000001' },
          { guestId: 'b0000000-0000-0000-0000-000000000001', checkedAt: new Date(), deviceId: 'b1000000-0000-0000-0000-000000000001' },
          { qrCode: 'INVALID_TICKET', checkedAt: new Date(), deviceId: 'b1000000-0000-0000-0000-000000000001' }
        ]
      };

      const mockTicket = { id: 'f0000000-0000-0000-0000-000000000001', status: 'VALID', save: jest.fn() };
      const { Ticket, GuestList } = require('../src/models');
      
      // Mocks for ticket
      Ticket.findOne.mockImplementation(async ({ where }) => {
        if (where.qrCode === 'VALID_TICKET') return mockTicket;
        return null;
      });

      // Mocks for guest
      const mockGuest = { id: 'b0000000-0000-0000-0000-000000000001', status: 'PENDING', save: jest.fn() };
      GuestList.findByPk.mockImplementation(async (id) => {
        if (id === 'b0000000-0000-0000-0000-000000000001') return mockGuest;
        return null;
      });

      await checkinController.syncOfflineCheckins(req, res);

      expect(mockTicket.status).toBe('USED');
      expect(mockGuest.status).toBe('CHECKED_IN');
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          summary: expect.objectContaining({ total: 3, success: 2, errors: 1 })
        })
      );
    });
  });

  describe('getCheckinStats', () => {
    it('should return checkin stats for a concert', async () => {
      req.params = { concertId: 'c0000000-0000-0000-0000-000000000001' };
      const { Concert, Ticket, GuestList } = require('../src/models');
      
      Concert.findByPk.mockResolvedValueOnce({ id: 'c0000000-0000-0000-0000-000000000001', title: 'Test Concert' });
      
      // Mock ticket counts
      Ticket.count
        .mockResolvedValueOnce(100) // totalTickets
        .mockResolvedValueOnce(50); // checkedInTickets
        
      Ticket.findAll.mockResolvedValueOnce([
        { zoneId: 'VIP', total: 20, checkedIn: 10 },
        { zoneId: 'GA', total: 80, checkedIn: 40 }
      ]);
      
      GuestList.count
        .mockResolvedValueOnce(10) // totalGuests
        .mockResolvedValueOnce(5); // checkedInGuests

      await checkinController.getCheckinStats(req, res);
      
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          tickets: expect.objectContaining({ total: 100, checkedIn: 50, percentage: 50 }),
          guests: expect.objectContaining({ total: 10, checkedIn: 5 })
        })
      );
    });
  });
});
