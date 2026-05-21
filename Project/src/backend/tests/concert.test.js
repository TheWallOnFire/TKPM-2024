/* eslint-env jest */
const concertController = require('../src/modules/concert/concert.controller');
const { Concert, TicketType } = require('../src/models');
const { getCache, setCache } = require('../src/config/redis');

jest.mock('../src/models', () => ({
  Concert: {
    findAndCountAll: jest.fn(),
    findByPk: jest.fn(),
    create: jest.fn()
  },
  TicketType: {
    create: jest.fn()
  },
  User: {},
  GuestList: {}
}));

jest.mock('../src/config/redis', () => ({
  getCache: jest.fn(),
  setCache: jest.fn(),
  deleteCache: jest.fn(),
  deleteCachePattern: jest.fn(),
  redis: {}
}));

describe('Concert Controller', () => {
  let req, res;

  beforeEach(() => {
    jest.clearAllMocks();
    req = { query: {}, params: {}, body: {}, user: { id: 'admin-1' } };
    res = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn()
    };
  });

  describe('listConcerts', () => {
    it('should return cached data if available', async () => {
      getCache.mockResolvedValueOnce({ concerts: [], _cached: true });

      await concertController.listConcerts(req, res);
      
      expect(getCache).toHaveBeenCalled();
      expect(Concert.findAndCountAll).not.toHaveBeenCalled();
      expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ _cached: true }));
    });

    it('should fetch from DB and cache if no cache', async () => {
      getCache.mockResolvedValueOnce(null);
      Concert.findAndCountAll.mockResolvedValueOnce({ count: 1, rows: [{ id: 'c-1' }] });

      await concertController.listConcerts(req, res);

      expect(Concert.findAndCountAll).toHaveBeenCalled();
      expect(setCache).toHaveBeenCalled();
      expect(res.json).toHaveBeenCalledWith(expect.objectContaining({
        concerts: [{ id: 'c-1' }]
      }));
    });
  });

  describe('createConcert', () => {
    it('should fail if missing required fields', async () => {
      req.body = { title: 'Test' }; // missing venue, eventDate, etc.
      await concertController.createConcert(req, res);
      expect(res.status).toHaveBeenCalledWith(400);
    });

    it('should create concert and ticket types', async () => {
      req.body = {
        title: 'New Concert',
        venue: 'Stadium',
        eventDate: '2026-10-10',
        saleStartDate: '2026-09-01',
        ticketTypes: [{ name: 'VIP', price: 100, totalQuantity: 50 }]
      };
      
      Concert.create.mockResolvedValueOnce({ id: 'new-c-1' });
      Concert.findByPk.mockResolvedValueOnce({ id: 'new-c-1', ticketTypes: [] });

      await concertController.createConcert(req, res);

      expect(Concert.create).toHaveBeenCalled();
      expect(TicketType.create).toHaveBeenCalled();
      expect(res.status).toHaveBeenCalledWith(201);
    });
  });
});
