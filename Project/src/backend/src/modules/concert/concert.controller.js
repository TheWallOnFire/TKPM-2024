const { Concert, TicketType, GuestList, User, UserProfile, Order, OrderItem, Ticket, CheckerAssignment } = require('../../models');
const { csvQueue } = require('../../config/queue');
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
  const { sponsorId, ticketTypeId } = req.body;
  const file = req.file;

  if (!file) {
    return res.status(400).json({ error: 'Missing CSV file. Please upload using the field name "csv".' });
  }

  if (!ticketTypeId) {
    return res.status(400).json({ error: 'Missing ticketTypeId. Vui lòng chọn loại vé (ví dụ VIP) cho danh sách này.' });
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
      sponsorId: sponsorId || null,
      ticketTypeId: ticketTypeId,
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
    const crypto = require('crypto');
    const defaultTicketType = await TicketType.findOne({ where: { concertId }, order: [['price', 'DESC']] });

    if (!defaultTicketType) {
      return res.status(400).json({ error: 'Concert must have at least one ticket type before importing guests.' });
    }

    for (const [index, guest] of guests.entries()) {
      if (!guest.guestName || !guest.guestEmail) {
        errors.push(`Row ${index + 1}: Thiếu tên hoặc email`);
        continue;
      }

      try {
        const normEmail = guest.guestEmail.toLowerCase().trim();

        // Find or create User + UserProfile
        let user = await User.findOne({ where: { email: normEmail } });
        if (!user) {
          user = await User.create({
            email: normEmail,
            passwordHash: 'none',
            role: 'AUDIENCE',
            status: 'ACTIVE'
          });
          await UserProfile.create({
            userId: user.id,
            fullName: guest.guestName
          });
        }

        const ticketTypeId = guest.ticketTypeId || defaultTicketType.id;

        // Check duplicate by guest email & concert through imported guest tickets
        const existing = await Ticket.findOne({
          where: {
            guestEmail: normEmail,
            guestListId: { [Op.not]: null }
          },
          include: [{
            model: GuestList,
            as: 'guestList',
            where: { concertId },
            attributes: ['id']
          }]
        });

        if (existing) {
          duplicateCount++;
          continue;
        }

        const guestList = await GuestList.create({
          concertId,
          guestName: guest.guestName,
          guestEmail: normEmail,
          guestPhone: guest.guestPhone || null,
          sponsorName: guest.sponsorName || null,
          zone: guest.zone || null,
          totalQuota: 1,
          importedCount: 1,
          csvBatchId: batchId,
          status: 'PENDING',
        });

        await Ticket.create({
          ticketTypeId,
          guestListId: guestList.id,
          guestName: guest.guestName,
          guestEmail: normEmail,
          guestPhone: guest.guestPhone || null,
          qrCode: crypto.randomUUID(),
          status: 'UNUSED'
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
        { venues: { name: { contains: search, mode: 'insensitive' } } },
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

    // 2. Genres (using relation overlap)
    if (genres) {
      const genreArray = genres.split(',').map(g => g.trim());
      whereClause.concert_genres = {
        some: {
          genres: {
            name: { in: genreArray }
          }
        }
      };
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
          break;
        case 'SOLD_OUT':
          // Ignored in 3NF to avoid complex joins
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
      whereClause.venues = { name: { contains: location, mode: 'insensitive' } };
    }

    // 7. Price
    // Ignored in 3NF to avoid complex joins

    // 8. Tickets Available
    // Ignored in 3NF

    // 9. Sorting
    const orderByClause = [];
    const validSortFields = ['event_date', 'title', 'createdAt'];
    const mappedSortBy = sortBy === 'eventDate' ? 'event_date' : sortBy;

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
          venues: true,
          concert_genres: {
            include: { genres: true }
          },
          ticket_types: {
            select: { id: true, name: true, price: true, total_quantity: true, zone_id: true, benefits: true }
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
    const formattedRows = rows.map(r => {
      const totalTickets = r.ticket_types.reduce((acc, tt) => acc + tt.total_quantity, 0);
      return {
        id: r.id,
        title: r.title,
        description: r.description,
        artists: r.concert_artists?.map(ca => ca.artists) || [],
        genres: r.concert_genres?.map(cg => cg.genres?.name).filter(Boolean) || [],
        venue: r.venues?.name,
        address: r.venues?.address,
        eventDate: r.event_date,
        doorsOpen: r.doors_open,
        endTime: r.end_time,
        saleStartDate: r.sale_start_date,
        saleEndDate: r.sale_end_date,
        minPrice: r.ticket_types.length ? Math.min(...r.ticket_types.map(t => Number(t.price))) : 0,
        maxPrice: r.ticket_types.length ? Math.max(...r.ticket_types.map(t => Number(t.price))) : 0,
        totalTickets: totalTickets,
        availableTickets: totalTickets, // Mocked for now
        coverImage: r.cover_image,
        venueMap: r.seat_map_svg,
        seatMapConfig: r.seat_map_config,
        status: r.status,
        ticketTypes: r.ticket_types.map(tt => ({
          id: tt.id,
          name: tt.name,
          price: tt.price,
          totalQuantity: tt.total_quantity,
          remainingQuantity: tt.total_quantity, // Mocked for now
          zoneId: tt.zone_id,
          benefits: tt.benefits
        }))
      };
    });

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
          model: require('../../models').Venue,
          as: 'venue'
        },
        {
          model: require('../../models').Genre,
          as: 'genres',
          through: { attributes: [] }
        },
        {
          model: TicketType,
          as: 'ticketTypes',
          attributes: ['id', 'name', 'price', 'totalQuantity', 'maxPerUser', 'saleStart', 'saleEnd', 'zoneId', 'benefits']
        },
        {
          model: User,
          as: 'creator',
          attributes: ['id', 'email'],
          include: [{ model: require('../../models').UserProfile, as: 'profile', attributes: ['fullName'] }]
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
    // Map genres and creator info for backwards compatibility
    if (concertData.genres) {
      concertData.genres = concertData.genres.map(g => g.name);
    }
    if (concertData.creator && concertData.creator.profile) {
      concertData.creator.fullName = concertData.creator.profile.fullName;
      delete concertData.creator.profile;
    }
    // Map venue
    if (concertData.venue) {
      concertData.address = concertData.venue.address;
      concertData.venue = concertData.venue.name;
    }

    if (concertData.ticketTypes && concertData.ticketTypes.length > 0) {
      const { Order, OrderItem } = require('../../models');
      for (const tt of concertData.ticketTypes) {
        const stockKey = `concert:${id}:ticket:${tt.id}:stock`;
        let currentStock = await redis.get(stockKey);
        if (currentStock === null) {
          const reservedCount = await OrderItem.sum('quantity', {
            include: [{ model: Order, where: { concertId: id, status: ['PENDING', 'VALIDATING', 'SUCCESS'] }, attributes: [] }],
            where: { ticketTypeId: tt.id }
          }) || 0;
          currentStock = Math.max(0, tt.totalQuantity - reservedCount);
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
  const { title, description, artistIds, venue, address, eventDate, doorsOpen, endTime, coverImage, seatMapSvg, seatMapConfig, status, saleStartDate, saleEndDate, ticketTypes } = req.body;
  const requestedStatus = adminManagedStatuses.includes(status) ? status : 'DRAFT';
  const isDraft = requestedStatus === 'DRAFT';

  const validationErrors = isDraft ? [] : validateConcertPayload(req.body);
  if (validationErrors.length) {
    return res.status(400).json({ error: 'Concert information is incomplete.', details: validationErrors });
  }

  if (!title) {
    return res.status(400).json({ error: 'title is required.' });
  }

  if (!isDraft && (!venue || !eventDate || !saleStartDate)) {
    return res.status(400).json({ error: 'Thiếu thông tin bắt buộc: title, venue, eventDate, saleStartDate.' });
  }

  const transaction = await require('../../models').sequelize.transaction();

  try {
    const draftEventDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    const draftSaleStartDate = new Date();
    const venueName = venue || 'Draft venue';
    const venueAddress = address || 'Draft address';
    let venueRecord = await require('../../models').Venue.findOne({ where: { name: venueName } });
    if (!venueRecord) {
      venueRecord = await require('../../models').Venue.create({ name: venueName, address: venueAddress }, { transaction });
    }

    const nextStatus = isOrganizer(req) ? 'PENDING_REVIEW' : requestedStatus;
    const concert = await Concert.create({
      title,
      description: description || null,
      venueId: venueRecord.id,
      eventDate: eventDate ? new Date(eventDate) : draftEventDate,
      doorsOpen: doorsOpen ? new Date(doorsOpen) : null,
      endTime: endTime ? new Date(endTime) : null,
      coverImage: coverImage || null,
      seatMapSvg: seatMapSvg || null,
      seatMapConfig: seatMapConfig || null,
      status: nextStatus,
      saleStartDate: saleStartDate ? new Date(saleStartDate) : draftSaleStartDate,
      saleEndDate: saleEndDate ? new Date(saleEndDate) : null,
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
          ...normalizeTicketTypePayload(tt)
        }, { transaction });
      }
    }

    await transaction.commit();

    if (concert.status === 'PUBLISHED') {
      const allTicketTypes = await TicketType.findAll({ where: { concertId: concert.id } });
      for (const tt of allTicketTypes) {
        const redisKey = `concert:${concert.id}:ticket:${tt.id}:stock`;
        await redis.set(redisKey, tt.totalQuantity);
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

    const allowedFields = ['title', 'description', 'eventDate', 'doorsOpen', 'endTime', 'coverImage', 'seatMapSvg', 'seatMapConfig', 'saleStartDate', 'saleEndDate'];
    if (isAdmin(req)) allowedFields.push('status');

    if (updates.venue) {
      let venueRecord = await require('../../models').Venue.findOne({ where: { name: updates.venue } });
      if (!venueRecord) {
        venueRecord = await require('../../models').Venue.create({ name: updates.venue, address: updates.address || 'No address' });
      } else if (updates.address !== undefined) {
        venueRecord.address = updates.address;
        venueRecord.updatedAt = new Date();
        await venueRecord.save();
      }
      concert.venueId = venueRecord.id;
    }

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
      const incomingTicketTypeIds = updates.ticketTypes.map(tt => tt.id).filter(Boolean);
      const existingTicketTypes = await TicketType.findAll({ where: { concertId: id }, attributes: ['id'] });

      for (const existing of existingTicketTypes) {
        if (!incomingTicketTypeIds.includes(existing.id)) {
          const orderItemCount = await OrderItem.count({ where: { ticketTypeId: existing.id } });
          if (orderItemCount === 0) {
            await TicketType.destroy({ where: { id: existing.id, concertId: id } });
            await redis.del(`concert:${id}:ticket:${existing.id}:stock`);
          }
        }
      }

      for (const tt of updates.ticketTypes) {
        if (tt.id) {
          const existing = await TicketType.findOne({ where: { id: tt.id, concertId: id } });
          if (existing) {
            await TicketType.update({
              ...normalizeTicketTypePayload(tt)
            }, { where: { id: tt.id, concertId: id } });
          }
        } else {
          await TicketType.create({
            concertId: id,
            ...normalizeTicketTypePayload(tt)
          });
        }
      }
    }

    if (concert.status === 'PUBLISHED') {
      const allTicketTypes = await TicketType.findAll({ where: { concertId: concert.id } });
      for (const tt of allTicketTypes) {
        const redisKey = `concert:${concert.id}:ticket:${tt.id}:stock`;
        const reservedCount = await OrderItem.sum('quantity', {
          include: [{ model: Order, where: { concertId: concert.id, status: ['PENDING', 'VALIDATING', 'SUCCESS', 'PAID'] }, attributes: [] }],
          where: { ticketTypeId: tt.id }
        }) || 0;
        await redis.set(redisKey, Math.max(0, tt.totalQuantity - reservedCount));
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

    const { count, rows } = await Ticket.findAndCountAll({
      where: { guestListId: { [Op.not]: null } },
      include: [
        {
          model: GuestList,
          as: 'guestList',
          where: { concertId: id },
          attributes: ['id', 'concertId', 'status'],
          include: [{ model: require('../../models').Sponsor, as: 'sponsor', attributes: ['name'] }]
        },
        { model: TicketType, attributes: ['id', 'name', 'zoneId'] }
      ],
      order: [['createdAt', 'DESC']],
      limit,
      offset
    });

    if (rows.length === 0) {
      const legacyGuests = await GuestList.findAndCountAll({
        where: { concertId: id },
        include: [{ model: require('../../models').Sponsor, as: 'sponsor', attributes: ['name'] }],
        order: [['createdAt', 'DESC']],
        limit,
        offset
      });

      return res.json({
        guests: legacyGuests.rows.map(guest => ({
          id: guest.id,
          guestListId: guest.id,
          qrCode: null,
          guestName: guest.guestName || 'N/A',
          guestEmail: guest.guestEmail || null,
          guestPhone: guest.guestPhone || null,
          sponsorName: guest.sponsor?.name || guest.sponsorName || null,
          zone: guest.zone || null,
          status: guest.status === 'CHECKED_IN' ? 'CHECKED_IN' : 'PENDING',
          ticketStatus: null,
          checkedInAt: null,
          createdAt: guest.createdAt
        })),
        pagination: {
          total: legacyGuests.count,
          page,
          limit,
          totalPages: Math.ceil(legacyGuests.count / limit)
        }
      });
    }

    // Flatten for frontend compatibility
    const formattedGuests = rows.map(ticket => ({
      id: ticket.id,
      ticketId: ticket.id,
      guestListId: ticket.guestListId,
      qrCode: ticket.qrCode,
      guestName: ticket.guestName || 'N/A',
      guestEmail: ticket.guestEmail || null,
      guestPhone: ticket.guestPhone || null,
      sponsorName: ticket.guestList?.sponsor?.name || null,
      zone: ticket.TicketType?.name || ticket.TicketType?.zoneId || null,
      status: ticket.status === 'USED' ? 'CHECKED_IN' : 'PENDING',
      ticketStatus: ticket.status,
      checkedInAt: ticket.checkedInAt || null,
      createdAt: ticket.createdAt
    }));

    return res.json({
      guests: formattedGuests,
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
      attributes: ['id', 'name', 'price', 'totalQuantity', 'maxPerUser', 'zoneId', 'benefits']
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
        remainingQuantity: stock !== null ? parseInt(stock) : tt.totalQuantity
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
