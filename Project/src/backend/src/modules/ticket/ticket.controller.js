const prisma = require('../../config/prisma');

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

    // Format lại response cho giống với Sequelize (nếu cần) hoặc trả nguyên bản Prisma
    // Ở đây ta map keys lại cho đồng nhất API cũ
    const formattedTickets = rows.map(t => ({
      id: t.id,
      orderId: t.order_id,
      ticketTypeId: t.ticket_type_id,
      userId: t.user_id,
      qrCode: t.qr_code,
      status: t.status,
      checkedInAt: t.checked_in_at,
      createdAt: t.createdAt,
      TicketType: {
        id: t.ticket_types.id,
        name: t.ticket_types.name,
        price: t.ticket_types.price,
        zoneId: t.ticket_types.zone_id
      },
      Order: {
        id: t.orders.id,
        concertId: t.orders.concert_id,
        status: t.orders.status,
        Concert: {
          id: t.orders.concerts.id,
          title: t.orders.concerts.title,
          venue: t.orders.concerts.venues?.name || null,
          eventDate: t.orders.concerts.event_date,
          coverImage: t.orders.concerts.cover_image
        }
      }
    }));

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

    const formattedTicket = {
      id: ticket.id,
      orderId: ticket.order_id,
      ticketTypeId: ticket.ticket_type_id,
      userId: ticket.user_id,
      qrCode: ticket.qr_code,
      status: ticket.status,
      checkedInAt: ticket.checked_in_at,
      createdAt: ticket.createdAt,
      TicketType: {
        id: ticket.ticket_types.id,
        name: ticket.ticket_types.name,
        price: ticket.ticket_types.price,
        zoneId: ticket.ticket_types.zone_id
      },
      Order: {
        id: ticket.orders.id,
        concertId: ticket.orders.concert_id,
        totalAmount: ticket.orders.total_amount,
        status: ticket.orders.status,
        paidAt: ticket.orders.paid_at,
        Concert: {
          id: ticket.orders.concerts.id,
          title: ticket.orders.concerts.title,
          description: ticket.orders.concerts.description,
          artistName: ticket.orders.concerts.concert_artists?.map(ca => ca.artists?.name).filter(Boolean).join(', ') || null,
          venue: ticket.orders.concerts.venues?.name || null,
          address: ticket.orders.concerts.venues?.address || null,
          eventDate: ticket.orders.concerts.event_date,
          doorsOpen: ticket.orders.concerts.doors_open,
          coverImage: ticket.orders.concerts.cover_image
        }
      }
    };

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
    const rawTickets = await prisma.tickets.findMany({
      where: { user_id: userId },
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
      orderBy: [
        {
          orders: {
            concerts: {
              event_date: 'asc'
            }
          }
        }
      ]
    });

    const grouped = {};

    rawTickets.forEach(t => {
      // Group key by concert ID + ticket type ID
      const concertId = t.orders?.concerts?.id;
      const ticketTypeId = t.ticket_types?.id;
      if (!concertId || !ticketTypeId) return;

      const groupKey = `${concertId}_${ticketTypeId}`;

      if (!grouped[groupKey]) {
        grouped[groupKey] = {
          concertId: concertId,
          concertTitle: t.orders.concerts.title,
          eventDate: t.orders.concerts.event_date,
          venue: t.orders.concerts.venues?.name || null,
          coverImage: t.orders.concerts.cover_image,
          ticketTypeId: ticketTypeId,
          ticketTypeName: t.ticket_types.name,
          price: t.ticket_types.price,
          zoneId: t.ticket_types.zone_id,
          tickets: []
        };
      }

      grouped[groupKey].tickets.push({
        id: t.id,
        qrCode: t.qr_code,
        status: t.status,
        checkedInAt: t.checked_in_at,
        orderId: t.order_id,
        purchaseDate: t.createdAt
      });
    });

    const result = Object.values(grouped).sort((a, b) => new Date(a.eventDate) - new Date(b.eventDate));

    return res.json({ groups: result });
  } catch (err) {
    console.error('[Ticket] Grouped error:', err);
    return res.status(500).json({ error: 'Lỗi server khi lấy danh sách vé gom nhóm.' });
  }
};
