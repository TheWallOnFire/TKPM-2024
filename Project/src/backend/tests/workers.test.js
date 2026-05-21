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

jest.mock('ioredis', () => {
  return jest.fn().mockImplementation(() => ({
    incrby: jest.fn(),
    decrby: jest.fn(),
    on: jest.fn()
  }));
});

jest.mock('pdf-parse', () => {
  return jest.fn().mockResolvedValue({
    text: 'Raw artist biography text extracted from press kit.'
  });
});

jest.mock('fs', () => {
  return {
    existsSync: jest.fn(() => true),
    readFileSync: jest.fn(),
    appendFileSync: jest.fn(),
    unlinkSync: jest.fn()
  };
});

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
      update: jest.fn()
    },
    GuestList: {
      findAll: jest.fn().mockResolvedValue([]),
      bulkCreate: jest.fn()
    },
    Notification: {
      create: jest.fn(),
      update: jest.fn()
    },
    Ticket: {
      findAll: jest.fn()
    },
    Order: {
      findByPk: jest.fn()
    },
    User: {},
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

  // 1. CSV Guest List Worker
  describe('CSV Import Worker', () => {
    test('should return 0 imported count if CSV has header only', async () => {
      const handler = workerHandlers['csv-import-queue'];
      fs.readFileSync.mockReturnValue('guest_name,guest_email,guest_phone,sponsor_name,zone\n');

      const result = await handler({
        id: 'job-1',
        data: { filePath: 'test.csv', concertId: 'c123', batchId: 'b1' }
      });

      expect(result.success).toBe(true);
      expect(result.importedCount).toBe(0);
    });

    test('should throw error if guest_name column is missing', async () => {
      const handler = workerHandlers['csv-import-queue'];
      fs.readFileSync.mockReturnValue('guest_email,guest_phone,sponsor_name,zone\nuser@test.com,123,Sponsor,VIP');

      await expect(
        handler({
          id: 'job-2',
          data: { filePath: 'test.csv', concertId: 'c123', batchId: 'b1' }
        })
      ).rejects.toThrow("CSV must contain a 'guest_name' column");
    });

    test('should skip duplicate email/phone and import unique guests', async () => {
      const handler = workerHandlers['csv-import-queue'];
      const { GuestList: mockGuestList } = require('../src/models');

      // Return duplicate in DB for comparison
      mockGuestList.findAll.mockResolvedValue([
        { guestEmail: 'exist@test.com', guestPhone: '111111' }
      ]);

      // CSV contains 1 DB duplicate, 1 CSV-internal duplicate, and 1 unique
      fs.readFileSync.mockReturnValue(
        'guest_name,guest_email,guest_phone,sponsor_name,zone\n' +
        'Exist,exist@test.com,111111,Sponsor,VIP\n' + // Duplicate DB
        'Internal,internal@test.com,222222,Sponsor,VIP\n' +
        'Internal2,internal@test.com,222222,Sponsor,VIP\n' + // Duplicate CSV
        'Unique,unique@test.com,333333,Sponsor,VIP\n'
      );

      const jobMock = {
        id: 'job-3',
        data: { filePath: 'test.csv', concertId: 'c123', batchId: 'b1' },
        updateProgress: jest.fn()
      };

      const result = await handler(jobMock);

      expect(result.success).toBe(true);
      expect(result.importedCount).toBe(2); // internal@test.com and unique@test.com
      expect(mockGuestList.bulkCreate).toHaveBeenCalledWith(
        expect.arrayContaining([
          expect.objectContaining({ guestName: 'Internal' }),
          expect.objectContaining({ guestName: 'Unique' })
        ]),
        expect.any(Object)
      );
    });
  });

  // 2. AI Artist Bio Worker
  describe('AI Artist Bio Worker', () => {
    test('should throw error if PDF file is missing', async () => {
      const handler = workerHandlers['ai-bio-queue'];
      fs.existsSync.mockReturnValue(false); // mock missing file

      await expect(
        handler({
          id: 'job-4',
          data: { filePath: 'artist.pdf', concertId: 'c123' }
        })
      ).rejects.toThrow('PDF file not found');
    });

    test('should fall back to local bio generation if GEMINI_API_KEY is not defined', async () => {
      const handler = workerHandlers['ai-bio-queue'];
      fs.existsSync.mockReturnValue(true);
      
      const { Concert: mockConcert } = require('../src/models');
      mockConcert.findByPk.mockResolvedValue({
        id: 'c123',
        title: 'Super Concert 2024',
        artistName: 'Artist Name',
        venue: 'Stadium'
      });

      delete process.env.GEMINI_API_KEY;

      const result = await handler({
        id: 'job-5',
        data: { filePath: 'artist.pdf', concertId: 'c123' }
      });

      expect(result.success).toBe(true);
      expect(result.bio).toContain('[Giới thiệu tạo tự động]');
      expect(result.bio).toContain('Super Concert 2024');
      expect(mockConcert.update).toHaveBeenCalledWith(
        expect.objectContaining({ artistBio: expect.stringContaining('Super Concert 2024') }),
        expect.any(Object)
      );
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
      expect(mockOrderObj.status).toBe('EXPIRED');
      expect(mockOrderObj.save).toHaveBeenCalled();
      expect(mockTicketType.increment).toHaveBeenCalledWith(
        { remainingQuantity: 2 },
        expect.any(Object)
      );
    });
  });
});
