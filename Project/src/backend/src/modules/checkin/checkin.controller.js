const { Ticket, GuestList, CheckInSync, TicketType, Order, Concert, User, CheckerAssignment, sequelize } = require('../../models');
const { Op } = require('sequelize');

const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const paidStatuses = ['PAID', 'COMPLETED'];

function paidOrderWhere(concertId) {
  return {
    concertId,
    status: { [Op.in]: paidStatuses }
  };
}

function toNumber(value) {
  return Number(value || 0);
}

async function getAllowedConcertIds(req) {
  if (req.user?.role === 'ADMIN') return null;
  const assignments = await CheckerAssignment.findAll({
    where: { checkerId: req.user.id },
    attributes: ['concertId'],
    raw: true
  });
  return assignments.map(assignment => assignment.concertId);
}

async function canCheckConcert(req, concertId) {
  if (req.user?.role === 'ADMIN') return true;
  const count = await CheckerAssignment.count({ where: { checkerId: req.user.id, concertId } });
  return count > 0;
}

async function buildConcertCheckinSummary(concert) {
  const totalTickets = await Ticket.count({
    include: [{ model: Order, where: paidOrderWhere(concert.id), attributes: [] }]
  });
  const checkedInTickets = await Ticket.count({
    where: { status: 'USED' },
    include: [{ model: Order, where: paidOrderWhere(concert.id), attributes: [] }]
  });
  const totalGuests = await GuestList.count({ where: { concertId: concert.id } });
  const checkedInGuests = await GuestList.count({ where: { concertId: concert.id, status: 'CHECKED_IN' } });

  return {
    id: concert.id,
    title: concert.title,
    venue: concert.venue,
    eventDate: concert.eventDate,
    status: concert.status,
    totalTickets,
    checkedInTickets,
    totalGuests,
    checkedInGuests,
    checkedInTotal: checkedInTickets + checkedInGuests,
    totalEntries: totalTickets + totalGuests,
    progress: totalTickets + totalGuests > 0
      ? Math.round(((checkedInTickets + checkedInGuests) / (totalTickets + totalGuests)) * 100)
      : 0
  };
}

/**
 * GET /api/checkin/events
 */
exports.listCheckinEvents = async (req, res) => {
  try {
    const allowedConcertIds = await getAllowedConcertIds(req);
    const concertWhere = { status: { [Op.in]: ['PUBLISHED', 'DRAFT'] } };
    if (Array.isArray(allowedConcertIds)) {
      concertWhere.id = { [Op.in]: allowedConcertIds.length ? allowedConcertIds : [null] };
    }
    const concerts = await Concert.findAll({
      where: concertWhere,
      order: [['eventDate', 'ASC']]
    });
    const events = await Promise.all(concerts.map(buildConcertCheckinSummary));
    return res.json({ events });
  } catch (err) {
    console.error('[CheckIn] Events error:', err);
    return res.status(500).json({ error: 'Server error while loading check-in events.' });
  }
};

/**
 * POST /api/checkin/verify
 */
exports.verifyCheckin = async (req, res) => {
  const { qrCode, guestId, deviceId } = req.body;
  const checkerId = req.user.id;

  if (!qrCode && !guestId) {
    return res.status(400).json({ error: 'qrCode or guestId is required for check-in.' });
  }

  const transaction = await sequelize.transaction();

  try {
    if (qrCode) {
      const ticket = await Ticket.findOne({
        where: { qrCode },
        include: [
          { model: TicketType, attributes: ['name', 'zoneId'] },
          {
            model: Order,
            attributes: ['concertId', 'status'],
            include: [{ model: Concert, attributes: ['title', 'venue'] }]
          }
        ],
        transaction
      });

      if (!ticket) {
        await transaction.rollback();
        return res.status(404).json({ error: 'Invalid QR code. Ticket not found.' });
      }

      if (ticket.Order && !paidStatuses.includes(ticket.Order.status)) {
        await transaction.rollback();
        return res.status(400).json({ error: 'The order for this ticket is not paid.' });
      }

      if (!(await canCheckConcert(req, ticket.Order.concertId))) {
        await transaction.rollback();
        return res.status(403).json({ error: 'You are not assigned to check in this concert.' });
      }

      if (ticket.status === 'USED') {
        await transaction.rollback();
        return res.status(409).json({
          error: 'Ticket was already checked in.',
          checkedInAt: ticket.checkedInAt,
          zone: ticket.TicketType ? ticket.TicketType.zoneId : null
        });
      }

      if (ticket.status === 'CANCELLED') {
        await transaction.rollback();
        return res.status(400).json({ error: 'Ticket has been cancelled.' });
      }

      ticket.status = 'USED';
      ticket.checkedInAt = new Date();
      ticket.checkedInBy = checkerId;
      await ticket.save({ transaction });

      await CheckInSync.create({
        ticketId: ticket.id,
        checkerId,
        checkedAt: ticket.checkedInAt,
        syncedAt: new Date(),
        deviceId: deviceId || null,
        isSynced: true
      }, { transaction });

      await transaction.commit();

      const io = req.app.get('io');
      if (io && ticket.Order) {
        io.to(`concert:${ticket.Order.concertId}`).emit('checkinUpdate', {
          concertId: ticket.Order.concertId,
          ticketId: ticket.id,
          zone: ticket.TicketType ? ticket.TicketType.zoneId : null,
          checkedInAt: ticket.checkedInAt
        });
      }

      return res.json({
        success: true,
        message: 'Check-in successful.',
        ticket: {
          id: ticket.id,
          qrCode: ticket.qrCode,
          zone: ticket.TicketType ? ticket.TicketType.name : null,
          zoneId: ticket.TicketType ? ticket.TicketType.zoneId : null,
          concert: ticket.Order && ticket.Order.Concert ? ticket.Order.Concert.title : null,
          checkedInAt: ticket.checkedInAt
        }
      });
    }

    const guest = await GuestList.findByPk(guestId, {
      include: [{ model: Concert, attributes: ['id', 'title', 'venue'] }],
      transaction
    });

    if (!guest) {
      await transaction.rollback();
      return res.status(404).json({ error: 'Guest not found.' });
    }

    if (!(await canCheckConcert(req, guest.concertId))) {
      await transaction.rollback();
      return res.status(403).json({ error: 'You are not assigned to check in this concert.' });
    }

    if (guest.status === 'CHECKED_IN') {
      await transaction.rollback();
      return res.status(409).json({
        error: 'Guest was already checked in.',
        guestName: guest.guestName
      });
    }

    guest.status = 'CHECKED_IN';
    await guest.save({ transaction });

    await CheckInSync.create({
      guestId: guest.id,
      checkerId,
      checkedAt: new Date(),
      syncedAt: new Date(),
      deviceId: deviceId || null,
      isSynced: true
    }, { transaction });

    await transaction.commit();

    return res.json({
      success: true,
      message: `Guest "${guest.guestName}" checked in successfully.`,
      guest: {
        id: guest.id,
        name: guest.guestName,
        zone: guest.zone,
        sponsor: guest.sponsorName,
        concert: guest.Concert ? guest.Concert.title : null
      }
    });
  } catch (err) {
    if (transaction.finished !== 'commit' && transaction.finished !== 'rollback') {
      await transaction.rollback();
    }
    console.error('[CheckIn] Verify error:', err);
    return res.status(500).json({ error: 'Server error while checking in.' });
  }
};

/**
 * POST /api/checkin/sync
 */
exports.syncOfflineCheckins = async (req, res) => {
  const { records } = req.body;
  const checkerId = req.user.id;

  if (!records || !Array.isArray(records) || records.length === 0) {
    return res.status(400).json({ error: 'records array is required.' });
  }

  const results = [];

  for (const record of records) {
    const { qrCode, guestId, checkedAt, deviceId } = record;
    const transaction = await sequelize.transaction();

    try {
      if (qrCode) {
        const ticket = await Ticket.findOne({
          where: { qrCode },
          include: [{ model: Order, attributes: ['concertId', 'status'] }],
          transaction
        });

        if (!ticket) {
          await transaction.rollback();
          results.push({ qrCode, status: 'ERROR', message: 'Ticket not found.' });
          continue;
        }

        if (ticket.Order && !paidStatuses.includes(ticket.Order.status)) {
          await transaction.rollback();
          results.push({ qrCode, status: 'ERROR', message: 'Order is not paid.' });
          continue;
        }

        if (!(await canCheckConcert(req, ticket.Order.concertId))) {
          await transaction.rollback();
          results.push({ qrCode, status: 'ERROR', message: 'Checker is not assigned to this concert.' });
          continue;
        }

        if (ticket.status === 'USED') {
          await transaction.rollback();
          results.push({ qrCode, status: 'ALREADY_CHECKED_IN', message: 'Ticket was already checked in.' });
          continue;
        }

        ticket.status = 'USED';
        ticket.checkedInAt = checkedAt ? new Date(checkedAt) : new Date();
        ticket.checkedInBy = checkerId;
        await ticket.save({ transaction });

        await CheckInSync.create({
          ticketId: ticket.id,
          checkerId,
          checkedAt: ticket.checkedInAt,
          syncedAt: new Date(),
          deviceId: deviceId || null,
          isSynced: true
        }, { transaction });

        await transaction.commit();
        results.push({ qrCode, status: 'SUCCESS', ticketId: ticket.id });
      } else if (guestId) {
        const guest = await GuestList.findByPk(guestId, { transaction });

        if (!guest) {
          await transaction.rollback();
          results.push({ guestId, status: 'ERROR', message: 'Guest not found.' });
          continue;
        }

        if (!(await canCheckConcert(req, guest.concertId))) {
          await transaction.rollback();
          results.push({ guestId, status: 'ERROR', message: 'Checker is not assigned to this concert.' });
          continue;
        }

        if (guest.status === 'CHECKED_IN') {
          await transaction.rollback();
          results.push({ guestId, status: 'ALREADY_CHECKED_IN', message: 'Guest was already checked in.' });
          continue;
        }

        guest.status = 'CHECKED_IN';
        await guest.save({ transaction });

        await CheckInSync.create({
          guestId: guest.id,
          checkerId,
          checkedAt: checkedAt ? new Date(checkedAt) : new Date(),
          syncedAt: new Date(),
          deviceId: deviceId || null,
          isSynced: true
        }, { transaction });

        await transaction.commit();
        results.push({ guestId, status: 'SUCCESS' });
      } else {
        await transaction.rollback();
        results.push({ status: 'ERROR', message: 'Record must include qrCode or guestId.' });
      }
    } catch (err) {
      if (transaction.finished !== 'commit' && transaction.finished !== 'rollback') {
        await transaction.rollback();
      }
      results.push({ qrCode: qrCode || guestId, status: 'ERROR', message: err.message });
    }
  }

  const successCount = results.filter(r => r.status === 'SUCCESS').length;
  const errorCount = results.filter(r => r.status === 'ERROR').length;
  const alreadyCount = results.filter(r => r.status === 'ALREADY_CHECKED_IN').length;

  return res.json({
    message: `Sync complete: ${successCount} successful, ${alreadyCount} already checked in, ${errorCount} errors.`,
    summary: { total: records.length, success: successCount, alreadyCheckedIn: alreadyCount, errors: errorCount },
    results
  });
};

/**
 * GET /api/checkin/stats/:concertId
 */
exports.getCheckinStats = async (req, res) => {
  const { concertId } = req.params;

  if (!uuidRegex.test(concertId)) {
    return res.status(400).json({ error: 'Invalid concert id.' });
  }

  try {
    const concert = await Concert.findByPk(concertId);
    if (!concert) {
      return res.status(404).json({ error: 'Concert not found.' });
    }
    if (!(await canCheckConcert(req, concertId))) {
      return res.status(403).json({ error: 'You are not assigned to this concert.' });
    }

    const totalTickets = await Ticket.count({
      include: [{ model: Order, where: paidOrderWhere(concertId), attributes: [] }]
    });

    const checkedInTickets = await Ticket.count({
      where: { status: 'USED' },
      include: [{ model: Order, where: paidOrderWhere(concertId), attributes: [] }]
    });

    const zoneStats = await Ticket.findAll({
      attributes: [
        [sequelize.col('TicketType.zone_id'), 'zoneId'],
        [sequelize.fn('COUNT', sequelize.col('Ticket.id')), 'total'],
        [sequelize.fn('SUM', sequelize.literal("CASE WHEN \"Ticket\".\"status\" = 'USED' THEN 1 ELSE 0 END")), 'checkedIn']
      ],
      include: [
        {
          model: TicketType,
          attributes: [],
          where: { concertId }
        },
        {
          model: Order,
          where: paidOrderWhere(concertId),
          attributes: []
        }
      ],
      group: ['TicketType.zone_id'],
      raw: true
    });

    const totalGuests = await GuestList.count({ where: { concertId } });
    const checkedInGuests = await GuestList.count({ where: { concertId, status: 'CHECKED_IN' } });

    return res.json({
      concert: { id: concert.id, title: concert.title },
      tickets: {
        total: totalTickets,
        checkedIn: checkedInTickets,
        remaining: totalTickets - checkedInTickets,
        percentage: totalTickets > 0 ? Math.round((checkedInTickets / totalTickets) * 100) : 0
      },
      guests: {
        total: totalGuests,
        checkedIn: checkedInGuests,
        remaining: totalGuests - checkedInGuests
      },
      zones: zoneStats.map(zone => ({
        zoneId: zone.zoneId,
        total: toNumber(zone.total),
        checkedIn: toNumber(zone.checkedIn)
      }))
    });
  } catch (err) {
    console.error('[CheckIn] Stats error:', err);
    return res.status(500).json({ error: 'Server error while loading check-in stats.' });
  }
};

/**
 * GET /api/checkin/recent
 */
exports.getRecentScans = async (req, res) => {
  const { concertId } = req.query;

  if (concertId && !uuidRegex.test(concertId)) {
    return res.status(400).json({ error: 'Invalid concert id.' });
  }

  try {
    if (concertId && !(await canCheckConcert(req, concertId))) {
      return res.status(403).json({ error: 'You are not assigned to this concert.' });
    }
    const allowedConcertIds = await getAllowedConcertIds(req);
    const records = await CheckInSync.findAll({
      include: [
        {
          model: Ticket,
          include: [
            { model: TicketType, attributes: ['name', 'zoneId'] },
            { model: Order, include: [{ model: Concert, attributes: ['id', 'title'] }] }
          ]
        },
        { model: GuestList, include: [{ model: Concert, attributes: ['id', 'title'] }] },
        { model: User, as: 'checker', attributes: ['id', 'fullName', 'email'] }
      ],
      order: [['checkedAt', 'DESC']],
      limit: 50
    });

    const scans = records
      .filter(record => {
        if (Array.isArray(allowedConcertIds)) {
          const ticketConcertId = record.Ticket?.Order?.Concert?.id;
          const guestConcertId = record.GuestList?.Concert?.id;
          if (!allowedConcertIds.includes(ticketConcertId) && !allowedConcertIds.includes(guestConcertId)) return false;
        }
        if (!concertId) return true;
        const ticketConcertId = record.Ticket?.Order?.Concert?.id;
        const guestConcertId = record.GuestList?.Concert?.id;
        return ticketConcertId === concertId || guestConcertId === concertId;
      })
      .slice(0, 20)
      .map(record => ({
        id: record.id,
        checkedAt: record.checkedAt,
        deviceId: record.deviceId,
        isSynced: record.isSynced,
        checker: record.checker ? {
          id: record.checker.id,
          name: record.checker.fullName,
          email: record.checker.email
        } : null,
        type: record.ticketId ? 'TICKET' : 'GUEST',
        code: record.Ticket?.qrCode || record.GuestList?.id,
        label: record.Ticket?.TicketType?.name || record.GuestList?.guestName,
        zone: record.Ticket?.TicketType?.zoneId || record.GuestList?.zone,
        concert: record.Ticket?.Order?.Concert || record.GuestList?.Concert || null,
        status: 'SUCCESS'
      }));

    return res.json({ scans });
  } catch (err) {
    console.error('[CheckIn] Recent scans error:', err);
    return res.status(500).json({ error: 'Server error while loading recent scans.' });
  }
};

/**
 * GET /api/checkin/offline-bundle/:concertId
 */
exports.getOfflineBundle = async (req, res) => {
  const { concertId } = req.params;

  if (!uuidRegex.test(concertId)) {
    return res.status(400).json({ error: 'Invalid concert id.' });
  }

  try {
    const concert = await Concert.findByPk(concertId, {
      attributes: ['id', 'title', 'venue', 'eventDate']
    });
    if (!concert) {
      return res.status(404).json({ error: 'Concert not found.' });
    }
    if (!(await canCheckConcert(req, concertId))) {
      return res.status(403).json({ error: 'You are not assigned to this concert.' });
    }

    const tickets = await Ticket.findAll({
      where: { status: { [Op.in]: ['UNUSED', 'USED'] } },
      include: [
        { model: TicketType, where: { concertId }, attributes: ['id', 'name', 'zoneId'] },
        { model: Order, where: paidOrderWhere(concertId), attributes: ['id', 'status'] }
      ],
      attributes: ['id', 'qrCode', 'status', 'checkedInAt']
    });
    const guests = await GuestList.findAll({
      where: { concertId },
      attributes: ['id', 'guestName', 'guestEmail', 'sponsorName', 'zone', 'status']
    });

    return res.json({
      concert,
      generatedAt: new Date(),
      tickets,
      guests
    });
  } catch (err) {
    console.error('[CheckIn] Offline bundle error:', err);
    return res.status(500).json({ error: 'Server error while loading offline bundle.' });
  }
};
