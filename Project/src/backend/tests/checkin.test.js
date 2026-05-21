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
      const mockTicket = { id: 't-1', status: 'VALID', Order: { status: 'PAID', concertId: 'c-1' }, save: jest.fn() };
      Ticket.findOne.mockResolvedValueOnce(mockTicket);

      await checkinController.verifyCheckin(req, res);
      expect(mockTicket.status).toBe('USED');
      expect(mockTicket.save).toHaveBeenCalled();
      expect(CheckInSync.create).toHaveBeenCalled();
      expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ success: true }));
    });
  });
});
