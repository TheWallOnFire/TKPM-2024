const { Ticket, TicketType, Order, Concert } = require('../../models');

const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * GET /api/tickets
 * Token — Xem tất cả vé của user hiện tại
 */
exports.listTickets = async (req, res) => {
  const userId = req.user.id;
  const page = parseInt(req.query.page) || 1;
  const limit = parseInt(req.query.limit) || 20;
  const offset = (page - 1) * limit;

  try {
    const { count, rows } = await Ticket.findAndCountAll({
      where: { userId },
      include: [
        {
          model: TicketType,
          attributes: ['id', 'name', 'price', 'zoneId']
        },
        {
          model: Order,
          attributes: ['id', 'concertId', 'status'],
          include: [{
            model: Concert,
            attributes: ['id', 'title', 'venue', 'eventDate', 'coverImage']
          }]
        }
      ],
      order: [['createdAt', 'DESC']],
      limit,
      offset
    });

    return res.json({
      tickets: rows,
      pagination: {
        total: count,
        page,
        limit,
        totalPages: Math.ceil(count / limit)
      }
    });
  } catch (err) {
    console.error('[Ticket] List error:', err);
    return res.status(500).json({ error: 'Lỗi server khi lấy danh sách vé.' });
  }
};

/**
 * GET /api/tickets/:id
 * Token — Chi tiết vé + QR code
 */
exports.getTicket = async (req, res) => {
  const { id } = req.params;
  const userId = req.user.id;

  if (!uuidRegex.test(id)) {
    return res.status(400).json({ error: 'ID vé không hợp lệ.' });
  }

  try {
    const ticket = await Ticket.findOne({
      where: { id, userId },
      include: [
        {
          model: TicketType,
          attributes: ['id', 'name', 'price', 'zoneId']
        },
        {
          model: Order,
          attributes: ['id', 'concertId', 'totalAmount', 'status', 'paidAt'],
          include: [{
            model: Concert,
            attributes: ['id', 'title', 'description', 'artistName', 'venue', 'address', 'eventDate', 'doorsOpen', 'coverImage']
          }]
        }
      ]
    });

    if (!ticket) {
      return res.status(404).json({ error: 'Vé không tồn tại hoặc không thuộc về bạn.' });
    }

    return res.json({ ticket });
  } catch (err) {
    console.error('[Ticket] Get error:', err);
    return res.status(500).json({ error: 'Lỗi server khi lấy chi tiết vé.' });
  }
};
