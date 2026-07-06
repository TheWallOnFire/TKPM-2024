/* eslint-env jest */
const fs = require('fs');

// Capture worker handlers during require
const workerHandlers = {};

jest.mock('bullmq', () => {
  const mockQueue = {
    getRepeatableJobs: jest.fn().mockResolvedValue([]),
    add: jest.fn().mockResolvedValue({}),
    removeRepeatableByKey: jest.fn()
  };
  return {
    Queue: jest.fn(() => mockQueue),
    Worker: jest.fn().mockImplementation((queueName, handler) => {
      workerHandlers[queueName] = handler;
      return {
        on: jest.fn()
      };
    })
  };
});

const mockRedisInstance = {
  incrby: jest.fn(),
  decrby: jest.fn(),
  on: jest.fn()
};

jest.mock('ioredis', () => {
  return jest.fn(() => mockRedisInstance);
});

jest.mock('pdf-parse', () => {
  return jest.fn().mockResolvedValue({
    text: 'Raw artist biography text extracted from press kit.'
  });
});

jest.mock('fs', () => {
  return {
    existsSync: jest.fn(() => true),
    createReadStream: jest.fn(),
    appendFileSync: jest.fn(),
    unlinkSync: jest.fn()
  };
});

jest.mock('../src/services/paymentService', () => ({
  queryTransactionStatus: jest.fn().mockResolvedValue({ status: 'UNPAID' })
}));

jest.mock('../src/services/aiBio.service', () => ({
  processArtistPdf: jest.fn()
}));

// Mock database models
jest.mock('../src/models', () => {
  const mockTransaction = {
    commit: jest.fn(),
    rollback: jest.fn()
  };
  return {
    sequelize: {
      transaction: jest.fn(() => mockTransaction)
    },
    Concert: {
      findByPk: jest.fn(),
      update: jest.fn(),
      findAll: jest.fn()
    },
    Notification: {
      create: jest.fn(),
      update: jest.fn(),
      findOne: jest.fn()
    },
    Ticket: {
      findAll: jest.fn(),
      bulkCreate: jest.fn()
    },
    Order: {
      findByPk: jest.fn()
    },
    User: {
      findOne: jest.fn(),
      create: jest.fn()
    },
    UserProfile: {
      create: jest.fn()
    },
    TicketType: {
      increment: jest.fn()
    }
  };
});

// Import workers script to trigger registrations
require('../src/workers/index');

describe('Background Workers Logic', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  // 2. AI Artist Bio Worker
  describe('AI Artist Bio Worker', () => {
    test('should throw error if PDF file is missing', async () => {
      const handler = workerHandlers['ai-bio-queue'];
      fs.existsSync.mockReturnValue(false);

      await expect(
        handler({
          id: 'job-4',
          data: { filePath: 'artist.pdf', artistId: 'a123' }
        })
      ).rejects.toThrow('PDF file not found');
    });

    test('should call processArtistPdf and return result', async () => {
      const handler = workerHandlers['ai-bio-queue'];
      fs.existsSync.mockReturnValue(true);

      const aiBioService = require('../src/services/aiBio.service');
      aiBioService.processArtistPdf.mockResolvedValueOnce({ success: true, source: 'gemini', bio: 'AI generated' });

      const result = await handler({
        id: 'job-5',
        data: { filePath: 'artist.pdf', artistId: 'a123' }
      });

      expect(result.success).toBe(true);
      expect(result.bio).toBe('AI generated');
      expect(aiBioService.processArtistPdf).toHaveBeenCalledWith({ filePath: 'artist.pdf', artistId: 'a123', redis: expect.any(Object) });
    });

    test('should handle pdf-parse failure gracefully', async () => {
      const handler = workerHandlers['ai-bio-queue'];
      fs.existsSync.mockReturnValue(true);

      const aiBioService = require('../src/services/aiBio.service');
      aiBioService.processArtistPdf.mockRejectedValueOnce(new Error('PDF Parse Error'));

      await expect(
        handler({
          id: 'job-err',
          data: { filePath: 'artist.pdf', artistId: 'a123' }
        })
      ).rejects.toThrow('PDF Parse Error');
    });
  });

  // 3. Order Expiry Worker
  describe('Order Expiry Worker', () => {
    test('should not expire order if status is already PAID', async () => {
      const handler = workerHandlers['order-expiry-queue'];
      const { Order: mockOrder, TicketType: mockTicketType } = require('../src/models');

      mockOrder.findByPk.mockResolvedValue({
        id: 'o123',
        status: 'PAID',
        items: [{ ticketTypeId: 'tt1', quantity: 2 }]
      });

      const result = await handler({
        id: 'job-6',
        data: { orderId: 'o123' }
      });

      expect(result.success).toBe(true);
      expect(mockTicketType.increment).not.toHaveBeenCalled();
    });

    test('should expire order and revert stock if status is PENDING', async () => {
      const handler = workerHandlers['order-expiry-queue'];
      const { Order: mockOrder, TicketType: mockTicketType } = require('../src/models');

      const mockOrderObj = {
        id: 'o123',
        userId: 'u123',
        concertId: 'c123',
        status: 'PENDING',
        items: [{ ticketTypeId: 'tt1', quantity: 2 }],
        save: jest.fn()
      };
      mockOrder.findByPk.mockResolvedValue(mockOrderObj);

      const result = await handler({
        id: 'job-7',
        data: { orderId: 'o123' }
      });

      expect(result.success).toBe(true);
      expect(mockOrderObj.status).toBe('CANCEL');
      expect(mockOrderObj.save).toHaveBeenCalled();

      expect(mockRedisInstance.incrby).toHaveBeenCalledWith(
        'concert:c123:ticket:tt1:stock',
        2
      );
      expect(mockRedisInstance.decrby).toHaveBeenCalledWith(
        'user:u123:concert:c123:ticket:tt1:purchased',
        2
      );
    });
  });

});
