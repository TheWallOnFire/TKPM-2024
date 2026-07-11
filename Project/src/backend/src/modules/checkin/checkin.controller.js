const { Ticket, CheckInSync, TicketType, Order, Concert, User, UserProfile, Venue, CheckerAssignment, sequelize } = require('../../models');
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
  return ticket.Order?.concertId || ticket.TicketType?.concertId || null;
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
    where: { status: { [Op.in]: ['UNUSED', 'VALID', 'USED'] } },
    include: [{ model: Order, where: paidOrderWhere(concert.id), attributes: [] }]
  });
  const checkedInTickets = await Ticket.count({
    where: { status: 'USED' },
    include: [{ model: Order, where: paidOrderWhere(concert.id), attributes: [] }]
  });
  return {
    id: concert.id,
    title: concert.title,
    venue: concert.venue?.name || null,
    eventDate: concert.eventDate,
    status: concert.status,
    totalTickets,
    checkedInTickets,
    checkedInTotal: checkedInTickets,
    totalEntries: totalTickets,
    progress: totalTickets > 0
      ? Math.round((checkedInTickets / totalTickets) * 100)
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
  const { qrCode, deviceId, concertId } = req.body;
  const checkerId = req.user.id;

  if (!qrCode) {
    return res.status(400).json({ error: 'qrCode is required for check-in.' });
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

      if (!ticket.Order) {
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
          concert: ticket.Order?.Concert?.title || null,
          checkedInAt: ticket.checkedInAt
        }
      });
    }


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
    const { qrCode, checkedAt, deviceId } = record;
    const transaction = await sequelize.transaction();

    try {
      if (qrCode) {
        const ticket = await Ticket.findOne({
          where: { [Op.or]: [{ qrCode }, { id: qrCode }] },
          include: [
            { model: Order, attributes: ['concertId', 'status'] },
            { model: TicketType, attributes: ['concertId'] }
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

        if (!ticket.Order) {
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
      } else {
        await transaction.rollback();
        results.push({ status: 'ERROR', message: 'Record must include qrCode.' });
      }
    } catch (err) {
      if (transaction.finished !== 'commit' && transaction.finished !== 'rollback') {
        await transaction.rollback();
      }
      results.push({ qrCode, status: 'ERROR', message: err.message });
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



    return res.json({
      concert: { id: concert.id, title: concert.title },
      tickets: {
        total: totalTickets,
        checkedIn: checkedInTickets,
        remaining: totalTickets - checkedInTickets,
        percentage: totalTickets > 0 ? Math.round((checkedInTickets / totalTickets) * 100) : 0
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
        { model: User, as: 'checker', attributes: ['id', 'email'], include: [{ model: UserProfile, as: 'profile', attributes: ['fullName'] }] }
      ],
      order: [['checkedAt', 'DESC']],
      limit: 50
    });

    const scans = records
      .filter(record => {
        if (Array.isArray(allowedConcertIds)) {
          const ticketConcertId = record.Ticket?.Order?.Concert?.id;
          if (!allowedConcertIds.includes(ticketConcertId)) return false;
        }
        if (!concertId) return true;
        const ticketConcertId = record.Ticket?.Order?.Concert?.id;
        return ticketConcertId === concertId;
      })
      .slice(0, 20)
      .map(record => {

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
          type: 'TICKET',
          code: record.Ticket?.qrCode,
          label: record.Ticket?.TicketType?.name,
          zone: record.Ticket?.TicketType?.zoneId || '',
          concert: record.Ticket?.Order?.Concert || null,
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
      where: { status: { [Op.in]: ['UNUSED', 'USED', 'VALID'] } },
      include: [
        { model: TicketType, where: { concertId }, attributes: ['id', 'name', 'zoneId'] },
        { model: Order, as: 'Order', required: false, attributes: ['id', 'status'] }
      ],
      attributes: ['id', 'qrCode', 'status', 'checkedInAt']
    });

    const tickets = paidTickets.map(t => ({
      id: t.id,
      qrCode: t.qrCode,
      status: t.status,
      checkedInAt: t.checkedInAt,
      ticketType: t.TicketType ? { id: t.TicketType.id, name: t.TicketType.name, zoneId: t.TicketType.zoneId } : null
    }));

    return res.json({
      concert: {
        id: concert.id,
        title: concert.title,
        venue: concert.venue?.name,
        eventDate: concert.eventDate
      },
      generatedAt: new Date(),
      tickets
    });
  } catch (err) {
    console.error('[CheckIn] Offline bundle error:', err);
    return res.status(500).json({ error: 'Server error while loading offline bundle.' });
  }
};


