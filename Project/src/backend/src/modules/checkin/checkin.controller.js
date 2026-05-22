const { Ticket, GuestList, CheckInSync, TicketType, Order, Concert, sequelize } = require('../../models');

const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * POST /api/checkin/verify
 * CHECKER — Quét QR code xác thực vé hoặc khách mời, đánh dấu checked-in
 */
exports.verifyCheckin = async (req, res) => {
  const { qrCode, guestId, deviceId } = req.body;
  const checkerId = req.user.id;

  if (!qrCode && !guestId) {
    return res.status(400).json({ error: 'Cần có qrCode (vé) hoặc guestId (khách mời) để check-in.' });
  }

  const transaction = await sequelize.transaction();

  try {
    // Case 1: Check-in by QR code (ticket)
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
        return res.status(404).json({ error: 'Mã QR không hợp lệ. Vé không tồn tại.' });
      }

      if (ticket.Order && ticket.Order.status !== 'PAID') {
        await transaction.rollback();
        return res.status(400).json({ error: 'Đơn hàng của vé này chưa được thanh toán.' });
      }

      if (ticket.status === 'USED') {
        await transaction.rollback();
        return res.status(409).json({
          error: 'Vé đã được sử dụng (check-in rồi)!',
          checkedInAt: ticket.checkedInAt,
          zone: ticket.TicketType ? ticket.TicketType.zoneId : null
        });
      }

      if (ticket.status === 'CANCELLED') {
        await transaction.rollback();
        return res.status(400).json({ error: 'Vé đã bị hủy.' });
      }

      // Mark ticket as USED
      ticket.status = 'USED';
      ticket.checkedInAt = new Date();
      ticket.checkedInBy = checkerId;
      await ticket.save({ transaction });

      // Create check-in sync record
      await CheckInSync.create({
        ticketId: ticket.id,
        checkerId,
        checkedAt: ticket.checkedInAt,
        syncedAt: new Date(),
        deviceId: deviceId || null,
        isSynced: true
      }, { transaction });

      await transaction.commit();

      // Emit real-time check-in event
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
        message: 'Check-in thành công!',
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

    // Case 2: Check-in guest
    if (guestId) {
      const guest = await GuestList.findByPk(guestId, {
        include: [{ model: Concert, attributes: ['id', 'title', 'venue'] }],
        transaction
      });

      if (!guest) {
        await transaction.rollback();
        return res.status(404).json({ error: 'Khách mời không tồn tại.' });
      }

      if (guest.status === 'CHECKED_IN') {
        await transaction.rollback();
        return res.status(409).json({
          error: 'Khách mời đã check-in rồi!',
          guestName: guest.guestName
        });
      }

      // Mark guest as CHECKED_IN
      guest.status = 'CHECKED_IN';
      await guest.save({ transaction });

      // Create check-in sync record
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
        message: `Check-in khách mời "${guest.guestName}" thành công!`,
        guest: {
          id: guest.id,
          name: guest.guestName,
          zone: guest.zone,
          sponsor: guest.sponsorName,
          concert: guest.Concert ? guest.Concert.title : null
        }
      });
    }
  } catch (err) {
    if (transaction.finished !== 'commit' && transaction.finished !== 'rollback') {
      await transaction.rollback();
    }
    console.error('[CheckIn] Verify error:', err);
    return res.status(500).json({ error: 'Lỗi server khi check-in.' });
  }
};

/**
 * POST /api/checkin/sync
 * CHECKER — Đồng bộ batch check-in offline
 * PWA ghi nhận check-in khi mất mạng, sau đó gửi batch lên server
 */
exports.syncOfflineCheckins = async (req, res) => {
  const { records } = req.body;
  const checkerId = req.user.id;

  if (!records || !Array.isArray(records) || records.length === 0) {
    return res.status(400).json({ error: 'Cần gửi mảng records [{qrCode, checkedAt, deviceId}].' });
  }

  const results = [];

  for (const record of records) {
    const { qrCode, guestId, checkedAt, deviceId } = record;
    const transaction = await sequelize.transaction();

    try {
      if (qrCode) {
        const ticket = await Ticket.findOne({ where: { qrCode }, transaction });

        if (!ticket) {
          await transaction.rollback();
          results.push({ qrCode, status: 'ERROR', message: 'Vé không tồn tại.' });
          continue;
        }

        if (ticket.status === 'USED') {
          await transaction.rollback();
          results.push({ qrCode, status: 'ALREADY_CHECKED_IN', message: 'Vé đã được check-in.' });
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
          results.push({ guestId, status: 'ERROR', message: 'Khách mời không tồn tại.' });
          continue;
        }

        if (guest.status === 'CHECKED_IN') {
          await transaction.rollback();
          results.push({ guestId, status: 'ALREADY_CHECKED_IN', message: 'Đã check-in.' });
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
        results.push({ status: 'ERROR', message: 'Record thiếu qrCode hoặc guestId.' });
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
    message: `Đồng bộ hoàn tất: ${successCount} thành công, ${alreadyCount} đã check-in trước đó, ${errorCount} lỗi.`,
    summary: { total: records.length, success: successCount, alreadyCheckedIn: alreadyCount, errors: errorCount },
    results
  });
};

/**
 * GET /api/checkin/stats/:concertId
 * CHECKER, ADMIN — Thống kê check-in theo concert
 */
exports.getCheckinStats = async (req, res) => {
  const { concertId } = req.params;

  if (!uuidRegex.test(concertId)) {
    return res.status(400).json({ error: 'ID concert không hợp lệ.' });
  }

  try {
    const concert = await Concert.findByPk(concertId);
    if (!concert) {
      return res.status(404).json({ error: 'Concert không tồn tại.' });
    }

    // Count tickets checked in
    const totalTickets = await Ticket.count({
      include: [{
        model: Order,
        where: { concertId, status: 'PAID' },
        attributes: []
      }]
    });

    const checkedInTickets = await Ticket.count({
      where: { status: 'USED' },
      include: [{
        model: Order,
        where: { concertId, status: 'PAID' },
        attributes: []
      }]
    });

    // Count by zone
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
          where: { concertId, status: 'PAID' },
          attributes: []
        }
      ],
      group: ['TicketType.zone_id'],
      raw: true
    });

    // Count guests checked in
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
      zones: zoneStats
    });
  } catch (err) {
    console.error('[CheckIn] Stats error:', err);
    return res.status(500).json({ error: 'Lỗi server khi lấy thống kê check-in.' });
  }
};
