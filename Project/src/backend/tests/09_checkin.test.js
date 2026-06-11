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
      findAll: jest.fn(),
      update: jest.fn().mockResolvedValue([1])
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
    },
    User: {},
    UserProfile: {},
    Venue: {},
    CheckerAssignment: {
      count: jest.fn().mockResolvedValue(1),
      findAll: jest.fn().mockResolvedValue([{ concertId: 'c0000000-0000-0000-0000-000000000001' }])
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
      Ticket.findOne.mockResolvedValueOnce({ status: 'USED', Order: { status: 'PAID', concertId: 'c0000000-0000-0000-0000-000000000001' } });

      await checkinController.verifyCheckin(req, res);
      expect(res.status).toHaveBeenCalledWith(409);
    });

    it('should return 400 if order is not PAID', async () => {
      req.body = { qrCode: 'VALID' };
      Ticket.findOne.mockResolvedValueOnce({ status: 'VALID', Order: { status: 'PENDING', concertId: 'c0000000-0000-0000-0000-000000000001' } });

      await checkinController.verifyCheckin(req, res);
      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ error: expect.stringContaining('is not paid') }));
    });

    it('should return 400 if ticket is CANCELLED', async () => {
      req.body = { qrCode: 'VALID' };
      Ticket.findOne.mockResolvedValueOnce({ status: 'CANCELLED', Order: { status: 'PAID', concertId: 'c0000000-0000-0000-0000-000000000001' } });

      await checkinController.verifyCheckin(req, res);
      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ error: expect.stringContaining('cancelled') }));
    });

    it('should successfully checkin ticket, create sync record and emit event', async () => {
      req.body = { qrCode: 'VALID' };
      const mockTicket = { id: 'f0000000-0000-0000-0000-000000000001', status: 'VALID', Order: { status: 'PAID', concertId: 'c0000000-0000-0000-0000-000000000001' }, TicketType: { zoneId: 'z1' }, save: jest.fn() };
      Ticket.findOne.mockResolvedValueOnce(mockTicket);

      const emitMock = jest.fn();
      const toMock = jest.fn().mockReturnValue({ emit: emitMock });
      req.app = { get: jest.fn().mockReturnValue({ to: toMock }) };

      await checkinController.verifyCheckin(req, res);
      expect(mockTicket.status).toBe('USED');
      expect(CheckInSync.create).toHaveBeenCalled();
      expect(toMock).toHaveBeenCalledWith('concert:c0000000-0000-0000-0000-000000000001');
      expect(emitMock).toHaveBeenCalledWith('checkinUpdate', expect.any(Object));
      expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ success: true }));
    });

    it('should return 404 if guest not found', async () => {
      req.body = { guestId: 'g0000000-0000-0000-0000-000000000001' };
      const { GuestList } = require('../src/models');
      GuestList.findByPk.mockResolvedValueOnce(null);

      await checkinController.verifyCheckin(req, res);
      expect(res.status).toHaveBeenCalledWith(404);
    });

    it('should return 409 if guest already checked in', async () => {
      req.body = { guestId: 'g0000000-0000-0000-0000-000000000001' };
      const { GuestList } = require('../src/models');
      GuestList.findByPk.mockResolvedValueOnce({ status: 'CHECKED_IN' });

      await checkinController.verifyCheckin(req, res);
      expect(res.status).toHaveBeenCalledWith(409);
    });

    it('should successfully checkin guest', async () => {
      req.body = { guestId: 'g0000000-0000-0000-0000-000000000001' };
      const mockGuest = { id: 'g0000000-0000-0000-0000-000000000001', guestName: 'VIP Guest', status: 'PENDING', save: jest.fn() };
      const { GuestList } = require('../src/models');
      GuestList.findByPk.mockResolvedValueOnce(mockGuest);

      await checkinController.verifyCheckin(req, res);
      expect(mockGuest.status).toBe('CHECKED_IN');
      expect(mockGuest.save).toHaveBeenCalled();
      expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ success: true }));
    });

    it('should return 500 on database error', async () => {
      req.body = { qrCode: 'VALID' };
      Ticket.findOne.mockRejectedValueOnce(new Error('DB Error'));

      await checkinController.verifyCheckin(req, res);
      expect(res.status).toHaveBeenCalledWith(500);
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
        if (where.qrCode === 'VALID_TICKET') return { ...mockTicket, Order: { status: 'PAID', concertId: 'c0000000-0000-0000-0000-000000000001' } };
        return null;
      });

      // Mocks for guest
      const mockGuest = { id: 'b0000000-0000-0000-0000-000000000001', status: 'PENDING', concertId: 'c0000000-0000-0000-0000-000000000001', save: jest.fn() };
      GuestList.findByPk.mockImplementation(async (id) => {
        if (id === 'b0000000-0000-0000-0000-000000000001') return mockGuest;
        return null;
      });

      await checkinController.syncOfflineCheckins(req, res);

      expect(mockGuest.status).toBe('CHECKED_IN');
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          summary: expect.objectContaining({ total: 3, success: 2, errors: 1 })
        })
      );
    });

    it('should report ALREADY_CHECKED_IN if ticket is USED', async () => {
      req.body = { records: [{ qrCode: 'USED_TICKET', checkedAt: '2026-10-10T10:00:00Z', checkerId: 'staff-1', deviceId: 'device-1' }] };
      const { Ticket } = require('../src/models');
      Ticket.findOne.mockResolvedValueOnce({ status: 'USED', Order: { status: 'PAID', concertId: 'c0000000-0000-0000-0000-000000000001' } });

      await checkinController.syncOfflineCheckins(req, res);
      expect(res.json).toHaveBeenCalledWith(expect.objectContaining({
        summary: expect.objectContaining({ success: 0, errors: 0, alreadyCheckedIn: 1 })
      }));
    });

    it('should handle guest missing, guest already checked in, and missing fields in records', async () => {
      req.body = {
        records: [
          { guestId: 'missing-guest', checkedAt: '2026-10-10T10:00:00Z' },
          { guestId: 'checked-in-guest', checkedAt: '2026-10-10T10:00:00Z' },
          { checkedAt: '2026-10-10T10:00:00Z' } // no guestId, no qrCode
        ]
      };
      const { GuestList } = require('../src/models');
      GuestList.findByPk.mockImplementation(async (id) => {
        if (id === 'missing-guest') return null;
        if (id === 'checked-in-guest') return { status: 'CHECKED_IN', concertId: 'c0000000-0000-0000-0000-000000000001' };
      });

      await checkinController.syncOfflineCheckins(req, res);

      expect(res.json).toHaveBeenCalledWith(expect.objectContaining({
        summary: expect.objectContaining({ errors: 2, alreadyCheckedIn: 1 })
      }));
    });

    it('should return 400 if records is missing or empty', async () => {
      req.body = {};
      await checkinController.syncOfflineCheckins(req, res);
      expect(res.status).toHaveBeenCalledWith(400);

      req.body = { records: [] };
      await checkinController.syncOfflineCheckins(req, res);
      expect(res.status).toHaveBeenCalledWith(400);
    });

    it('should return 500 on database error during transaction', async () => {
      req.body = {
        records: [{ qrCode: 'VALID_TICKET' }]
      };
      const { Ticket } = require('../src/models');
      Ticket.findOne.mockRejectedValueOnce(new Error('DB Error'));

      await checkinController.syncOfflineCheckins(req, res);
      expect(res.json).toHaveBeenCalledWith(expect.objectContaining({
        summary: expect.objectContaining({ errors: 1 })
      }));
    });
  });

  describe('getCheckinStats', () => {
    it('should return empty stats if no tickets or guests', async () => {
      req.params = { concertId: 'c0000000-0000-0000-0000-000000000001' };
      const { Concert, Ticket, GuestList } = require('../src/models');
      Concert.findByPk.mockResolvedValueOnce({ id: 'c0000000-0000-0000-0000-000000000001' });

      Ticket.count
        .mockResolvedValueOnce(0) // total
        .mockResolvedValueOnce(0) // checkedIn
        .mockResolvedValueOnce(0) // totalGuests
        .mockResolvedValueOnce(0); // checkedInGuests

      Ticket.findAll.mockResolvedValueOnce([]);

      GuestList.count
        .mockResolvedValueOnce(0) // total
        .mockResolvedValueOnce(0); // checkedIn

      await checkinController.getCheckinStats(req, res);

      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          tickets: expect.objectContaining({ total: 0, checkedIn: 0, percentage: 0 }),
          guests: expect.objectContaining({ total: 0, checkedIn: 0 })
        })
      );
    });

    it('should return checkin stats for a concert', async () => {
      req.params = { concertId: 'c0000000-0000-0000-0000-000000000001' };
      const { Concert, Ticket, GuestList } = require('../src/models');

      Concert.findByPk.mockResolvedValueOnce({ id: 'c0000000-0000-0000-0000-000000000001', title: 'Test Concert' });

      // Mock ticket counts
      Ticket.count
        .mockResolvedValueOnce(100) // totalTickets
        .mockResolvedValueOnce(50)  // checkedInTickets
        .mockResolvedValueOnce(0)   // totalGuests
        .mockResolvedValueOnce(0);  // checkedInGuests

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

    it('should return 400 if ID is invalid', async () => {
      req.params = { concertId: 'invalid-id' };
      await checkinController.getCheckinStats(req, res);
      expect(res.status).toHaveBeenCalledWith(400);
    });

    it('should return 404 if concert not found', async () => {
      req.params = { concertId: 'c0000000-0000-0000-0000-000000000000' };
      const { Concert } = require('../src/models');
      Concert.findByPk.mockResolvedValueOnce(null);

      await checkinController.getCheckinStats(req, res);
      expect(res.status).toHaveBeenCalledWith(404);
    });

    it('should return 500 on database error', async () => {
      req.params = { concertId: 'c0000000-0000-0000-0000-000000000001' };
      const { Concert } = require('../src/models');
      Concert.findByPk.mockRejectedValueOnce(new Error('DB Error'));

      await checkinController.getCheckinStats(req, res);
      expect(res.status).toHaveBeenCalledWith(500);
    });
  });
});
