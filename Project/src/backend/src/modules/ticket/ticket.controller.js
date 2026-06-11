const prisma = require('../../config/prisma');
const TicketDTO = require('../../dtos/ticket.dto');
const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * GET /api/tickets
 * Token — Xem tất cả vé của user hiện tại với bộ lọc động (Dynamic Filtering)
 */
exports.listTickets = async (req, res) => {
  const userId = req.user.id;
  const page = parseInt(req.query.page) || 1;
  const limit = parseInt(req.query.limit) || 20;
  const offset = (page - 1) * limit;

  // Lấy các tham số lọc từ query
  const { search, status, ticketTypeId, fromDate, toDate, sortBy = 'purchased_at', sortOrder = 'desc' } = req.query;

  try {
    const whereClause = { user_id: userId };

    if (search) {
      whereClause.OR = [
        { qr_code: { contains: search, mode: 'insensitive' } },
        {
          orders: {
            concerts: {
              title: { contains: search, mode: 'insensitive' }
            }
          }
        }
      ];
    }

    if (status) {
      whereClause.status = status;
    }

    if (ticketTypeId) {
      whereClause.ticket_type_id = ticketTypeId;
    }

    if (fromDate || toDate) {
      whereClause.orders = {
        concerts: {
          event_date: {
            gte: fromDate ? new Date(fromDate) : undefined,
            lte: toDate ? new Date(toDate) : undefined,
          }
        }
      };
    }

    // Xử lý logic sắp xếp
    let orderByClause = [];
    if (sortBy === 'event_date') {
      orderByClause = [
        {
          orders: {
            concerts: {
              event_date: sortOrder
            }
          }
        }
      ];
    } else {
      // Mặc định sắp xếp theo purchased_at (createdAt)
      orderByClause = [{ createdAt: sortOrder }];
    }

    const [count, rows] = await Promise.all([
      prisma.tickets.count({ where: whereClause }),
      prisma.tickets.findMany({
        where: whereClause,
        include: {
          ticket_types: {
            select: { id: true, name: true, price: true, zone_id: true }
          },
          orders: {
            select: {
              id: true,
              concert_id: true,
              status: true,
              concerts: {
                select: {
                  id: true, title: true, event_date: true, cover_image: true,
                  venues: { select: { name: true } }
                }
              }
            }
          }
        },
        orderBy: orderByClause,
        skip: offset,
        take: limit
      })
    ]);

    const formattedTickets = rows.map(TicketDTO.toListResponse);

    return res.json({
      tickets: formattedTickets,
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
    const ticket = await prisma.tickets.findFirst({
      where: { id, user_id: userId },
      include: {
        ticket_types: {
          select: { id: true, name: true, price: true, zone_id: true }
        },
        orders: {
          select: {
            id: true,
            concert_id: true,
            total_amount: true,
            status: true,
            paid_at: true,
            concerts: {
              select: {
                id: true, title: true, description: true,
                event_date: true, doors_open: true, cover_image: true,
                venues: { select: { name: true, address: true } },
                concert_artists: { include: { artists: { select: { id: true, name: true } } } }
              }
            }
          }
        }
      }
    });

    if (!ticket) {
      return res.status(404).json({ error: 'Vé không tồn tại hoặc không thuộc về bạn.' });
    }

    const formattedTicket = TicketDTO.toListResponse(ticket);

    return res.json({ ticket: formattedTicket });
  } catch (err) {
    console.error('[Ticket] Get error:', err);
    return res.status(500).json({ error: 'Lỗi server khi lấy chi tiết vé.' });
  }
};

/**
 * GET /api/tickets/grouped
 * Token — Lấy danh sách vé đã gom nhóm theo loại và sự kiện
 */
exports.getGroupedTickets = async (req, res) => {
  const userId = req.user.id;

  try {
    const orderItems = await prisma.order_items.findMany({
      where: {
        orders: {
          user_id: userId,
          status: { in: ['PAID', 'SUCCESS'] }
        }
      },
      include: {
        ticket_types: {
          select: { id: true, name: true, price: true, zone_id: true }
        },
        orders: {
          select: {
            id: true,
            concert_id: true,
            status: true,
            concerts: {
              select: {
                id: true, title: true, event_date: true, cover_image: true,
                venues: { select: { name: true } }
              }
            }
          }
        }
      },
      orderBy: { orders: { concerts: { event_date: 'asc' } } }
    });

    const grouped = {};

    orderItems.forEach(item => {
      const concertId = item.orders?.concerts?.id;
      const ticketTypeId = item.ticket_types?.id;
      if (!concertId || !ticketTypeId) return;

      const groupKey = `${concertId}_${ticketTypeId}`;

      if (!grouped[groupKey]) {
        grouped[groupKey] = {
          concertId: concertId,
          concertTitle: item.orders.concerts.title,
          eventDate: item.orders.concerts.event_date,
          venue: item.orders.concerts.venues?.name || null,
          coverImage: item.orders.concerts.cover_image,
          ticketTypeId: ticketTypeId,
          ticketTypeName: item.ticket_types.name,
          price: item.ticket_types.price,
          zoneId: item.ticket_types.zone_id,
          totalPurchased: 0,
          tickets: []
        };
      }
      grouped[groupKey].totalPurchased += item.quantity;
    });

    const rawTickets = await prisma.tickets.findMany({
      where: { user_id: userId },
      include: {
        orders: { select: { concert_id: true } }
      }
    });

    rawTickets.forEach(t => {
      const concertId = t.orders?.concert_id;
      const ticketTypeId = t.ticket_type_id;
      if (!concertId || !ticketTypeId) return;

      const groupKey = `${concertId}_${ticketTypeId}`;
      if (grouped[groupKey]) {
        grouped[groupKey].tickets.push({
          id: t.id,
          qrCode: t.qr_code,
          status: t.status,
          checkedInAt: t.checked_in_at,
          orderId: t.order_id,
          purchaseDate: t.createdAt
        });
      }
    });

    const result = Object.values(grouped).map(g => ({
      ...g,
      availableToGenerate: Math.max(0, g.totalPurchased - g.tickets.length)
    })).sort((a, b) => new Date(a.eventDate) - new Date(b.eventDate));

    return res.json({ groups: result });
  } catch (err) {
    console.error('[Ticket] Grouped error:', err);
    return res.status(500).json({ error: 'Lỗi server khi lấy danh sách vé gom nhóm.' });
  }
};

/**
 * POST /api/tickets/generate
 * Token — Tạo 1 vé (QR code) từ số lượng đã mua
 */
exports.generateTicket = async (req, res) => {
  const userId = req.user.id;
  const { concertId, ticketTypeId } = req.body;

  if (!concertId || !ticketTypeId) {
    return res.status(400).json({ error: 'Thiếu concertId hoặc ticketTypeId.' });
  }

  try {
    const orderItems = await prisma.order_items.findMany({
      where: {
        ticket_type_id: ticketTypeId,
        orders: {
          user_id: userId,
          concert_id: concertId,
          status: { in: ['PAID', 'SUCCESS'] }
        }
      }
    });

    let totalPurchased = 0;
    let orderIdToUse = null;
    orderItems.forEach(item => {
      totalPurchased += item.quantity;
      if (!orderIdToUse) orderIdToUse = item.order_id;
    });

    if (totalPurchased === 0) {
      return res.status(400).json({ error: 'Bạn chưa mua vé loại này hoặc đơn hàng chưa thanh toán thành công.' });
    }

    const generatedTicketsCount = await prisma.tickets.count({
      where: {
        user_id: userId,
        ticket_type_id: ticketTypeId,
        orders: { concert_id: concertId }
      }
    });

    if (generatedTicketsCount >= totalPurchased) {
      return res.status(400).json({ error: 'Bạn đã tạo đủ số vé tương ứng với số lượng đã mua.' });
    }

    const crypto = require('crypto');
    const qrCode = crypto.randomUUID();

    const newTicket = await prisma.tickets.create({
      data: {
        order_id: orderIdToUse,
        ticket_type_id: ticketTypeId,
        user_id: userId,
        qr_code: qrCode,
        status: 'UNUSED'
      }
    });

    return res.status(201).json({
      message: 'Tạo vé thành công.',
      ticket: {
        id: newTicket.id,
        qrCode: newTicket.qr_code,
        status: newTicket.status,
        createdAt: newTicket.createdAt
      }
    });
  } catch (err) {
    console.error('[Ticket] Generate error:', err);
    return res.status(500).json({ error: 'Lỗi server khi tạo vé.' });
  }
};
