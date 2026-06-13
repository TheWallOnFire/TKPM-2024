const { Ticket, GuestList, CheckInSync, TicketType, Order, Concert, User, UserProfile, Venue, CheckerAssignment, sequelize } = require('../../models');
const { Op } = require('sequelize');

const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const paidStatuses = ['PAID', 'COMPLETED', 'SUCCESS'];
const checkableTicketStatuses = ['UNUSED', 'VALID'];

function paidOrderWhere(concertId) {
  return {
    concertId,
    status: { [Op.in]: paidStatuses }
  };
}

function getTicketConcertId(ticket) {
  return ticket.Order?.concertId || ticket.guestList?.concertId || ticket.GuestList?.concertId || ticket.TicketType?.concertId || null;
}

function isGuestTicket(ticket) {
  return Boolean(ticket.guestListId || ticket.guestList || ticket.GuestList);
}

function getGuestTicketStatus(ticket) {
  return ticket.status === 'USED' ? 'CHECKED_IN' : 'PENDING';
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
  let totalGuests = await Ticket.count({
    where: { guestListId: { [Op.not]: null } },
    include: [{ model: GuestList, as: 'guestList', where: { concertId: concert.id }, attributes: [] }]
  });
  let checkedInGuests = await Ticket.count({
    where: { guestListId: { [Op.not]: null }, status: 'USED' },
    include: [{ model: GuestList, as: 'guestList', where: { concertId: concert.id }, attributes: [] }]
  });
  if (totalGuests === 0) {
    totalGuests = await GuestList.count({ where: { concertId: concert.id } });
    checkedInGuests = await GuestList.count({ where: { concertId: concert.id, status: 'CHECKED_IN' } });
  }

  return {
    id: concert.id,
    title: concert.title,
    venue: concert.venue?.name || null,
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
      include: [{ model: Venue, as: 'venue' }],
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
  const { qrCode, guestId, deviceId, concertId } = req.body;
  const checkerId = req.user.id;

  if (!qrCode && !guestId) {
    return res.status(400).json({ error: 'qrCode or guestId is required for check-in.' });
  }

  const transaction = await sequelize.transaction();

  try {
    if (qrCode) {
      console.log('Verifying QR Code:', qrCode);
      const ticket = await Ticket.findOne({
        where: { [Op.or]: [{ qrCode }, { id: qrCode }] },
        include: [
          { model: TicketType, attributes: ['name', 'zoneId', 'concertId'] },
          {
            model: Order,
            required: false,
            attributes: ['concertId', 'status'],
            include: [{ model: Concert, attributes: ['title'] }]
          },
          {
            model: GuestList,
            as: 'guestList',
            attributes: ['id', 'concertId'],
            include: [{ model: Concert, attributes: ['title'] }]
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

      const ticketConcertId = getTicketConcertId(ticket);
      if (!ticketConcertId) {
        await transaction.rollback();
        return res.status(400).json({ error: 'Ticket is not linked to a concert.' });
      }

      if (!ticket.Order && !isGuestTicket(ticket)) {
        await transaction.rollback();
        return res.status(400).json({ error: 'The order for this ticket is not paid.' });
      }

      if (!(await canCheckConcert(req, ticketConcertId))) {
        await transaction.rollback();
        return res.status(403).json({ error: 'You are not assigned to check in this concert.' });
      }

      if (concertId && ticketConcertId !== concertId) {
        await transaction.rollback();
        return res.status(400).json({ error: 'Vé này không hợp lệ cho sự kiện hiện tại.' });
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

      const checkedInAt = new Date();
      const [updatedCount] = await Ticket.update({
        status: 'USED',
        checkedInAt,
        checkedInBy: checkerId
      }, {
        where: { id: ticket.id, status: { [Op.in]: checkableTicketStatuses } },
        transaction
      });

      if (updatedCount === 0) {
        await transaction.rollback();
        return res.status(409).json({
          error: 'Ticket was already checked in (Race condition prevented).',
          checkedInAt: ticket.checkedInAt,
          zone: ticket.TicketType ? ticket.TicketType.zoneId : null
        });
      }

      ticket.status = 'USED'; // for local reference
      ticket.checkedInAt = checkedInAt;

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
      if (io) {
        io.to(`concert:${ticketConcertId}`).emit('checkinUpdate', {
          concertId: ticketConcertId,
          ticketId: ticket.id,
          zone: ticket.TicketType ? ticket.TicketType.zoneId : null,
          checkedInAt: ticket.checkedInAt
        });
        io.to(`ticket_room_${ticket.id}`).emit('ticket_status_changed', {
          ticketId: ticket.id,
          status: 'USED'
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
          concert: ticket.Order?.Concert?.title || ticket.guestList?.Concert?.title || null,
          checkedInAt: ticket.checkedInAt
        }
      });
    }

    const guest = await GuestList.findByPk(guestId, {
      include: [
        { model: Concert, attributes: ['id', 'title'] },
        { model: User, include: [{ model: require('../../models').UserProfile, as: 'profile' }] }
      ],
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

    if (concertId && guest.concertId !== concertId) {
      await transaction.rollback();
      return res.status(400).json({ error: 'Khách mời không thuộc sự kiện hiện tại.' });
    }

    const guestFullName = guest.User?.profile?.fullName || 'Unknown Guest';

    if (guest.status === 'CHECKED_IN') {
      await transaction.rollback();
      return res.status(409).json({
        error: 'Guest was already checked in.',
        guestName: guestFullName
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
      message: `Guest "${guestFullName}" checked in successfully.`,
      guest: {
        id: guest.id,
        name: guestFullName,
        zone: '', // Not in 3NF GuestList anymore unless joined with TicketType
        sponsor: '', // Not in 3NF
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
          where: { [Op.or]: [{ qrCode }, { id: qrCode }] },
          include: [
            { model: Order, attributes: ['concertId', 'status'] },
            { model: TicketType, attributes: ['concertId'] },
            { model: GuestList, as: 'guestList', attributes: ['id', 'concertId'] }
          ],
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

        const ticketConcertId = getTicketConcertId(ticket);
        if (!ticketConcertId) {
          await transaction.rollback();
          results.push({ qrCode, status: 'ERROR', message: 'Ticket is not linked to a concert.' });
          continue;
        }

        if (!ticket.Order && !isGuestTicket(ticket)) {
          await transaction.rollback();
          results.push({ qrCode, status: 'ERROR', message: 'Order is not paid.' });
          continue;
        }

        if (!(await canCheckConcert(req, ticketConcertId))) {
          await transaction.rollback();
          results.push({ qrCode, status: 'ERROR', message: 'Checker is not assigned to this concert.' });
          continue;
        }

        if (ticket.status === 'USED') {
          await transaction.rollback();
          results.push({ qrCode, status: 'ALREADY_CHECKED_IN', message: 'Ticket was already checked in.' });
          continue;
        }

        const checkedInAtDate = checkedAt ? new Date(checkedAt) : new Date();
        const [updatedCount] = await Ticket.update({
          status: 'USED',
          checkedInAt: checkedInAtDate,
          checkedInBy: checkerId
        }, {
          where: { id: ticket.id, status: { [Op.in]: checkableTicketStatuses } },
          transaction
        });

        if (updatedCount === 0) {
          await transaction.rollback();
          results.push({ qrCode, status: 'ALREADY_CHECKED_IN', message: 'Ticket was already checked in (Race condition prevented).' });
          continue;
        }

        ticket.status = 'USED';
        ticket.checkedInAt = checkedInAtDate;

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

    let totalGuests = await Ticket.count({
      where: { guestListId: { [Op.not]: null } },
      include: [{ model: GuestList, as: 'guestList', where: { concertId }, attributes: [] }]
    });
    let checkedInGuests = await Ticket.count({
      where: { guestListId: { [Op.not]: null }, status: 'USED' },
      include: [{ model: GuestList, as: 'guestList', where: { concertId }, attributes: [] }]
    });
    if (totalGuests === 0) {
      totalGuests = await GuestList.count({ where: { concertId } });
      checkedInGuests = await GuestList.count({ where: { concertId, status: 'CHECKED_IN' } });
    }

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
 * PATCH /api/checkin/guests/:guestId/status
 * CHECKER, ADMIN — mark or unmark guest attendance for an assigned concert.
 */
exports.updateGuestAttendance = async (req, res) => {
  const { guestId } = req.params;
  const { checkedIn = true, deviceId } = req.body;

  if (!uuidRegex.test(guestId)) {
    return res.status(400).json({ error: 'Invalid guest id.' });
  }

  const transaction = await sequelize.transaction();

  try {
    const guestTicket = await Ticket.findByPk(guestId, {
      include: [
        {
          model: GuestList,
          as: 'guestList',
          attributes: ['id', 'concertId'],
          include: [{ model: require('../../models').Sponsor, as: 'sponsor', attributes: ['name'] }]
        },
        { model: TicketType, attributes: ['name', 'zoneId', 'concertId'] }
      ],
      transaction
    });

    if (guestTicket && isGuestTicket(guestTicket)) {
      const concertId = getTicketConcertId(guestTicket);

      if (!concertId) {
        await transaction.rollback();
        return res.status(400).json({ error: 'Guest ticket is not linked to a concert.' });
      }

      if (!(await canCheckConcert(req, concertId))) {
        await transaction.rollback();
        return res.status(403).json({ error: 'You are not assigned to check in this concert.' });
      }

      const nextStatus = checkedIn ? 'USED' : 'UNUSED';
      guestTicket.status = nextStatus;
      guestTicket.checkedInAt = checkedIn ? new Date() : null;
      guestTicket.checkedInBy = checkedIn ? req.user.id : null;
      await guestTicket.save({ transaction });

      if (checkedIn) {
        await CheckInSync.create({
          ticketId: guestTicket.id,
          checkerId: req.user.id,
          checkedAt: guestTicket.checkedInAt,
          syncedAt: new Date(),
          deviceId: deviceId || null,
          isSynced: true
        }, { transaction });
      }

      await transaction.commit();

      const io = req.app.get('io');
      if (io) {
        io.to(`concert:${concertId}`).emit('guestAttendanceUpdate', {
          concertId,
          guestId: guestTicket.id,
          status: getGuestTicketStatus(guestTicket)
        });
        io.to(`ticket_room_${guestTicket.id}`).emit('ticket_status_changed', {
          ticketId: guestTicket.id,
          status: guestTicket.status
        });
      }

      return res.json({
        guest: {
          id: guestTicket.id,
          guestListId: guestTicket.guestListId,
          status: getGuestTicketStatus(guestTicket),
          ticketStatus: guestTicket.status,
          guestName: guestTicket.guestName || 'Guest',
          guestEmail: guestTicket.guestEmail || null,
          guestPhone: guestTicket.guestPhone || null,
          sponsorName: guestTicket.guestList?.sponsor?.name || null,
          zone: guestTicket.TicketType?.name || guestTicket.TicketType?.zoneId || null
        }
      });
    }

    const guest = await GuestList.findByPk(guestId, {
      include: [{ model: require('../../models').Sponsor, as: 'sponsor', attributes: ['name'] }],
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

    guest.status = checkedIn ? 'CHECKED_IN' : 'PENDING';
    await guest.save({ transaction });

    if (checkedIn) {
      await CheckInSync.create({
        guestId: guest.id,
        checkerId: req.user.id,
        checkedAt: new Date(),
        syncedAt: new Date(),
        deviceId: deviceId || null,
        isSynced: true
      }, { transaction });
    }

    await transaction.commit();

    const io = req.app.get('io');
    if (io) {
      io.to(`concert:${guest.concertId}`).emit('guestAttendanceUpdate', {
        concertId: guest.concertId,
        guestId: guest.id,
        status: guest.status
      });
    }

    return res.json({
      guest: {
        id: guest.id,
        status: guest.status,
        guestName: guest.guestName || 'Guest',
        guestEmail: guest.guestEmail || null,
        guestPhone: guest.guestPhone || null,
        sponsorName: guest.sponsor?.name || guest.sponsorName || null,
        zone: guest.zone || null
      }
    });
  } catch (err) {
    if (transaction.finished !== 'commit' && transaction.finished !== 'rollback') {
      await transaction.rollback();
    }
    console.error('[CheckIn] Guest attendance error:', err);
    return res.status(500).json({ error: 'Server error while updating guest attendance.' });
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
            { model: Order, include: [{ model: Concert, attributes: ['id', 'title'] }] },
            { model: GuestList, as: 'guestList', include: [{ model: Concert, attributes: ['id', 'title'] }] }
          ]
        },
        {
          model: GuestList, include: [
            { model: Concert, attributes: ['id', 'title'] }
          ]
        },
        { model: User, as: 'checker', attributes: ['id', 'email'], include: [{ model: UserProfile, as: 'profile', attributes: ['fullName'] }] }
      ],
      order: [['checkedAt', 'DESC']],
      limit: 50
    });

    const scans = records
      .filter(record => {
        if (Array.isArray(allowedConcertIds)) {
          const ticketConcertId = record.Ticket?.Order?.Concert?.id || record.Ticket?.guestList?.Concert?.id;
          const guestConcertId = record.GuestList?.Concert?.id;
          if (!allowedConcertIds.includes(ticketConcertId) && !allowedConcertIds.includes(guestConcertId)) return false;
        }
        if (!concertId) return true;
        const ticketConcertId = record.Ticket?.Order?.Concert?.id || record.Ticket?.guestList?.Concert?.id;
        const guestConcertId = record.GuestList?.Concert?.id;
        return ticketConcertId === concertId || guestConcertId === concertId;
      })
      .slice(0, 20)
      .map(record => {
        const guestFullName = record.Ticket?.guestName || record.GuestList?.guestName || 'Unknown Guest';
        return {
          id: record.id,
          checkedAt: record.checkedAt,
          deviceId: record.deviceId,
          isSynced: record.isSynced,
          checker: record.checker ? {
            id: record.checker.id,
            name: record.checker.profile?.fullName || record.checker.email,
            email: record.checker.email
          } : null,
          type: record.ticketId ? 'TICKET' : 'GUEST',
          code: record.Ticket?.qrCode || record.GuestList?.id,
          label: record.Ticket?.guestName || record.Ticket?.TicketType?.name || guestFullName,
          zone: record.Ticket?.TicketType?.zoneId || '',
          concert: record.Ticket?.Order?.Concert || record.Ticket?.guestList?.Concert || record.GuestList?.Concert || null,
          status: 'SUCCESS'
        };
      });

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
      attributes: ['id', 'title', 'eventDate'],
      include: [{ model: require('../../models').Venue, as: 'venue' }]
    });
    if (!concert) {
      return res.status(404).json({ error: 'Concert not found.' });
    }
    if (!(await canCheckConcert(req, concertId))) {
      return res.status(403).json({ error: 'You are not assigned to this concert.' });
    }

    const paidTickets = await Ticket.findAll({
      where: { status: { [Op.in]: ['UNUSED', 'USED'] } },
      include: [
        { model: TicketType, where: { concertId }, attributes: ['id', 'name', 'zoneId'] },
        { model: Order, as: 'Order', required: false, attributes: ['id', 'status'] }
      ],
      attributes: ['id', 'qrCode', 'status', 'checkedInAt']
    });

    const guestTickets = await Ticket.findAll({
      where: {
        guestListId: { [Op.not]: null },
        status: { [Op.in]: ['UNUSED', 'USED', 'VALID'] }
      },
      include: [
        {
          model: GuestList,
          as: 'guestList',
          where: { concertId },
          attributes: ['id', 'concertId'],
          include: [{ model: require('../../models').Sponsor, as: 'sponsor', attributes: ['name'] }]
        },
        { model: TicketType, attributes: ['id', 'name', 'zoneId'] }
      ],
      attributes: ['id', 'guestListId', 'qrCode', 'status', 'checkedInAt', 'guestName', 'guestEmail', 'guestPhone']
    });

    const tickets = [
      ...paidTickets.map(t => ({
        id: t.id,
        qrCode: t.qrCode,
        status: t.status,
        checkedInAt: t.checkedInAt,
        ticketType: t.TicketType ? { id: t.TicketType.id, name: t.TicketType.name, zoneId: t.TicketType.zoneId } : null
      })),
      ...guestTickets.map(t => ({
        id: t.id,
        qrCode: t.qrCode,
        status: t.status,
        checkedInAt: t.checkedInAt,
        guestListId: t.guestListId,
        guestName: t.guestName,
        guestEmail: t.guestEmail,
        guestPhone: t.guestPhone,
        ticketType: t.TicketType ? { id: t.TicketType.id, name: t.TicketType.name, zoneId: t.TicketType.zoneId } : null
      }))
    ];

    const guests = guestTickets.map(t => ({
      id: t.id,
      guestListId: t.guestListId,
      qrCode: t.qrCode,
      guestName: t.guestName || 'Guest',
      guestEmail: t.guestEmail || '',
      guestPhone: t.guestPhone || '',
      sponsorName: t.guestList?.sponsor?.name || null,
      zone: t.TicketType?.name || t.TicketType?.zoneId || null,
      status: getGuestTicketStatus(t),
      ticketStatus: t.status
    }));

    if (guests.length === 0) {
      const legacyGuests = await GuestList.findAll({
        where: { concertId },
        include: [{ model: require('../../models').Sponsor, as: 'sponsor', attributes: ['name'] }],
        order: [['createdAt', 'DESC']]
      });

      guests.push(...legacyGuests.map(g => ({
        id: g.id,
        guestListId: g.id,
        qrCode: null,
        guestName: g.guestName || 'Guest',
        guestEmail: g.guestEmail || '',
        guestPhone: g.guestPhone || '',
        sponsorName: g.sponsor?.name || g.sponsorName || null,
        zone: g.zone || null,
        status: g.status === 'CHECKED_IN' ? 'CHECKED_IN' : 'PENDING',
        ticketStatus: null
      })));
    }

    return res.json({
      concert: {
        id: concert.id,
        title: concert.title,
        venue: concert.venue?.name,
        eventDate: concert.eventDate
      },
      generatedAt: new Date(),
      tickets,
      guests
    });
  } catch (err) {
    console.error('[CheckIn] Offline bundle error:', err);
    return res.status(500).json({ error: 'Server error while loading offline bundle.' });
  }
};

/**
 * GET /api/checkin/search
 * ADMIN, CHECKER — Tra cứu thủ công (Manual Search) khách mời theo tên hoặc số điện thoại
 */
exports.searchTickets = async (req, res) => {
  const { concertId, query } = req.query;

  if (!query) {
    return res.status(400).json({ error: 'query is required.' });
  }

  try {
    let allowedConcertIds = [];
    if (concertId) {
      if (!(await canCheckConcert(req, concertId))) {
        return res.status(403).json({ error: 'You are not assigned to this concert.' });
      }
      allowedConcertIds = [concertId];
    } else {
      const ids = await getAllowedConcertIds(req);
      if (Array.isArray(ids)) {
        allowedConcertIds = ids;
      } else {
        // ADMIN can see all if concertId is not provided, but we might want to restrict to recent ones
        allowedConcertIds = null;
      }
    }

    const whereClause = {
      guestListId: { [Op.not]: null },
      [Op.or]: [
        { guestName: { [Op.iLike]: `%${query}%` } },
        { guestPhone: { [Op.iLike]: `%${query}%` } }
      ]
    };

    const guestListWhere = {};
    if (allowedConcertIds !== null) {
      guestListWhere.concertId = { [Op.in]: allowedConcertIds.length ? allowedConcertIds : [null] };
    }

    // Find tickets where guestListId is NOT NULL and guest_name or guest_phone matches the query
    const tickets = await Ticket.findAll({
      where: whereClause,
      include: [
        {
          model: GuestList,
          as: 'guestList',
          where: guestListWhere,
          include: [{ model: require('../../models').Sponsor, as: 'sponsor', attributes: ['name'] }]
        },
        { model: TicketType, attributes: ['name', 'zoneId'] }
      ],
      limit: 20
    });

    const results = await Promise.all(tickets.map(async t => {
      let avatarUrl = null;
      if (t.guestEmail) {
        const user = await User.findOne({
          where: { email: t.guestEmail },
          include: [{ model: UserProfile, as: 'profile', attributes: ['avatar'] }]
        });
        if (user && user.profile) {
          avatarUrl = user.profile.avatar;
        }
      }
      return {
        id: t.id,
        qrCode: t.qrCode,
        guestName: t.guestName,
        guestPhone: t.guestPhone,
        guestEmail: t.guestEmail,
        status: t.status,
        sponsorName: t.guestList && t.guestList.sponsor ? t.guestList.sponsor.name : null,
        ticketType: t.TicketType ? t.TicketType.name : null,
        avatar: avatarUrl
      };
    }));

    return res.json({ results });
  } catch (err) {
    console.error('[CheckIn] Search error:', err);
    return res.status(500).json({ error: 'Server error while searching tickets.' });
  }
};
