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
    create: jest.fn(),
    findAll: jest.fn()
  },
  User: {},
  GuestList: {}
}));

jest.mock('../src/config/redis', () => ({
  getCache: jest.fn(),
  setCache: jest.fn(),
  deleteCache: jest.fn(),
  deleteCachePattern: jest.fn(),
  redis: {
    set: jest.fn(),
    exists: jest.fn()
  }
}));

jest.mock('../src/config/queue', () => ({
  aiQueue: { add: jest.fn() },
  csvQueue: { add: jest.fn() }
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
      Concert.findAndCountAll.mockResolvedValueOnce({ count: 1, rows: [{ id: 'c0000000-0000-0000-0000-000000000001' }] });

      await concertController.listConcerts(req, res);

      expect(Concert.findAndCountAll).toHaveBeenCalled();
      expect(setCache).toHaveBeenCalled();
      expect(res.json).toHaveBeenCalledWith(expect.objectContaining({
        concerts: [{ id: 'c0000000-0000-0000-0000-000000000001' }]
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
      
      Concert.create.mockResolvedValueOnce({ id: 'new-c0000000-0000-0000-0000-000000000001' });
      Concert.findByPk.mockResolvedValueOnce({ id: 'new-c0000000-0000-0000-0000-000000000001', ticketTypes: [] });

      await concertController.createConcert(req, res);

      expect(Concert.create).toHaveBeenCalled();
      expect(TicketType.create).toHaveBeenCalled();
      expect(res.status).toHaveBeenCalledWith(201);
    });

    it('should preload stock to Redis if concert is PUBLISHED (Cold Start)', async () => {
      req.body = {
        title: 'New Concert',
        venue: 'Stadium',
        eventDate: '2026-10-10',
        saleStartDate: '2026-09-01',
        status: 'PUBLISHED',
        ticketTypes: [{ name: 'VIP', price: 100, totalQuantity: 50 }]
      };
      
      const mockConcert = { id: 'c0000000-0000-0000-0000-000000000003', status: 'PUBLISHED' };
      Concert.create.mockResolvedValueOnce(mockConcert);
      Concert.findByPk.mockResolvedValueOnce(mockConcert);
      TicketType.findAll.mockResolvedValueOnce([
        { id: 'c1000000-0000-0000-0000-000000000001', remainingQuantity: 50 }
      ]);
      
      const { redis } = require('../src/config/redis');

      await concertController.createConcert(req, res);

      expect(TicketType.findAll).toHaveBeenCalledWith({ where: { concertId: 'c0000000-0000-0000-0000-000000000003' } });
      expect(redis.set).toHaveBeenCalledWith('concert:c0000000-0000-0000-0000-000000000003:ticket:c1000000-0000-0000-0000-000000000001:stock', 50);
      expect(res.status).toHaveBeenCalledWith(201);
    });
  });

  describe('updateConcert', () => {
    it('should return 404 if concert not found', async () => {
      req.params = { id: 'missing' };
      Concert.findByPk.mockResolvedValueOnce(null);
      await concertController.updateConcert(req, res);
      expect(res.status).toHaveBeenCalledWith(404);
    });

    it('should update fields and trigger Redis Cold Start if status becomes PUBLISHED', async () => {
      req.params = { id: 'c0000000-0000-0000-0000-000000000001' };
      req.body = { status: 'PUBLISHED' };

      const mockConcert = {
        id: 'c0000000-0000-0000-0000-000000000001',
        status: 'DRAFT',
        save: jest.fn()
      };
      Concert.findByPk.mockResolvedValueOnce(mockConcert).mockResolvedValueOnce(mockConcert);
      
      TicketType.findAll.mockResolvedValueOnce([
        { id: 'c1000000-0000-0000-0000-000000000001', remainingQuantity: 100 }
      ]);
      const { redis, deleteCachePattern } = require('../src/config/redis');
      redis.exists.mockResolvedValueOnce(0); // false

      await concertController.updateConcert(req, res);

      expect(mockConcert.status).toBe('PUBLISHED');
      expect(mockConcert.save).toHaveBeenCalled();
      expect(redis.exists).toHaveBeenCalledWith('concert:c0000000-0000-0000-0000-000000000001:ticket:c1000000-0000-0000-0000-000000000001:stock');
      expect(redis.set).toHaveBeenCalledWith('concert:c0000000-0000-0000-0000-000000000001:ticket:c1000000-0000-0000-0000-000000000001:stock', 100);
      expect(deleteCachePattern).toHaveBeenCalledWith('concerts:list:*');
      expect(res.json).toHaveBeenCalled();
    });
  });

  describe('uploadPdf', () => {
    it('should return 400 if no file', async () => {
      req.params = { id: 'c0000000-0000-0000-0000-000000000001' };
      req.file = null;
      await concertController.uploadPdf(req, res);
      expect(res.status).toHaveBeenCalledWith(400);
    });

    it('should enqueue AI job on success', async () => {
      req.params = { id: 'c0000000-0000-0000-0000-000000000001' };
      req.file = { path: '/tmp/artist.pdf' };
      Concert.findByPk.mockResolvedValueOnce({ id: 'c0000000-0000-0000-0000-000000000001' });

      const { aiQueue } = require('../src/config/queue');
      aiQueue.add.mockResolvedValueOnce({ id: 'job-123' });

      await concertController.uploadPdf(req, res);

      expect(aiQueue.add).toHaveBeenCalledWith('process-pdf-bio', { filePath: '/tmp/artist.pdf', concertId: 'c0000000-0000-0000-0000-000000000001' });
      expect(res.status).toHaveBeenCalledWith(202);
      expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ jobId: 'job-123' }));
    });
  });

  describe('importGuests', () => {
    it('should enqueue CSV job on success', async () => {
      req.params = { id: 'c0000000-0000-0000-0000-000000000001' };
      req.file = { path: '/tmp/guests.csv' };
      Concert.findByPk.mockResolvedValueOnce({ id: 'c0000000-0000-0000-0000-000000000001' });

      const { csvQueue } = require('../src/config/queue');
      csvQueue.add.mockResolvedValueOnce({ id: 'job-456' });

      await concertController.importGuests(req, res);

      expect(csvQueue.add).toHaveBeenCalledWith('process-csv-guests', expect.objectContaining({
        filePath: '/tmp/guests.csv',
        concertId: 'c0000000-0000-0000-0000-000000000001',
        batchId: expect.any(String)
      }));
      expect(res.status).toHaveBeenCalledWith(202);
    });
  });

  describe('deleteConcert', () => {
    it('should soft delete concert and invalidate cache', async () => {
      req.params = { id: 'c0000000-0000-0000-0000-000000000001' };
      const mockConcert = { id: 'c0000000-0000-0000-0000-000000000001', status: 'PUBLISHED', save: jest.fn() };
      Concert.findByPk.mockResolvedValueOnce(mockConcert);
      const { deleteCache, deleteCachePattern } = require('../src/config/redis');

      await concertController.deleteConcert(req, res);

      expect(mockConcert.status).toBe('CANCELLED');
      expect(mockConcert.save).toHaveBeenCalled();
      expect(deleteCache).toHaveBeenCalledWith('concerts:detail:c0000000-0000-0000-0000-000000000001');
      expect(deleteCachePattern).toHaveBeenCalledWith('concerts:list:*');
      expect(res.json).toHaveBeenCalledWith(expect.objectContaining({
        message: expect.stringContaining('thành công')
      }));
    });
  });

  describe('getGuests', () => {
    it('should return guest list with pagination', async () => {
      req.params = { id: 'c0000000-0000-0000-0000-000000000001' };
      Concert.findByPk.mockResolvedValueOnce({ id: 'c0000000-0000-0000-0000-000000000001' });
      const { GuestList } = require('../src/models');
      GuestList.findAndCountAll = jest.fn().mockResolvedValueOnce({
        count: 5,
        rows: [{ id: 'b0000000-0000-0000-0000-000000000001' }]
      });

      await concertController.getGuests(req, res);

      expect(GuestList.findAndCountAll).toHaveBeenCalledWith(expect.objectContaining({
        where: { concertId: 'c0000000-0000-0000-0000-000000000001' }
      }));
      expect(res.json).toHaveBeenCalledWith(expect.objectContaining({
        guests: [{ id: 'b0000000-0000-0000-0000-000000000001' }],
        pagination: expect.any(Object)
      }));
    });
  });
});
