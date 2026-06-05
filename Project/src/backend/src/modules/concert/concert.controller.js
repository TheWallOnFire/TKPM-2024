const { Concert, TicketType, GuestList, User, Order, OrderItem, CheckerAssignment } = require('../../models');
const { aiQueue, csvQueue } = require('../../config/queue');
const { getCache, setCache, deleteCache, deleteCachePattern, redis } = require('../../config/redis');
const { Op } = require('sequelize');

const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const adminManagedStatuses = ['DRAFT', 'PENDING_REVIEW', 'APPROVED', 'PUBLISHED', 'REJECTED', 'CANCELLED', 'COMPLETED'];

function isAdmin(req) {
  return req.user?.role === 'ADMIN';
}

function isOrganizer(req) {
  return req.user?.role === 'ORGANIZER';
}

async function canManageConcert(req, concertId) {
  if (isAdmin(req)) return true;
  if (isOrganizer(req)) {
    const count = await Concert.count({ where: { id: concertId, createdBy: req.user.id } });
    return count > 0;
  }
  return false;
}

async function canCheckConcert(req, concertId) {
  if (isAdmin(req)) return true;
  if (isOrganizer(req)) return canManageConcert(req, concertId);
  if (req.user?.role === 'CHECKER') {
    const count = await CheckerAssignment.count({ where: { concertId, checkerId: req.user.id } });
    return count > 0;
  }
  return false;
}

function normalizeTicketTypePayload(tt) {
  return {
    name: tt.name,
    price: Number(tt.price),
    totalQuantity: Number(tt.totalQuantity),
    maxPerUser: Number(tt.maxPerUser || 4),
    saleStart: tt.saleStart ? new Date(tt.saleStart) : null,
    saleEnd: tt.saleEnd ? new Date(tt.saleEnd) : null,
    zoneId: tt.zoneId || tt.type || 'GA',
    benefits: tt.benefits || null
  };
}

function validateConcertPayload(payload) {
  const errors = [];
  if (!payload.title) errors.push('title is required');
  if (!payload.description) errors.push('description is required');
  if (!payload.artistIds || !Array.isArray(payload.artistIds) || payload.artistIds.length === 0) errors.push('artistIds array is required');
  if (!payload.venue) errors.push('venue is required');
  if (!payload.address) errors.push('address is required');
  if (!payload.eventDate) errors.push('eventDate is required');
  if (!payload.saleStartDate) errors.push('saleStartDate is required');
  if (!Array.isArray(payload.ticketTypes) || payload.ticketTypes.length === 0) {
    errors.push('at least one ticket type is required');
  } else {
    payload.ticketTypes.forEach((tt, index) => {
      if (!tt.name) errors.push(`ticketTypes[${index}].name is required`);
      if (!tt.zoneId && !tt.type) errors.push(`ticketTypes[${index}].zoneId is required`);
      if (!Number(tt.price) || Number(tt.price) < 0) errors.push(`ticketTypes[${index}].price is invalid`);
      if (!Number(tt.totalQuantity) || Number(tt.totalQuantity) < 1) errors.push(`ticketTypes[${index}].totalQuantity is invalid`);
    });
  }
  return errors;
}

// PDF Upload moved to artist.controller.js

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
    if (!(await canManageConcert(req, concert.id))) {
      return res.status(403).json({ error: 'You do not have permission to manage this concert.' });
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
    if (!(await canManageConcert(req, concert.id))) {
      return res.status(403).json({ error: 'You do not have permission to manage this concert.' });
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
  const prisma = require('../../config/prisma');
  const {
    page = 1,
    limit = 10,
    search = '',
    genres,
    concertStatus,
    ticketStatus,
    fromDate,
    toDate,
    location,
    minPrice,
    maxPrice,
    minTickets,
    sortBy = 'event_date',
    sortOrder = 'asc'
  } = req.query;

  const parsedPage = parseInt(page) || 1;
  const parsedLimit = parseInt(limit) || 10;
  const offset = (parsedPage - 1) * parsedLimit;

  // We skip Redis cache for complex filters to ensure real-time accuracy and simplify cache keys
  const hasComplexFilters = genres || concertStatus || ticketStatus || fromDate || toDate || location || minPrice || maxPrice || minTickets || sortBy !== 'event_date';
  const cacheKey = `concerts:list:p${parsedPage}:l${parsedLimit}:s${search}`;

  try {
    if (!hasComplexFilters) {
      const cached = await getCache(cacheKey);
      if (cached) return res.json({ ...cached, _cached: true });
    }

    const whereClause = { status: 'PUBLISHED' };
    const now = new Date();
    const next24h = new Date(now.getTime() + 24 * 60 * 60 * 1000);

    // 1. Search
    if (search) {
      whereClause.OR = [
        { title: { contains: search, mode: 'insensitive' } },
        { venue: { contains: search, mode: 'insensitive' } },
        {
          concert_artists: {
            some: {
              artists: {
                name: { contains: search, mode: 'insensitive' }
              }
            }
          }
        }
      ];
    }

    // 2. Genres (using array overlap in Prisma)
    if (genres) {
      const genreArray = genres.split(',').map(g => g.trim());
      whereClause.genres = { hasSome: genreArray };
    }

    // 3. Concert Status
    if (concertStatus) {
      switch (concertStatus.toUpperCase()) {
        case 'FUTURE':
          whereClause.event_date = { gt: next24h };
          break;
        case 'SOON':
          whereClause.event_date = { gte: now, lte: next24h };
          break;
        case 'ONGOING':
          whereClause.event_date = { lte: now };
          whereClause.end_time = { gte: now };
          break;
        case 'ENDED':
          whereClause.OR = [
            { end_time: { lt: now } },
            { 
              end_time: null, 
              event_date: { lt: new Date(now.getTime() - 5 * 60 * 60 * 1000) } 
            }
          ];
          break;
      }
    }

    // 4. Ticket Status
    if (ticketStatus) {
      switch (ticketStatus.toUpperCase()) {
        case 'NOT_OPEN':
          whereClause.sale_start_date = { gt: now };
          break;
        case 'ON_SALE':
          whereClause.sale_start_date = { lte: now };
          whereClause.sale_end_date = { gte: now };
          whereClause.available_tickets = { gt: 0 };
          break;
        case 'SOLD_OUT':
          whereClause.available_tickets = 0;
          break;
        case 'CLOSED':
          whereClause.sale_end_date = { lt: now };
          break;
      }
    }

    // 5. Date Range
    if (fromDate || toDate) {
      whereClause.event_date = {
        ...(whereClause.event_date || {}),
        gte: fromDate ? new Date(fromDate) : (whereClause.event_date?.gte),
        lte: toDate ? new Date(toDate) : (whereClause.event_date?.lte)
      };
    }

    // 6. Location
    if (location) {
      whereClause.venue = { contains: location, mode: 'insensitive' };
    }

    // 7. Price
    if (minPrice !== undefined || maxPrice !== undefined) {
      if (minPrice) whereClause.min_price = { gte: parseFloat(minPrice) };
      if (maxPrice) whereClause.max_price = { lte: parseFloat(maxPrice) };
    }

    // 8. Tickets Available
    if (minTickets) {
      whereClause.available_tickets = { gte: parseInt(minTickets) };
    }

    // 9. Sorting
    let orderByClause = [];
    const validSortFields = ['event_date', 'min_price', 'max_price', 'title', 'createdAt', 'available_tickets'];
    const mappedSortBy = sortBy === 'eventDate' ? 'event_date' : 
                         sortBy === 'minPrice' ? 'min_price' : 
                         sortBy === 'maxPrice' ? 'max_price' : 
                         sortBy === 'availableTickets' ? 'available_tickets' : sortBy;

    if (validSortFields.includes(mappedSortBy)) {
      orderByClause.push({ [mappedSortBy]: sortOrder.toLowerCase() === 'desc' ? 'desc' : 'asc' });
    } else {
      orderByClause.push({ event_date: 'asc' });
    }

    const [count, rows] = await Promise.all([
      prisma.concerts.count({ where: whereClause }),
      prisma.concerts.findMany({
        where: whereClause,
        include: {
          ticket_types: {
            select: { id: true, name: true, price: true, total_quantity: true, remaining_quantity: true, zone_id: true, benefits: true }
          },
          concert_artists: {
            include: {
              artists: {
                select: { id: true, name: true, bio: true, avatar: true }
              }
            }
          }
        },
        orderBy: orderByClause,
        skip: offset,
        take: parsedLimit
      })
    ]);

    // Format for Sequelize compatibility
    const formattedRows = rows.map(r => ({
      id: r.id,
      title: r.title,
      description: r.description,
      artists: r.concert_artists?.map(ca => ca.artists) || [],
      genres: r.genres,
      venue: r.venue,
      address: r.address,
      eventDate: r.event_date,
      doorsOpen: r.doors_open,
      endTime: r.end_time,
      saleStartDate: r.sale_start_date,
      saleEndDate: r.sale_end_date,
      minPrice: r.min_price,
      maxPrice: r.max_price,
      totalTickets: r.total_tickets,
      availableTickets: r.available_tickets,
      coverImage: r.cover_image,
      venueMap: r.venue_map,
      status: r.status,
      ticketTypes: r.ticket_types.map(tt => ({
        id: tt.id,
        name: tt.name,
        price: tt.price,
        totalQuantity: tt.total_quantity,
        remainingQuantity: tt.remaining_quantity,
        zoneId: tt.zone_id,
        benefits: tt.benefits
      }))
    }));

    const result = {
      concerts: formattedRows,
      pagination: {
        total: count,
        page: parsedPage,
        limit: parsedLimit,
        totalPages: Math.ceil(count / parsedLimit)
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
 * GET /api/concerts/artists
 * Lấy danh sách nghệ sĩ trực tiếp từ bảng artists
 */
exports.listArtists = async (req, res) => {
  const prisma = require('../../config/prisma');
  const {
    search,
    sortBy = 'name',
    sortOrder = 'asc',
    page = 1,
    limit = 20
  } = req.query;

  const parsedPage = parseInt(page) || 1;
  const parsedLimit = parseInt(limit) || 20;
  const offset = (parsedPage - 1) * parsedLimit;

  try {
    const whereClause = {};

    if (search) {
      whereClause.name = { contains: search, mode: 'insensitive' };
    }

    const [count, rows] = await Promise.all([
      prisma.artists.count({ where: whereClause }),
      prisma.artists.findMany({
        where: whereClause,
        include: {
          _count: {
            select: { concert_artists: true }
          },
          concert_artists: {
            include: {
              concerts: {
                select: { id: true, title: true, status: true, event_date: true }
              }
            },
            take: 5
          }
        },
        orderBy: { [sortBy]: sortOrder.toLowerCase() === 'desc' ? 'desc' : 'asc' },
        skip: offset,
        take: parsedLimit
      })
    ]);

    const formattedRows = rows.map(r => ({
      id: r.id,
      name: r.name,
      bio: r.bio,
      avatar: r.avatar,
      concertCount: r._count.concert_artists,
      concerts: r.concert_artists.map(ca => ca.concerts)
    }));

    return res.json({
      artists: formattedRows,
      pagination: {
        total: count,
        page: parsedPage,
        limit: parsedLimit,
        totalPages: Math.ceil(count / parsedLimit)
      }
    });
  } catch (err) {
    console.error('[Concert] List Artists error:', err);
    return res.status(500).json({ error: 'Lỗi server khi lấy danh sách nghệ sĩ.' });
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
          attributes: ['id', 'name', 'price', 'totalQuantity', 'remainingQuantity', 'maxPerUser', 'saleStart', 'saleEnd', 'zoneId', 'benefits']
        },
        {
          model: User,
          as: 'creator',
          attributes: ['id', 'fullName', 'email']
        },
        {
          model: require('../../models').Artist,
          as: 'artists',
          attributes: ['id', 'name', 'bio', 'avatar', 'pdfUrl']
        }
      ]
    });

    if (!concert) {
      return res.status(404).json({ error: 'Concert không tồn tại.' });
    }

    const concertData = concert.toJSON();
    if (concertData.ticketTypes && concertData.ticketTypes.length > 0) {
      const { Order, OrderItem } = require('../../models');
      for (const tt of concertData.ticketTypes) {
        const stockKey = `concert:${id}:ticket:${tt.id}:stock`;
        let currentStock = await redis.get(stockKey);
        if (currentStock === null) {
          const reservedCount = await OrderItem.sum('quantity', {
            include: [{ model: Order, where: { concertId: id, status: ['PENDING', 'VALIDATING'] }, attributes: [] }],
            where: { ticketTypeId: tt.id }
          }) || 0;
          currentStock = Math.max(0, tt.remainingQuantity - reservedCount);
        } else {
          currentStock = parseInt(currentStock, 10);
        }
        tt.remainingQuantity = currentStock;
      }
    }

    const result = { concert: concertData };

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
  const { title, description, artistIds, venue, address, eventDate, doorsOpen, coverImage, seatMapSvg, seatMapConfig, status, saleStartDate, ticketTypes } = req.body;

  const validationErrors = validateConcertPayload(req.body);
  if (validationErrors.length) {
    return res.status(400).json({ error: 'Concert information is incomplete.', details: validationErrors });
  }

  if (!title || !venue || !eventDate || !saleStartDate) {
    return res.status(400).json({ error: 'Thiếu thông tin bắt buộc: title, venue, eventDate, saleStartDate.' });
  }

  const transaction = await require('../../models').sequelize.transaction();

  try {
    const requestedStatus = adminManagedStatuses.includes(status) ? status : 'DRAFT';
    const nextStatus = isOrganizer(req) ? 'PENDING_REVIEW' : requestedStatus;
    const concert = await Concert.create({
      title,
      description: description || null,
      venue,
      address: address || null,
      eventDate: new Date(eventDate),
      doorsOpen: doorsOpen ? new Date(doorsOpen) : null,
      coverImage: coverImage || null,
      seatMapSvg: seatMapSvg || null,
      seatMapConfig: seatMapConfig || null,
      status: nextStatus,
      saleStartDate: new Date(saleStartDate),
      saleStartDate: new Date(saleStartDate),
      createdBy: req.user.id
    }, { transaction });

    // Link artists
    if (artistIds && artistIds.length > 0) {
      await concert.setArtists(artistIds, { transaction });
    }

    // Create ticket types if provided
    if (ticketTypes && Array.isArray(ticketTypes) && ticketTypes.length > 0) {
      for (const tt of ticketTypes) {
        await TicketType.create({
          concertId: concert.id,
          ...normalizeTicketTypePayload(tt),
          remainingQuantity: Number(tt.totalQuantity)
        }, { transaction });
      }
    }

    await transaction.commit();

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
      include: [
        { model: TicketType, as: 'ticketTypes' },
        { model: require('../../models').Artist, as: 'artists', attributes: ['id', 'name', 'avatar'] }
      ]
    });

    return res.status(201).json({
      message: 'Tạo concert thành công!',
      concert: result
    });
  } catch (err) {
    await transaction.rollback();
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

    if (!(await canManageConcert(req, id))) {
      return res.status(403).json({ error: 'You do not have permission to update this concert.' });
    }

    const allowedFields = ['title', 'description', 'venue', 'address', 'eventDate', 'doorsOpen', 'coverImage', 'seatMapSvg', 'seatMapConfig', 'saleStartDate'];
    if (isAdmin(req)) allowedFields.push('status');

    for (const field of allowedFields) {
      if (updates[field] !== undefined) {
        concert[field] = updates[field];
      }
    }
    if (isOrganizer(req)) {
      concert.status = 'PENDING_REVIEW';
    }
    concert.updatedAt = new Date();
    await concert.save();

    // Update artists
    if (updates.artistIds && Array.isArray(updates.artistIds)) {
      await concert.setArtists(updates.artistIds);
    }

    // Update ticket types if provided
    if (updates.ticketTypes && Array.isArray(updates.ticketTypes)) {
      for (const tt of updates.ticketTypes) {
        if (tt.id) {
          const existing = await TicketType.findOne({ where: { id: tt.id, concertId: id } });
          if (existing) {
            const nextTotal = Number(tt.totalQuantity);
            const sold = Math.max(0, Number(existing.totalQuantity || 0) - Number(existing.remainingQuantity || 0));
            await TicketType.update({
              ...normalizeTicketTypePayload(tt),
              remainingQuantity: Math.max(0, nextTotal - sold)
            }, { where: { id: tt.id, concertId: id } });
          }
        } else {
          await TicketType.create({
            concertId: id,
            ...normalizeTicketTypePayload(tt),
            remainingQuantity: Number(tt.totalQuantity)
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
      include: [
        { model: TicketType, as: 'ticketTypes' },
        { model: require('../../models').Artist, as: 'artists', attributes: ['id', 'name', 'avatar'] }
      ]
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
    if (!(await canManageConcert(req, id))) {
      return res.status(403).json({ error: 'You do not have permission to cancel this concert.' });
    }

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

    if (!(await canCheckConcert(req, id))) {
      return res.status(403).json({ error: 'You do not have permission to view this guest list.' });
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
      attributes: ['id', 'name', 'price', 'totalQuantity', 'remainingQuantity', 'maxPerUser', 'zoneId', 'benefits']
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
