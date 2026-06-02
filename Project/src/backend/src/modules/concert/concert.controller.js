const { Concert, TicketType, GuestList, User, Order, OrderItem, Ticket, Notification, sequelize } = require('../../models');
const { aiQueue, csvQueue, emailQueue } = require('../../config/queue');
const { getCache, setCache, deleteCache, deleteCachePattern, redis } = require('../../config/redis');
const { Op } = require('sequelize');

const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// POST /api/concerts/:id/upload-pdf
exports.uploadPdf = async (req, res) => {
  const concertId = req.params.id;
  const file = req.file;

  if (!file) {
    return res.status(400).json({ error: 'Missing PDF file. Please upload using the field name "pdf".' });
  }

  try {
    const concert = await Concert.findByPk(concertId);
    if (!concert) {
      return res.status(404).json({ error: `Concert with ID ${concertId} not found` });
    }

    // Add job to BullMQ queue for AI processing
    const job = await aiQueue.add('process-pdf-bio', {
      filePath: file.path,
      concertId: concert.id
    });

    console.log(`[Concert Controller] Added PDF processing job ${job.id} for concert ${concert.id}`);

    return res.status(202).json({
      message: 'Hồ sơ nghệ sĩ (PDF) đã tải lên thành công. Đang tiến hành xử lý ngầm bằng AI...',
      jobId: job.id
    });
  } catch (err) {
    console.error('[Concert Controller] Error uploading PDF:', err);
    return res.status(500).json({ error: 'Internal Server Error' });
  }
};

// POST /api/concerts/:id/import-guests
exports.importGuests = async (req, res) => {
  const concertId = req.params.id;
  const file = req.file;

  if (!file) {
    return res.status(400).json({ error: 'Missing CSV file. Please upload using the field name "csv".' });
  }

  try {
    const concert = await Concert.findByPk(concertId);
    if (!concert) {
      return res.status(404).json({ error: `Concert with ID ${concertId} not found` });
    }

    const batchId = `BATCH-${Date.now()}-${Math.random().toString(36).substr(2, 5).toUpperCase()}`;

    // Add job to BullMQ queue for CSV processing
    const job = await csvQueue.add('process-csv-guests', {
      filePath: file.path,
      concertId: concert.id,
      batchId
    });

    console.log(`[Concert Controller] Added CSV import job ${job.id} for concert ${concert.id}, batchId: ${batchId}`);

    return res.status(202).json({
      message: 'Danh sách khách mời (CSV) đã tải lên thành công. Đang tiến hành nhập dữ liệu vào database...',
      batchId,
      jobId: job.id
    });
  } catch (err) {
    console.error('[Concert Controller] Error importing guests:', err);
    return res.status(500).json({ error: 'Internal Server Error' });
  }
};

// POST /api/concerts/:id/import-guests-json
exports.importGuestsJson = async (req, res) => {
  const concertId = req.params.id;
  const guests = req.body;

  if (!Array.isArray(guests)) {
    return res.status(400).json({ error: 'Payload must be an array of guests.' });
  }

  try {
    const concert = await Concert.findByPk(concertId);
    if (!concert) {
      return res.status(404).json({ error: `Concert with ID ${concertId} not found` });
    }

    const batchId = `BATCH-JSON-${Date.now()}`;
    let successCount = 0;
    let duplicateCount = 0;
    const errors = [];

    for (const [index, guest] of guests.entries()) {
      if (!guest.guestName || !guest.guestEmail) {
        errors.push(`Row ${index + 1}: Thiếu tên hoặc email`);
        continue;
      }

      // Check duplicate by email & concertId
      const existing = await GuestList.findOne({
        where: { concertId, guestEmail: guest.guestEmail }
      });

      if (existing) {
        duplicateCount++;
        continue;
      }

      try {
        await GuestList.create({
          concertId,
          guestName: guest.guestName,
          guestEmail: guest.guestEmail,
          guestPhone: guest.guestPhone || null,
          sponsorName: guest.sponsorName || null,
          zone: guest.zone || null,
          status: 'PENDING',
          batchId
        });
        successCount++;
      } catch (err) {
        errors.push(`Row ${index + 1}: ${err.message}`);
      }
    }

    return res.json({
      message: 'Import JSON hoàn tất.',
      batchId,
      successCount,
      duplicateCount,
      errorCount: errors.length,
      errors
    });
  } catch (err) {
    console.error('[Concert Controller] Error importing guests from JSON:', err);
    return res.status(500).json({ error: 'Internal Server Error' });
  }
};

/**
 * GET /api/concerts
 * Public — Danh sách concerts đã PUBLISHED, có phân trang, cache Redis 60s
 */
exports.listConcerts = async (req, res) => {
  const page = parseInt(req.query.page) || 1;
  const limit = parseInt(req.query.limit) || 10;
  const offset = (page - 1) * limit;
  const search = req.query.search || '';

  const cacheKey = `concerts:list:p${page}:l${limit}:s${search}`;

  try {
    // Check cache first
    const cached = await getCache(cacheKey);
    if (cached) {
      return res.json({ ...cached, _cached: true });
    }

    const whereClause = { status: 'PUBLISHED' };
    if (search) {
      whereClause[Op.or] = [
        { title: { [Op.iLike]: `%${search}%` } },
        { artistName: { [Op.iLike]: `%${search}%` } },
        { venue: { [Op.iLike]: `%${search}%` } }
      ];
    }

    const { count, rows } = await Concert.findAndCountAll({
      where: whereClause,
      include: [{
        model: TicketType,
        as: 'ticketTypes',
        attributes: ['id', 'name', 'price', 'totalQuantity', 'remainingQuantity', 'zoneId']
      }],
      order: [['eventDate', 'ASC']],
      limit,
      offset,
      distinct: true
    });

    const result = {
      concerts: rows,
      pagination: {
        total: count,
        page,
        limit,
        totalPages: Math.ceil(count / limit)
      }
    };

    // Cache for 60 seconds
    await setCache(cacheKey, result, 60);

    return res.json(result);
  } catch (err) {
    console.error('[Concert] List error:', err);
    return res.status(500).json({ error: 'Lỗi server khi lấy danh sách concert.' });
  }
};

/**
 * GET /api/concerts/:id
 * Public — Chi tiết concert + ticketTypes, cache Redis 30s
 */
exports.getConcert = async (req, res) => {
  const { id } = req.params;
  
  if (!uuidRegex.test(id)) {
    return res.status(400).json({ error: 'ID concert không hợp lệ.' });
  }

  const cacheKey = `concerts:detail:${id}`;

  try {
    const cached = await getCache(cacheKey);
    if (cached) {
      return res.json({ ...cached, _cached: true });
    }

    const concert = await Concert.findByPk(id, {
      include: [
        {
          model: TicketType,
          as: 'ticketTypes',
          attributes: ['id', 'name', 'price', 'totalQuantity', 'remainingQuantity', 'maxPerUser', 'saleStart', 'saleEnd', 'zoneId']
        },
        {
          model: User,
          as: 'creator',
          attributes: ['id', 'fullName', 'email']
        }
      ]
    });

    if (!concert) {
      return res.status(404).json({ error: 'Concert không tồn tại.' });
    }

    const result = { concert };

    // Cache for 30 seconds (ticket quantities change more frequently)
    await setCache(cacheKey, result, 30);

    return res.json(result);
  } catch (err) {
    console.error('[Concert] Get detail error:', err);
    return res.status(500).json({ error: 'Lỗi server khi lấy chi tiết concert.' });
  }
};

/**
 * POST /api/concerts
 * ADMIN — Tạo concert mới
 */
exports.createConcert = async (req, res) => {
  const { title, description, artistName, venue, address, eventDate, doorsOpen, coverImage, seatMapSvg, status, saleStartDate, ticketTypes } = req.body;

  if (!title || !venue || !eventDate || !saleStartDate) {
    return res.status(400).json({ error: 'Thiếu thông tin bắt buộc: title, venue, eventDate, saleStartDate.' });
  }

  try {
    const concert = await Concert.create({
      title,
      description: description || null,
      artistName: artistName || null,
      venue,
      address: address || null,
      eventDate: new Date(eventDate),
      doorsOpen: doorsOpen ? new Date(doorsOpen) : null,
      coverImage: coverImage || null,
      seatMapSvg: seatMapSvg || null,
      status: status || 'DRAFT',
      saleStartDate: new Date(saleStartDate),
      createdBy: req.user.id
    });

    // Create ticket types if provided
    if (ticketTypes && Array.isArray(ticketTypes) && ticketTypes.length > 0) {
      for (const tt of ticketTypes) {
        await TicketType.create({
          concertId: concert.id,
          name: tt.name,
          price: tt.price,
          totalQuantity: tt.totalQuantity,
          remainingQuantity: tt.totalQuantity, // Initially full
          maxPerUser: tt.maxPerUser || 4,
          saleStart: tt.saleStart ? new Date(tt.saleStart) : null,
          saleEnd: tt.saleEnd ? new Date(tt.saleEnd) : null,
          zoneId: tt.zoneId
        });
      }
    }

    if (concert.status === 'PUBLISHED') {
      const allTicketTypes = await TicketType.findAll({ where: { concertId: concert.id } });
      for (const tt of allTicketTypes) {
        const redisKey = `concert:${concert.id}:ticket:${tt.id}:stock`;
        await redis.set(redisKey, tt.remainingQuantity);
      }
    }

    // Invalidate concert list cache
    await deleteCachePattern('concerts:list:*');

    const result = await Concert.findByPk(concert.id, {
      include: [{ model: TicketType, as: 'ticketTypes' }]
    });

    return res.status(201).json({
      message: 'Tạo concert thành công!',
      concert: result
    });
  } catch (err) {
    console.error('[Concert] Create error:', err);
    return res.status(500).json({ error: 'Lỗi server khi tạo concert.' });
  }
};

/**
 * PUT /api/concerts/:id
 * ADMIN — Cập nhật concert
 */
exports.updateConcert = async (req, res) => {
  const { id } = req.params;
  const updates = req.body;

  if (!uuidRegex.test(id)) {
    return res.status(400).json({ error: 'ID concert không hợp lệ.' });
  }

  try {
    const concert = await Concert.findByPk(id);
    if (!concert) {
      return res.status(404).json({ error: 'Concert không tồn tại.' });
    }

    // Whitelist updatable fields
    const allowedFields = ['title', 'description', 'artistName', 'artistBio', 'venue', 'address', 'eventDate', 'doorsOpen', 'coverImage', 'seatMapSvg', 'status', 'saleStartDate'];

    for (const field of allowedFields) {
      if (updates[field] !== undefined) {
        concert[field] = updates[field];
      }
    }
    concert.updatedAt = new Date();
    await concert.save();

    // Update ticket types if provided
    if (updates.ticketTypes && Array.isArray(updates.ticketTypes)) {
      for (const tt of updates.ticketTypes) {
        if (tt.id) {
          // Update existing
          await TicketType.update({
            name: tt.name,
            price: tt.price,
            totalQuantity: tt.totalQuantity,
            maxPerUser: tt.maxPerUser,
            saleStart: tt.saleStart,
            saleEnd: tt.saleEnd,
            zoneId: tt.zoneId
          }, { where: { id: tt.id, concertId: id } });
        } else {
          // Create new
          await TicketType.create({
            concertId: id,
            name: tt.name,
            price: tt.price,
            totalQuantity: tt.totalQuantity,
            remainingQuantity: tt.totalQuantity,
            maxPerUser: tt.maxPerUser || 4,
            saleStart: tt.saleStart || null,
            saleEnd: tt.saleEnd || null,
            zoneId: tt.zoneId
          });
        }
      }
    }

    if (concert.status === 'PUBLISHED') {
      const allTicketTypes = await TicketType.findAll({ where: { concertId: concert.id } });
      for (const tt of allTicketTypes) {
        const redisKey = `concert:${concert.id}:ticket:${tt.id}:stock`;
        const exists = await redis.exists(redisKey);
        if (!exists) {
          await redis.set(redisKey, tt.remainingQuantity);
        }
      }
    }

    // Invalidate caches
    await deleteCache(`concerts:detail:${id}`);
    await deleteCachePattern('concerts:list:*');

    const result = await Concert.findByPk(id, {
      include: [{ model: TicketType, as: 'ticketTypes' }]
    });

    return res.json({
      message: 'Cập nhật concert thành công!',
      concert: result
    });
  } catch (err) {
    console.error('[Concert] Update error:', err);
    return res.status(500).json({ error: 'Lỗi server khi cập nhật concert.' });
  }
};

const concertService = require('../../services/concert.service');

/**
 * DELETE /api/concerts/:id
 * ADMIN — Hủy concert + hoàn vé hàng loạt + thông báo khán giả
 */
exports.deleteConcert = async (req, res) => {
  const { id } = req.params;

  if (!uuidRegex.test(id)) {
    return res.status(400).json({ error: 'ID concert không hợp lệ.' });
  }

  try {
    const io = req.app.get('io');
    const summary = await concertService.cancelConcert(id, io);

    return res.json({
      message: 'Concert đã được hủy thành công. Tất cả vé đã được hoàn tiền.',
      summary
    });
  } catch (err) {
    console.error('[Concert] Cancel error:', err);
    if (err.message === 'Concert không tồn tại.' || err.message === 'Concert đã được hủy trước đó.') {
      return res.status(err.message === 'Concert không tồn tại.' ? 404 : 400).json({ error: err.message });
    }
    return res.status(500).json({ error: 'Lỗi server khi hủy concert.' });
  }
};

/**
 * GET /api/concerts/:id/guests
 * ADMIN, CHECKER — Xem danh sách khách mời
 */
exports.getGuests = async (req, res) => {
  const { id } = req.params;
  const page = parseInt(req.query.page) || 1;
  const limit = parseInt(req.query.limit) || 50;
  const offset = (page - 1) * limit;

  try {
    const concert = await Concert.findByPk(id);
    if (!concert) {
      return res.status(404).json({ error: 'Concert không tồn tại.' });
    }

    const { count, rows } = await GuestList.findAndCountAll({
      where: { concertId: id },
      order: [['importedAt', 'DESC']],
      limit,
      offset
    });

    return res.json({
      guests: rows,
      pagination: {
        total: count,
        page,
        limit,
        totalPages: Math.ceil(count / limit)
      }
    });
  } catch (err) {
    console.error('[Concert] Get guests error:', err);
    return res.status(500).json({ error: 'Lỗi server khi lấy danh sách khách mời.' });
  }
};

/**
 * GET /api/concerts/:id/ticket-types
 * Public — Lấy trạng thái vé (dành cho polling khi mua vé)
 */
exports.getTicketTypes = async (req, res) => {
  const { id } = req.params;

  if (!uuidRegex.test(id)) {
    return res.status(400).json({ error: 'ID concert không hợp lệ.' });
  }

  const cacheKey = `concerts:ticket-types:${id}`;

  try {
    const cached = await getCache(cacheKey);
    if (cached) {
      return res.json({ ...cached, _cached: true });
    }

    const ticketTypes = await TicketType.findAll({
      where: { concertId: id },
      attributes: ['id', 'name', 'price', 'totalQuantity', 'remainingQuantity', 'maxPerUser', 'zoneId']
    });

    if (!ticketTypes || ticketTypes.length === 0) {
      // Check if concert exists
      const concertExists = await Concert.findByPk(id);
      if (!concertExists) {
        return res.status(404).json({ error: 'Concert không tồn tại.' });
      }
      return res.json({ ticketTypes: [] });
    }

    // Refresh remainingQuantity from Redis to get the most accurate real-time stock
    const result = [];
    for (const tt of ticketTypes) {
      const stock = await redis.get(`concert:${id}:ticket:${tt.id}:stock`);
      result.push({
        ...tt.toJSON(),
        remainingQuantity: stock !== null ? parseInt(stock) : tt.remainingQuantity
      });
    }

    const response = { ticketTypes: result };
    
    // Cache very shortly (e.g. 5 seconds) to reduce DB load but keep it real-time enough
    await setCache(cacheKey, response, 5);

    return res.json(response);
  } catch (err) {
    console.error('[Concert] Get ticket types error:', err);
    return res.status(500).json({ error: 'Lỗi server khi lấy thông tin loại vé.' });
  }
};
