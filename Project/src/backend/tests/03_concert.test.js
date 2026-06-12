/* eslint-env jest */
const concertController = require('../src/modules/concert/concert.controller');
const { Concert, TicketType } = require('../src/models');
const { getCache, setCache } = require('../src/config/redis');

jest.mock('../src/services/concert.service', () => ({
  cancelConcert: jest.fn()
}));

jest.mock('../src/models', () => {
  const mockTransaction = { commit: jest.fn(), rollback: jest.fn() };
  return {
    Concert: {
      findAndCountAll: jest.fn(),
      findByPk: jest.fn(),
      create: jest.fn()
    },
    TicketType: {
      create: jest.fn(),
      findAll: jest.fn(),
      findOne: jest.fn(),
      update: jest.fn(),
      destroy: jest.fn()
    },
    User: {},
    UserProfile: {},
    GuestList: {},
    Venue: {
      findOne: jest.fn().mockResolvedValue({ id: 'v1', name: 'Venue 1' }),
      create: jest.fn().mockResolvedValue({ id: 'v1', name: 'Venue 1' })
    },
    Genre: {},
    Order: {},
    OrderItem: { sum: jest.fn(), count: jest.fn() },
    Artist: {},
    Ticket: {
      findAndCountAll: jest.fn()
    },
    sequelize: {
      transaction: jest.fn(() => ({ commit: jest.fn(), rollback: jest.fn() }))
    }
  };
});

jest.mock('../src/config/prisma', () => ({
  concerts: {
    count: jest.fn(),
    findMany: jest.fn()
  }
}));

jest.mock('../src/config/redis', () => ({
  getCache: jest.fn(),
  setCache: jest.fn(),
  deleteCache: jest.fn(),
  deleteCachePattern: jest.fn(),
  redis: {
    get: jest.fn(),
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
    
    // Prevent mock queue leakage
    Concert.findByPk.mockReset();
    Concert.create.mockReset();
    TicketType.findAll.mockReset();
    TicketType.create.mockReset();
    TicketType.findOne.mockReset();
    TicketType.update.mockReset();
    TicketType.destroy.mockReset();
    
    const { Venue } = require('../src/models');
    Venue.findOne.mockReset();
    Venue.create.mockReset();
    Venue.findOne.mockResolvedValue({ id: 'v0000000-0000-0000-0000-000000000001', name: 'Stadium', address: '123 Test St', save: jest.fn() });

    const prisma = require('../src/config/prisma');
    prisma.concerts.count.mockReset();
    prisma.concerts.findMany.mockReset();
    
    getCache.mockReset();
    
    const { csvQueue, aiQueue } = require('../src/config/queue');
    if (csvQueue && csvQueue.add) csvQueue.add.mockReset();
    if (aiQueue && aiQueue.add) aiQueue.add.mockReset();
    
    const concertService = require('../src/services/concert.service');
    concertService.cancelConcert.mockReset();

    req = { query: {}, params: {}, body: {}, user: { id: 'admin-1', role: 'ADMIN' } };
    res = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn()
    };
    
    require('../src/models').Venue.findOne.mockResolvedValue({ id: 'v1', name: 'Venue 1' });
    require('../src/models').Venue.create.mockResolvedValue({ id: 'v1', name: 'Venue 1' });
    require('../src/models').sequelize.transaction.mockResolvedValue({ commit: jest.fn(), rollback: jest.fn() });
    Concert.create.mockResolvedValue({ id: 'new-c0', toJSON: function() { return this; } });
    Concert.findByPk.mockResolvedValue({ id: 'c0', toJSON: function() { return this; } });
  });

  describe('listConcerts', () => {
    it('should return cached data if available', async () => {
      getCache.mockResolvedValueOnce({ concerts: [], _cached: true });

      await concertController.listConcerts(req, res);

      expect(getCache).toHaveBeenCalled();
      const prisma = require('../src/config/prisma');
      expect(prisma.concerts.count).not.toHaveBeenCalled();
      expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ _cached: true }));
    });

    it('should fetch from DB and cache if no cache', async () => {
      getCache.mockResolvedValueOnce(null);
      const prisma = require('../src/config/prisma');
      prisma.concerts.count.mockResolvedValueOnce(1);
      prisma.concerts.findMany.mockResolvedValueOnce([{ id: 'c0000000-0000-0000-0000-000000000001', title: 'Test' }]);

      await concertController.listConcerts(req, res);

      expect(prisma.concerts.count).toHaveBeenCalled();
      expect(prisma.concerts.findMany).toHaveBeenCalled();
      expect(setCache).toHaveBeenCalled();
      expect(res.json).toHaveBeenCalledWith(expect.objectContaining({
        concerts: expect.any(Array)
      }));
    });

    it('should return 500 on database error', async () => {
      getCache.mockResolvedValueOnce(null);
      const prisma = require('../src/config/prisma');
      prisma.concerts.count.mockRejectedValueOnce(new Error('DB Error'));
      await concertController.listConcerts(req, res);
      expect(res.status).toHaveBeenCalledWith(500);
    });

    it('should apply search filter if search query is provided', async () => {
      req.query = { search: 'Rock' };
      getCache.mockResolvedValueOnce(null);
      const prisma = require('../src/config/prisma');
      prisma.concerts.count.mockResolvedValueOnce(1);
      prisma.concerts.findMany.mockResolvedValueOnce([{ id: 'c0000000-0000-0000-0000-000000000001' }]);

      await concertController.listConcerts(req, res);
      expect(prisma.concerts.findMany).toHaveBeenCalledWith(expect.objectContaining({
        where: expect.objectContaining({
          status: 'PUBLISHED'
        })
      }));
    });
  });

  describe('createConcert', () => {
    it('should fail if missing required fields', async () => {
      req.body = { title: 'Test', status: 'PUBLISHED' }; // missing venue, eventDate, etc.
      await concertController.createConcert(req, res);
      expect(res.status).toHaveBeenCalledWith(400);
    });

    it('should create concert and ticket types', async () => {
      req.body = {
        title: 'New Concert',
        venue: 'Stadium',
        address: '123 Test St',
        eventDate: '2026-10-10',
        saleStartDate: '2026-09-01',
        ticketTypes: [{ name: 'VIP', price: 100, totalQuantity: 50, zoneId: 'VIP' }]
      };

      Concert.create.mockResolvedValueOnce({ id: '', toJSON: function () { return this; } });
      Concert.findByPk.mockResolvedValueOnce({ id: '', ticketTypes: [], toJSON: function () { return this; } });

      await concertController.createConcert(req, res);

      expect(Concert.create).toHaveBeenCalled();
      expect(TicketType.create).toHaveBeenCalled();
      expect(res.status).toHaveBeenCalledWith(201);
    });

    it('should preload stock to Redis if concert is PUBLISHED (Cold Start)', async () => {
      req.body = {
        title: 'New Concert',
        description: 'Great Concert',
        artistIds: ['a0000000-0000-0000-0000-000000000001'],
        venue: 'Stadium',
        address: '123 Test St',
        eventDate: '2026-10-10',
        saleStartDate: '2026-09-01',
        status: 'PUBLISHED',
        ticketTypes: [{ name: 'VIP', price: 100, totalQuantity: 50, zoneId: 'VIP' }]
      };

      const mockConcert = { id: 'c0000000-0000-0000-0000-000000000003', status: 'PUBLISHED', setArtists: jest.fn() };
      Concert.create.mockResolvedValueOnce(mockConcert);
      Concert.findByPk.mockResolvedValueOnce(mockConcert);
      TicketType.findAll.mockResolvedValueOnce([
        { id: 'c1000000-0000-0000-0000-000000000001', totalQuantity: 50 }
      ]);

      const { redis } = require('../src/config/redis');

      await concertController.createConcert(req, res);

      expect(TicketType.findAll).toHaveBeenCalledWith({ where: { concertId: 'c0000000-0000-0000-0000-000000000003' } });
      expect(redis.set).toHaveBeenCalledWith('concert:c0000000-0000-0000-0000-000000000003:ticket:c1000000-0000-0000-0000-000000000001:stock', 50);
      expect(res.status).toHaveBeenCalledWith(201);
    });

    it('should return 500 and rollback transaction on database error', async () => {
      req.body = {
        title: 'New Concert',
        venue: 'Stadium',
        eventDate: '2026-10-10',
        saleStartDate: '2026-09-01',
        status: 'DRAFT',
        ticketTypes: [{ name: 'VIP', price: 100, totalQuantity: 50 }]
      };

      Concert.create.mockRejectedValueOnce(new Error('DB Create Error'));
      await concertController.createConcert(req, res);

      expect(res.status).toHaveBeenCalledWith(500);
    });
  });

  describe('updateConcert', () => {
    it('should return 400 if ID is invalid', async () => {
      req.params = { id: 'invalid-id' };
      await concertController.updateConcert(req, res);
      expect(res.status).toHaveBeenCalledWith(400);
    });

    it('should return 404 if concert not found', async () => {
      req.params = { id: 'c0000000-0000-0000-0000-000000000000' };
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
        save: jest.fn(), toJSON: function () { return this; }
      };
      Concert.findByPk.mockResolvedValueOnce(mockConcert).mockResolvedValueOnce(mockConcert);

      TicketType.findAll.mockResolvedValueOnce([
        { id: 'tt-1', totalQuantity: 100 }
      ]);
      const { redis, deleteCachePattern } = require('../src/config/redis');
      const { OrderItem } = require('../src/models');
      OrderItem.sum.mockResolvedValueOnce(0);

      await concertController.updateConcert(req, res);

      expect(mockConcert.status).toBe('PUBLISHED');
      expect(mockConcert.save).toHaveBeenCalled();
      expect(redis.set).toHaveBeenCalledWith('concert:c0000000-0000-0000-0000-000000000001:ticket:tt-1:stock', 100);
      expect(deleteCachePattern).toHaveBeenCalledWith('concerts:list:*');
      expect(res.json).toHaveBeenCalled();
    });

    it('should update existing and create new ticket types', async () => {
      req.params = { id: 'c0000000-0000-0000-0000-000000000001' };
      req.body = {
        ticketTypes: [
          { id: 't0000000-0000-0000-0000-000000000001', name: 'VIP', price: 200 }, // existing
          { name: 'GA', price: 100 } // new
        ]
      };

      const mockConcert = {
        id: 'c0000000-0000-0000-0000-000000000001',
        status: 'DRAFT',
        save: jest.fn(), toJSON: function () { return this; }
      };
      Concert.findByPk.mockResolvedValueOnce(mockConcert).mockResolvedValueOnce(mockConcert);
      TicketType.findAll.mockResolvedValueOnce([{ id: 't0000000-0000-0000-0000-000000000001' }]);
      TicketType.findOne.mockResolvedValueOnce({ id: 't0000000-0000-0000-0000-000000000001' });
      TicketType.update.mockResolvedValueOnce([1]);
      TicketType.create.mockResolvedValue({ id: 't0000000-0000-0000-0000-000000000002' });

      await concertController.updateConcert(req, res);

      expect(TicketType.update).toHaveBeenCalled();
      expect(TicketType.create).toHaveBeenCalled();
      expect(res.json).toHaveBeenCalled();
    });

    it('should return 500 on database error', async () => {
      req.params = { id: 'c0000000-0000-0000-0000-000000000001' };
      Concert.findByPk.mockRejectedValueOnce(new Error('DB Error'));
      await concertController.updateConcert(req, res);
      expect(res.status).toHaveBeenCalledWith(500);
    });
  });

  describe('getConcert', () => {
    it('should return 400 if ID is invalid', async () => {
      req.params = { id: 'invalid-id' };
      await concertController.getConcert(req, res);
      expect(res.status).toHaveBeenCalledWith(400);
    });

    it('should return cached data if available', async () => {
      req.params = { id: 'c0000000-0000-0000-0000-000000000001' };
      getCache.mockResolvedValueOnce({ concert: { id: 'c0000000-0000-0000-0000-000000000001' }, _cached: true });

      await concertController.getConcert(req, res);
      expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ _cached: true }));
      expect(Concert.findByPk).not.toHaveBeenCalled();
    });

    it('should return 404 if concert not found', async () => {
      req.params = { id: 'c0000000-0000-0000-0000-000000000001' };
      getCache.mockResolvedValueOnce(null);
      Concert.findByPk.mockResolvedValueOnce(null);

      await concertController.getConcert(req, res);
      expect(res.status).toHaveBeenCalledWith(404);
    });

    it('should return concert and cache it', async () => {
      req.params = { id: 'c0000000-0000-0000-0000-000000000001' };
      getCache.mockResolvedValueOnce(null);
      Concert.findByPk.mockResolvedValueOnce({
        id: 'c0000000-0000-0000-0000-000000000001',
        toJSON: () => ({ id: 'c0000000-0000-0000-0000-000000000001' })
      });

      await concertController.getConcert(req, res);
      expect(setCache).toHaveBeenCalled();
      expect(res.json).toHaveBeenCalledWith(expect.objectContaining({
        concert: expect.objectContaining({ id: 'c0000000-0000-0000-0000-000000000001' })
      }));
    });

    it('should return 500 on database error', async () => {
      req.params = { id: 'c0000000-0000-0000-0000-000000000001' };
      getCache.mockResolvedValueOnce(null);
      Concert.findByPk.mockRejectedValueOnce(new Error('DB Error'));

      await concertController.getConcert(req, res);
      expect(res.status).toHaveBeenCalledWith(500);
    });
  });


  describe('importGuests', () => {
    it('should enqueue CSV job on success', async () => {
      req.params = { id: 'c0000000-0000-0000-0000-000000000001' };
      req.body = { ticketTypeId: 't1' };
      req.file = { path: '/tmp/guests.csv' };
      Concert.findByPk.mockResolvedValueOnce({ id: 'c0000000-0000-0000-0000-000000000001', toJSON: function () { return this; } });

      const { csvQueue } = require('../src/config/queue');
      csvQueue.add.mockResolvedValueOnce({ id: '', toJSON: function () { return this; } });

      await concertController.importGuests(req, res);

      expect(csvQueue.add).toHaveBeenCalledWith('process-csv-guests', expect.objectContaining({
        filePath: '/tmp/guests.csv',
        concertId: 'c0000000-0000-0000-0000-000000000001',
        batchId: expect.any(String)
      }));
      expect(res.status).toHaveBeenCalledWith(202);
    });

    it('should return 400 if missing file', async () => {
      req.params = { id: 'c0000000-0000-0000-0000-000000000001' };
      req.file = null;
      await concertController.importGuests(req, res);
      expect(res.status).toHaveBeenCalledWith(400);
    });

    it('should return 404 if concert not found', async () => {
      req.params = { id: 'c0000000-0000-0000-0000-000000000001' };
      req.body = { ticketTypeId: 't1' };
      req.file = { path: '/tmp/guests.csv' };
      Concert.findByPk.mockResolvedValueOnce(null);

      await concertController.importGuests(req, res);
      expect(res.status).toHaveBeenCalledWith(404);
    });

    it('should return 500 on error', async () => {
      req.params = { id: 'c0000000-0000-0000-0000-000000000001' };
      req.body = { ticketTypeId: 't1' };
      req.file = { path: '/tmp/guests.csv' };
      Concert.findByPk.mockRejectedValueOnce(new Error('DB Error'));

      await concertController.importGuests(req, res);
      expect(res.status).toHaveBeenCalledWith(500);
    });
  });

  describe('deleteConcert', () => {
    it('should successfully call concertService.cancelConcert', async () => {
      req.params = { id: 'c0000000-0000-0000-0000-000000000001' };
      req.app = { get: jest.fn().mockReturnValue({}) }; // mock io

      const concertService = require('../src/services/concert.service');
      concertService.cancelConcert.mockResolvedValueOnce({
        totalRefundedOrders: 5,
        totalRefundedTickets: 10
      });

      await concertController.deleteConcert(req, res);

      expect(concertService.cancelConcert).toHaveBeenCalledWith('c0000000-0000-0000-0000-000000000001', expect.anything());
      expect(res.json).toHaveBeenCalledWith(expect.objectContaining({
        message: expect.stringContaining('thành công'),
        summary: expect.objectContaining({ totalRefundedOrders: 5 })
      }));
    });

    it('should return 400 if ID is invalid', async () => {
      req.params = { id: 'invalid-id' };
      await concertController.deleteConcert(req, res);
      expect(res.status).toHaveBeenCalledWith(400);
    });

    it('should return 404 if concert not found', async () => {
      req.params = { id: 'c0000000-0000-0000-0000-000000000000' };
      req.app = { get: jest.fn() };

      const concertService = require('../src/services/concert.service');
      concertService.cancelConcert.mockRejectedValueOnce(new Error('Concert không tồn tại.'));

      await concertController.deleteConcert(req, res);
      expect(res.status).toHaveBeenCalledWith(404);
    });

    it('should return 400 if concert already cancelled', async () => {
      req.params = { id: 'c0000000-0000-0000-0000-000000000000' };
      req.app = { get: jest.fn() };

      const concertService = require('../src/services/concert.service');
      concertService.cancelConcert.mockRejectedValueOnce(new Error('Concert đã được hủy trước đó.'));

      await concertController.deleteConcert(req, res);
      expect(res.status).toHaveBeenCalledWith(400);
    });

    it('should return 500 on other errors', async () => {
      req.params = { id: 'c0000000-0000-0000-0000-000000000001' };
      req.app = { get: jest.fn() };

      const concertService = require('../src/services/concert.service');
      concertService.cancelConcert.mockRejectedValueOnce(new Error('DB Error'));

      await concertController.deleteConcert(req, res);
      expect(res.status).toHaveBeenCalledWith(500);
    });
  });

  describe('getGuests', () => {
    it('should return guest list with pagination', async () => {
      req.params = { id: 'c0000000-0000-0000-0000-000000000001' };
      Concert.findByPk.mockResolvedValueOnce({ id: '', toJSON: function () { return this; } });
      const { GuestList, Ticket } = require('../src/models');
      Ticket.findAndCountAll.mockResolvedValueOnce({ count: 0, rows: [] });
      GuestList.findAndCountAll = jest.fn().mockResolvedValueOnce({
        count: 5,
        rows: [{ id: 'b0000000-0000-0000-0000-000000000001' }]
      });

      await concertController.getGuests(req, res);

      expect(GuestList.findAndCountAll).toHaveBeenCalledWith(expect.objectContaining({
        where: { concertId: 'c0000000-0000-0000-0000-000000000001' }
      }));
      expect(res.json).toHaveBeenCalledWith(expect.objectContaining({
        guests: expect.any(Array),
        pagination: expect.any(Object)
      }));
    });

    it('should return 404 if concert not found', async () => {
      req.params = { id: 'c0000000-0000-0000-0000-000000000001' };
      Concert.findByPk.mockResolvedValueOnce(null);
      await concertController.getGuests(req, res);
      expect(res.status).toHaveBeenCalledWith(404);
    });

    it('should return 500 on database error', async () => {
      req.params = { id: 'c0000000-0000-0000-0000-000000000001' };
      Concert.findByPk.mockRejectedValueOnce(new Error('DB Error'));
      await concertController.getGuests(req, res);
      expect(res.status).toHaveBeenCalledWith(500);
    });
  });

  describe('getTicketTypes', () => {
    it('should return 400 if ID is invalid', async () => {
      req.params = { id: 'invalid-id' };
      await concertController.getTicketTypes(req, res);
      expect(res.status).toHaveBeenCalledWith(400);
    });

    it('should return cached data if available', async () => {
      req.params = { id: 'c0000000-0000-0000-0000-000000000001' };
      getCache.mockResolvedValueOnce({ ticketTypes: [], _cached: true });

      await concertController.getTicketTypes(req, res);
      expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ _cached: true }));
    });

    it('should return 404 if concert not found when there are no ticket types', async () => {
      req.params = { id: 'c0000000-0000-0000-0000-000000000001' };
      getCache.mockResolvedValueOnce(null);
      TicketType.findAll.mockResolvedValueOnce([]);
      Concert.findByPk.mockResolvedValueOnce(null);

      await concertController.getTicketTypes(req, res);
      expect(res.status).toHaveBeenCalledWith(404);
    });

    it('should return empty list if concert exists but no ticket types', async () => {
      req.params = { id: 'c0000000-0000-0000-0000-000000000001' };
      getCache.mockResolvedValueOnce(null);
      TicketType.findAll.mockResolvedValueOnce([]);
      Concert.findByPk.mockResolvedValueOnce({ id: '', toJSON: function () { return this; } });

      await concertController.getTicketTypes(req, res);
      expect(res.json).toHaveBeenCalledWith({ ticketTypes: [] });
    });

    it('should return ticket types with updated redis stock', async () => {
      req.params = { id: 'c0000000-0000-0000-0000-000000000001' };
      getCache.mockResolvedValueOnce(null);
      const mockTicketType = { id: 't1', remainingQuantity: 10, toJSON: () => ({ id: 't1', remainingQuantity: 10 }) };
      TicketType.findAll.mockResolvedValueOnce([mockTicketType]);

      const { redis } = require('../src/config/redis');
      redis.get.mockResolvedValueOnce('5'); // 5 in redis vs 10 in db

      await concertController.getTicketTypes(req, res);
      expect(res.json).toHaveBeenCalledWith({
        ticketTypes: [expect.objectContaining({ id: 't1', remainingQuantity: 5 })]
      });
      expect(setCache).toHaveBeenCalled();
    });

    it('should return 500 on database error', async () => {
      req.params = { id: 'c0000000-0000-0000-0000-000000000001' };
      getCache.mockResolvedValueOnce(null);
      Concert.findByPk.mockResolvedValueOnce({ id: '', toJSON: function () { return this; } });
      TicketType.findAll.mockRejectedValueOnce(new Error('DB Error'));

      await concertController.getTicketTypes(req, res);
      expect(res.status).toHaveBeenCalledWith(500);
    });
  });
});
