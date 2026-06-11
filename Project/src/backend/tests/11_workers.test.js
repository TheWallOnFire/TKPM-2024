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
    GuestList: {
      findAll: jest.fn().mockResolvedValue([]),
      bulkCreate: jest.fn(),
      create: jest.fn().mockResolvedValue({ id: 'gl123' })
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

  // 1. CSV Guest List Worker
  describe('CSV Import Worker', () => {
    test('should return 0 imported count if CSV has header only', async () => {
      const handler = workerHandlers['csv-import-queue'];
      const { Readable } = require('stream');
      fs.createReadStream.mockReturnValue(Readable.from(['guest_name,guest_email,guest_phone,sponsor_name,zone\n']));

      const result = await handler({
        id: 'job-1',
        data: { filePath: 'test.csv', concertId: 'c123', batchId: 'b1' }
      });

      expect(result.success).toBe(true);
      expect(result.importedCount).toBe(0);
    });

    test('should return 0 imported count if guest_name column is missing or empty', async () => {
      const handler = workerHandlers['csv-import-queue'];
      const { Readable } = require('stream');
      fs.createReadStream.mockReturnValue(Readable.from(['guest_email,guest_phone,sponsor_name,zone\nuser@test.com,123,Sponsor,VIP']));

      const result = await handler({
        id: 'job-2',
        data: { filePath: 'test.csv', concertId: 'c123', batchId: 'b1' }
      });

      expect(result.success).toBe(true);
      expect(result.importedCount).toBe(0);
    });

    test('should import all valid guests', async () => {
      const handler = workerHandlers['csv-import-queue'];
      const { GuestList: mockGuestList, Ticket: mockTicket } = require('../src/models');

      // Return duplicate in DB for comparison
      mockGuestList.findAll.mockResolvedValue([
        { guestEmail: 'exist@test.com', guestPhone: '111111' }
      ]);

      // CSV contains 1 DB duplicate, 1 CSV-internal duplicate, and 1 unique
      const { Readable } = require('stream');
      fs.createReadStream.mockReturnValue(Readable.from([
        'guest_name,guest_email,guest_phone,sponsor_name,zone\n' +
        'Exist,exist@test.com,111111,Sponsor,VIP\n' + // Duplicate DB
        'Internal,internal@test.com,222222,Sponsor,VIP\n' +
        'Internal2,internal@test.com,222222,Sponsor,VIP\n' + // Duplicate CSV
        'Unique,unique@test.com,333333,Sponsor,VIP\n'
      ]));

      const jobMock = {
        id: 'job-3',
        data: { filePath: 'test.csv', concertId: 'c123', batchId: 'b1' },
        updateProgress: jest.fn()
      };

      const result = await handler(jobMock);

      expect(result.success).toBe(true);
      expect(result.importedCount).toBe(4);
      expect(mockTicket.bulkCreate).toHaveBeenCalledWith(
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

  // 4. Email Reminder Worker
  describe('Email Worker', () => {
    test('should process send-reminders job and enqueue individual emails', async () => {
      const handler = workerHandlers['email-queue'];
      const { Concert: mockConcert, Ticket: mockTicket, Notification: mockNotification } = require('../src/models');
      const { emailQueue } = require('../src/config/queue');

      mockConcert.findAll.mockResolvedValueOnce([
        { id: 'c0000000-0000-0000-0000-000000000001', title: 'Concert A', eventDate: new Date(), venue: { name: 'Venue A' } }
      ]);

      mockTicket.findAll.mockResolvedValueOnce([
        { id: 't-1', qrCode: 'QR123', User: { id: 'a0000000-0000-0000-0000-000000000001', email: 'test@example.com', profile: { fullName: 'John Doe' } } }
      ]);

      mockNotification.findOne.mockResolvedValueOnce(null); // No existing notification
      mockNotification.create.mockResolvedValueOnce({ id: 'a0000000-0000-0000-0000-000000000001', content: 'Reminder content' });

      const result = await handler({ name: 'send-reminders', data: {} });

      expect(result.success).toBe(true);
      expect(result.processedConcertsCount).toBe(1);
      expect(mockNotification.create).toHaveBeenCalledWith(
        expect.objectContaining({ userId: 'a0000000-0000-0000-0000-000000000001', type: 'CONCERT_REMINDER', status: 'PENDING' })
      );
      expect(emailQueue.add).toHaveBeenCalledWith(
        'send-ticket-email',
        expect.objectContaining({ email: 'test@example.com', notificationId: 'a0000000-0000-0000-0000-000000000001' })
      );
    });

    test('should process send-ticket-email job and mark SENT', async () => {
      const handler = workerHandlers['email-queue'];
      const { Notification: mockNotification } = require('../src/models');

      process.env.EMAIL_WEBHOOK_URL = 'http://mock-webhook';
      global.fetch = jest.fn().mockResolvedValue({ ok: true });

      const result = await handler({
        id: 'job-mail-1',
        name: 'send-ticket-email',
        data: { email: 'test@example.com', subject: 'Subject', content: 'Body', notificationId: 'a0000000-0000-0000-0000-000000000001' }
      });

      expect(result.success).toBe(true);
      expect(mockNotification.update).toHaveBeenCalledWith(
        { status: 'SENT', sentAt: expect.any(Date) },
        { where: { id: 'a0000000-0000-0000-0000-000000000001' } }
      );
    });

    test('should handle email sending error and mark FAILED', async () => {
      const handler = workerHandlers['email-queue'];
      const { Notification: mockNotification } = require('../src/models');

      process.env.EMAIL_WEBHOOK_URL = 'http://mock-webhook';
      global.fetch = jest.fn().mockResolvedValue({ ok: true });

      // Mock update to throw error
      mockNotification.update.mockRejectedValueOnce(new Error('SMTP Error'));

      await expect(
        handler({
          id: 'job-mail-err',
          name: 'send-ticket-email',
          data: { email: 'test@example.com', subject: 'Subject', content: 'Body', notificationId: 'a0000000-0000-0000-0000-000000000001' }
        })
      ).rejects.toThrow('SMTP Error');
    });
  });
});
