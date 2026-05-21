const { Order, OrderItem, Concert, TicketType, Ticket, User, sequelize } = require('../../models');
const { Op } = require('sequelize');

/**
 * GET /api/admin/dashboard
 * ADMIN — Thống kê tổng quan hệ thống
 */
exports.getDashboard = async (req, res) => {
  try {
    // Total revenue from PAID orders
    const totalRevenue = await Order.sum('totalAmount', {
      where: { status: 'PAID' }
    }) || 0;

    // Total tickets sold
    const totalTicketsSold = await Ticket.count({
      where: { status: { [Op.ne]: 'CANCELLED' } }
    });

    // Total concerts
    const totalConcerts = await Concert.count();
    const publishedConcerts = await Concert.count({ where: { status: 'PUBLISHED' } });

    // Total users
    const totalUsers = await User.count();
    const audienceCount = await User.count({ where: { role: 'AUDIENCE' } });

    // Total orders by status
    const ordersByStatus = await Order.findAll({
      attributes: [
        'status',
        [sequelize.fn('COUNT', sequelize.col('id')), 'count']
      ],
      group: ['status'],
      raw: true
    });

    // Recent orders (last 10)
    const recentOrders = await Order.findAll({
      include: [
        { model: User, attributes: ['fullName', 'email'] },
        { model: Concert, attributes: ['title'] }
      ],
      order: [['createdAt', 'DESC']],
      limit: 10
    });

    return res.json({
      overview: {
        totalRevenue: parseFloat(totalRevenue),
        totalTicketsSold,
        totalConcerts,
        publishedConcerts,
        totalUsers,
        audienceCount
      },
      ordersByStatus,
      recentOrders
    });
  } catch (err) {
    console.error('[Admin] Dashboard error:', err);
    return res.status(500).json({ error: 'Lỗi server khi lấy thống kê.' });
  }
};

/**
 * GET /api/admin/concerts/:id/revenue
 * ADMIN — Chi tiết doanh thu theo concert
 */
exports.getConcertRevenue = async (req, res) => {
  const { id } = req.params;

  try {
    const concert = await Concert.findByPk(id, {
      include: [{
        model: TicketType,
        as: 'ticketTypes',
        attributes: ['id', 'name', 'price', 'totalQuantity', 'remainingQuantity', 'zoneId']
      }]
    });

    if (!concert) {
      return res.status(404).json({ error: 'Concert không tồn tại.' });
    }

    // Revenue per ticket type
    const revenueByType = await OrderItem.findAll({
      attributes: [
        'ticketTypeId',
        [sequelize.fn('SUM', sequelize.col('quantity')), 'totalSold'],
        [sequelize.fn('SUM', sequelize.literal('"quantity" * "unit_price"')), 'revenue']
      ],
      include: [{
        model: Order,
        where: { concertId: id, status: 'PAID' },
        attributes: []
      }],
      group: ['ticketTypeId'],
      raw: true
    });

    // Map ticket type names
    const typeMap = {};
    if (concert.ticketTypes) {
      concert.ticketTypes.forEach(tt => {
        typeMap[tt.id] = { name: tt.name, price: tt.price, totalQuantity: tt.totalQuantity, remainingQuantity: tt.remainingQuantity, zoneId: tt.zoneId };
      });
    }

    const breakdown = revenueByType.map(r => ({
      ticketTypeId: r.ticketTypeId,
      ...typeMap[r.ticketTypeId],
      totalSold: parseInt(r.totalSold),
      revenue: parseFloat(r.revenue)
    }));

    const totalRevenue = breakdown.reduce((sum, b) => sum + b.revenue, 0);
    const totalSold = breakdown.reduce((sum, b) => sum + b.totalSold, 0);

    // Order count
    const orderCount = await Order.count({ where: { concertId: id, status: 'PAID' } });

    return res.json({
      concert: {
        id: concert.id,
        title: concert.title,
        venue: concert.venue,
        eventDate: concert.eventDate,
        status: concert.status
      },
      revenue: {
        total: totalRevenue,
        totalSold,
        orderCount,
        breakdown
      }
    });
  } catch (err) {
    console.error('[Admin] Concert revenue error:', err);
    return res.status(500).json({ error: 'Lỗi server khi lấy doanh thu concert.' });
  }
};

/**
 * GET /api/admin/users
 * ADMIN — Danh sách users
 */
exports.listUsers = async (req, res) => {
  const page = parseInt(req.query.page) || 1;
  const limit = parseInt(req.query.limit) || 20;
  const offset = (page - 1) * limit;
  const role = req.query.role;

  try {
    const whereClause = {};
    if (role) {
      whereClause.role = role;
    }

    const { count, rows } = await User.findAndCountAll({
      where: whereClause,
      attributes: ['id', 'email', 'fullName', 'phone', 'role', 'createdAt'],
      order: [['createdAt', 'DESC']],
      limit,
      offset
    });

    return res.json({
      users: rows,
      pagination: {
        total: count,
        page,
        limit,
        totalPages: Math.ceil(count / limit)
      }
    });
  } catch (err) {
    console.error('[Admin] List users error:', err);
    return res.status(500).json({ error: 'Lỗi server khi lấy danh sách users.' });
  }
};
