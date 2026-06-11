const bcrypt = require('bcryptjs');
const { Order, OrderItem, Concert, TicketType, Ticket, User, UserProfile, Venue, EventMetric, Notification, CheckerAssignment, sequelize } = require('../../models');
const { Op } = require('sequelize');
const { redis, deleteCache, deleteCachePattern } = require('../../config/redis');

const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const paidStatuses = ['PAID', 'COMPLETED'];
const userRoles = ['ADMIN', 'CHECKER', 'AUDIENCE', 'ORGANIZER'];
const userStatuses = ['ACTIVE', 'SUSPENDED', 'PENDING'];
const approvalStatuses = ['APPROVED', 'PUBLISHED', 'REJECTED'];

const adminService = require('../../services/admin.service');

function getScopedConcertWhere(req) {
  if (req.user?.role === 'ORGANIZER') {
    return { createdBy: req.user.id };
  }
  return {};
}

function getScopedOrderWhere(concertIds = null) {
  const where = { status: { [Op.in]: paidStatuses } };
  if (Array.isArray(concertIds)) {
    where.concertId = { [Op.in]: concertIds.length ? concertIds : [null] };
  }
  return where;
}

function toNumber(value) {
  return Number(value || 0);
}

async function buildEventSummaries(concerts) {
  return Promise.all(concerts.map(async concert => {
    const ticketTypes = concert.ticketTypes || [];
    const totalCapacity = ticketTypes.reduce((sum, type) => sum + toNumber(type.totalQuantity), 0);

    // Compute sold from OrderItem aggregation instead of remainingQuantity
    const soldCount = await OrderItem.sum('quantity', {
      include: [{ model: Order, where: { concertId: concert.id, status: { [Op.in]: [...paidStatuses, 'SUCCESS'] } }, attributes: [] }]
    }) || 0;
    const remaining = Math.max(0, totalCapacity - soldCount);

    const revenue = await Order.sum('totalAmount', {
      where: { concertId: concert.id, status: { [Op.in]: paidStatuses } }
    }) || 0;

    const latestTraffic = await EventMetric.findOne({
      where: { concertId: concert.id },
      attributes: [
        [sequelize.fn('SUM', sequelize.col('page_views')), 'pageViews'],
        [sequelize.fn('SUM', sequelize.col('unique_visitors')), 'uniqueVisitors'],
        [sequelize.fn('AVG', sequelize.col('conversion_rate')), 'conversionRate']
      ],
      raw: true
    });

    return {
      id: concert.id,
      title: concert.title,
      venue: concert.venue?.name || null,
      eventDate: concert.eventDate,
      status: concert.status,
      totalCapacity,
      sold: soldCount,
      remaining,
      revenue: toNumber(revenue),
      fillPercent: totalCapacity > 0 ? Math.round((soldCount / totalCapacity) * 100) : 0,
      pageViews: toNumber(latestTraffic?.pageViews),
      uniqueVisitors: toNumber(latestTraffic?.uniqueVisitors),
      conversionRate: toNumber(latestTraffic?.conversionRate),
      ticketTypes
    };
  }));
}

/**
 * GET /api/admin/dashboard
 * ADMIN gets global metrics, ORGANIZER gets only own event metrics.
 */
exports.getDashboard = async (req, res) => {
  try {
    const concertWhere = getScopedConcertWhere(req);
    const scopedConcerts = await Concert.findAll({
      where: concertWhere,
      include: [
        { model: TicketType, as: 'ticketTypes' },
        { model: Venue, as: 'venue' }
      ],
      order: [['eventDate', 'ASC']]
    });
    const concertIds = scopedConcerts.map(concert => concert.id);
    const scopedIds = req.user?.role === 'ORGANIZER' ? concertIds : null;
    const orderWhere = getScopedOrderWhere(scopedIds);

    const totalRevenue = await Order.sum('totalAmount', { where: orderWhere }) || 0;

    const totalTicketsSold = await Ticket.count({
      where: { status: { [Op.ne]: 'CANCELLED' } },
      include: [{
        model: Order,
        where: orderWhere,
        attributes: []
      }]
    });

    const totalConcerts = await Concert.count({ where: concertWhere });
    const publishedConcerts = await Concert.count({ where: { ...concertWhere, status: 'PUBLISHED' } });
    const totalUsers = req.user?.role === 'ADMIN' ? await User.count() : 0;
    const audienceCount = req.user?.role === 'ADMIN' ? await User.count({ where: { role: 'AUDIENCE' } }) : 0;

    const metricWhere = scopedIds ? { concertId: { [Op.in]: scopedIds.length ? scopedIds : [null] } } : {};
    const traffic = await EventMetric.findOne({
      where: metricWhere,
      attributes: [
        [sequelize.fn('SUM', sequelize.col('page_views')), 'pageViews'],
        [sequelize.fn('SUM', sequelize.col('unique_visitors')), 'uniqueVisitors'],
        [sequelize.fn('AVG', sequelize.col('conversion_rate')), 'conversionRate']
      ],
      raw: true
    });

    const ordersByStatus = await Order.findAll({
      attributes: [
        'status',
        [sequelize.fn('COUNT', sequelize.col('id')), 'count']
      ],
      where: scopedIds ? { concertId: { [Op.in]: scopedIds.length ? scopedIds : [null] } } : {},
      group: ['status'],
      raw: true
    });

    const recentOrders = await Order.findAll({
      where: scopedIds ? { concertId: { [Op.in]: scopedIds.length ? scopedIds : [null] } } : {},
      include: [
        { model: User, attributes: ['id', 'email'], include: [{ model: UserProfile, as: 'profile', attributes: ['fullName'] }] },
        { model: Concert, attributes: ['title'] }
      ],
      order: [['createdAt', 'DESC']],
      limit: 10
    });

    const events = await buildEventSummaries(scopedConcerts.slice(0, 8));

    return res.json({
      overview: {
        totalRevenue: toNumber(totalRevenue),
        totalTicketsSold,
        totalConcerts,
        publishedConcerts,
        totalUsers,
        audienceCount,
        pageViews: toNumber(traffic?.pageViews),
        uniqueVisitors: toNumber(traffic?.uniqueVisitors),
        conversionRate: toNumber(traffic?.conversionRate)
      },
      ordersByStatus,
      recentOrders,
      events
    });
  } catch (err) {
    console.error('[Admin] Dashboard error:', err);
    return res.status(500).json({ error: 'Server error while loading dashboard metrics.' });
  }
};

/**
 * GET /api/admin/concerts/:id/revenue
 */
exports.getConcertRevenue = async (req, res) => {
  const { id } = req.params;

  if (!uuidRegex.test(id)) {
    return res.status(400).json({ error: 'Invalid concert id.' });
  }

  try {
    if (req.user?.role === 'ORGANIZER') {
      const concert = await Concert.findOne({ where: { id, createdBy: req.user.id } });
      if (!concert) {
        return res.status(404).json({ error: 'Concert not found for this organizer.' });
      }
    }

    const stats = await adminService.getConcertRevenueStats(id);
    return res.json(stats);
  } catch (err) {
    console.error('[Admin] Concert revenue error:', err);
    if (err.message === 'Concert khong ton tai.' || err.message.includes('tá»“n táº¡i')) {
      return res.status(404).json({ error: err.message });
    }
    return res.status(500).json({ error: 'Server error while loading concert revenue.' });
  }
};

/**
 * GET /api/admin/revenue-timeline
 */
exports.getRevenueTimeline = async (req, res) => {
  const days = parseInt(req.query.days, 10) || 30;

  try {
    const scope = req.user?.role === 'ORGANIZER' ? { createdBy: req.user.id } : {};
    const stats = await adminService.getRevenueTimelineStats(days, scope);
    return res.json(stats);
  } catch (err) {
    console.error('[Admin] Revenue timeline error:', err);
    return res.status(500).json({ error: 'Server error while loading revenue timeline.' });
  }
};

exports.listPendingConcerts = async (req, res) => {
  try {
    const concerts = await Concert.findAll({
      where: { status: 'PENDING_REVIEW' },
      include: [
        { model: TicketType, as: 'ticketTypes' },
        { model: User, as: 'creator', attributes: ['id', 'email', 'isVerified', 'status'], include: [{ model: UserProfile, as: 'profile', attributes: ['fullName'] }] }
      ],
      order: [['updatedAt', 'ASC'], ['createdAt', 'ASC']]
    });

    return res.json({ concerts });
  } catch (err) {
    console.error('[Admin] Pending concerts error:', err);
    return res.status(500).json({ error: 'Server error while loading pending concerts.' });
  }
};

exports.updateConcertApproval = async (req, res) => {
  const { id } = req.params;
  const { status, reason } = req.body;

  if (!uuidRegex.test(id)) {
    return res.status(400).json({ error: 'Invalid concert id.' });
  }
  if (!approvalStatuses.includes(status)) {
    return res.status(400).json({ error: 'Invalid approval status.' });
  }

  try {
    const concert = await Concert.findByPk(id, {
      include: [{ model: TicketType, as: 'ticketTypes' }]
    });
    if (!concert) {
      return res.status(404).json({ error: 'Concert not found.' });
    }

    concert.status = status;
    concert.updatedAt = new Date();
    await concert.save();

    if (status === 'PUBLISHED') {
      for (const ticketType of concert.ticketTypes || []) {
        await redis.set(`concert:${concert.id}:ticket:${ticketType.id}:stock`, ticketType.totalQuantity);
      }
    }

    if (concert.createdBy) {
      await Notification.create({
        userId: concert.createdBy,
        type: 'CONCERT_APPROVAL',
        channel: 'IN_APP',
        content: JSON.stringify({
          concertId: concert.id,
          title: concert.title,
          status,
          reason: reason || null
        }),
        status: 'SENT',
        sentAt: new Date()
      });
    }

    await deleteCache(`concerts:detail:${concert.id}`);
    await deleteCachePattern('concerts:list:*');

    return res.json({ message: 'Concert approval updated.', concert });
  } catch (err) {
    console.error('[Admin] Concert approval error:', err);
    return res.status(500).json({ error: 'Server error while updating concert approval.' });
  }
};

/**
 * GET /api/admin/users/summary
 */
exports.getUserSummary = async (req, res) => {
  try {
    const grouped = await User.findAll({
      attributes: [
        'role',
        [sequelize.fn('COUNT', sequelize.col('id')), 'count']
      ],
      group: ['role'],
      raw: true
    });

    const byRole = grouped.reduce((acc, item) => {
      acc[item.role] = toNumber(item.count);
      return acc;
    }, {});

    const totalUsers = await User.count();
    const suspendedUsers = await User.count({ where: { status: 'SUSPENDED' } });
    const verifiedCheckers = await User.count({ where: { role: 'CHECKER', isVerified: true } });

    return res.json({
      totalUsers,
      activeOrganizers: byRole.ORGANIZER || 0,
      verifiedCheckers,
      suspendedUsers,
      byRole
    });
  } catch (err) {
    console.error('[Admin] User summary error:', err);
    return res.status(500).json({ error: 'Server error while loading user summary.' });
  }
};

/**
 * GET /api/admin/users
 */
exports.listUsers = async (req, res) => {
  const page = parseInt(req.query.page, 10) || 1;
  const limit = parseInt(req.query.limit, 10) || 20;
  const offset = (page - 1) * limit;
  const { role, status } = req.query;

  try {
    const whereClause = {};
    if (role) whereClause.role = role;
    if (status) whereClause.status = status;

    const { count, rows } = await User.findAndCountAll({
      where: whereClause,
      attributes: ['id', 'email', 'role', 'status', 'lastActivityAt', 'isVerified', 'createdAt'],
      include: [{ model: UserProfile, as: 'profile', attributes: ['fullName', 'phone'] }],
      order: [['createdAt', 'DESC']],
      limit,
      offset
    });

    // Flatten profile for frontend
    const flattenedRows = rows.map(u => {
      const json = u.toJSON();
      json.fullName = json.profile?.fullName || null;
      json.phone = json.profile?.phone || null;
      delete json.profile;
      return json;
    });

    return res.json({
      users: flattenedRows,
      pagination: {
        total: count,
        page,
        limit,
        totalPages: Math.ceil(count / limit)
      }
    });
  } catch (err) {
    console.error('[Admin] List users error:', err);
    return res.status(500).json({ error: 'Server error while loading users.' });
  }
};

/**
 * POST /api/admin/users
 */
exports.createUser = async (req, res) => {
  const { email, password, fullName, phone, role = 'AUDIENCE', status = 'ACTIVE', isVerified = false } = req.body;

  if (!email || !password || !fullName) {
    return res.status(400).json({ error: 'email, password and fullName are required.' });
  }

  // Validate password: min 8 chars, has uppercase, lowercase, digit
  const isValidPassword = (pwd) => {
    const regex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}$/;
    return regex.test(pwd);
  };

  if (!isValidPassword(password)) {
    return res.status(400).json({ error: 'Password must be at least 8 characters and contain uppercase, lowercase, and digit.' });
  }

  // Validate fullName: 2-100 chars, not just whitespace
  const isValidFullName = (name) => {
    if (!name || typeof name !== 'string') return false;
    const trimmed = name.trim();
    return trimmed.length >= 2 && trimmed.length <= 100;
  };

  if (!isValidFullName(fullName)) {
    return res.status(400).json({ error: 'Full name must be 2-100 characters.' });
  }

  if (!userRoles.includes(role) || !userStatuses.includes(status)) {
    return res.status(400).json({ error: 'Invalid role or status.' });
  }

  try {
    const passwordHash = await bcrypt.hash(password, 10);

    const user = await sequelize.transaction(async (t) => {
      const newUser = await User.create({
        email,
        passwordHash,
        role,
        status,
        isVerified,
        lastActivityAt: new Date()
      }, { transaction: t });

      await UserProfile.create({
        userId: newUser.id,
        fullName,
        phone: phone || null
      }, { transaction: t });

      return newUser;
    });

    return res.status(201).json({
      user: {
        id: user.id,
        email: user.email,
        fullName,
        phone: phone || null,
        role: user.role,
        status: user.status,
        isVerified: user.isVerified
      }
    });
  } catch (err) {
    console.error('[Admin] Create user error:', err);
    if (err.name === 'SequelizeUniqueConstraintError') {
      return res.status(409).json({ error: 'Email already exists.' });
    }
    return res.status(500).json({ error: 'Server error while creating user.' });
  }
};

/**
 * PUT /api/admin/users/:id/role
 */
exports.updateUserRole = async (req, res) => {
  const { id } = req.params;
  const { role } = req.body;

  if (!uuidRegex.test(id)) {
    return res.status(400).json({ error: 'Invalid user id.' });
  }

  if (!userRoles.includes(role)) {
    return res.status(400).json({ error: 'Invalid role.' });
  }

  try {
    const user = await User.findByPk(id);
    if (!user) {
      return res.status(404).json({ error: 'User not found.' });
    }

    user.role = role;
    user.lastActivityAt = new Date();
    await user.save();

    return res.json({ message: 'Role updated successfully.', user: { id: user.id, email: user.email, role: user.role } });
  } catch (err) {
    console.error('[Admin] Update user role error:', err);
    return res.status(500).json({ error: 'Server error while updating role.' });
  }
};

/**
 * PATCH /api/admin/users/:id/status
 */
exports.updateUserStatus = async (req, res) => {
  const { id } = req.params;
  const { status, isVerified } = req.body;

  if (!uuidRegex.test(id)) {
    return res.status(400).json({ error: 'Invalid user id.' });
  }

  if (status && !userStatuses.includes(status)) {
    return res.status(400).json({ error: 'Invalid status.' });
  }

  try {
    const user = await User.findByPk(id);
    if (!user) {
      return res.status(404).json({ error: 'User not found.' });
    }

    if (status) user.status = status;
    if (typeof isVerified === 'boolean') user.isVerified = isVerified;
    user.lastActivityAt = new Date();
    await user.save();

    return res.json({
      message: 'User status updated successfully.',
      user: {
        id: user.id,
        email: user.email,
        role: user.role,
        status: user.status,
        isVerified: user.isVerified
      }
    });
  } catch (err) {
    console.error('[Admin] Update user status error:', err);
    return res.status(500).json({ error: 'Server error while updating user status.' });
  }
};

/**
 * PUT /api/admin/users/:id
 * Update user basic info and profile
 */
exports.updateUser = async (req, res) => {
  const { id } = req.params;
  const { email, fullName, phone } = req.body;

  if (!uuidRegex.test(id)) return res.status(400).json({ error: 'Invalid user id.' });

  try {
    const user = await User.findByPk(id, { include: [{ model: UserProfile, as: 'profile' }] });
    if (!user) return res.status(404).json({ error: 'User not found.' });

    // Check email uniqueness
    if (email && email !== user.email) {
      const exists = await User.findOne({ where: { email } });
      if (exists) return res.status(409).json({ error: 'Email already in use.' });
    }

    await sequelize.transaction(async (t) => {
      if (email) user.email = email;
      await user.save({ transaction: t });

      if (user.profile) {
        if (typeof fullName !== 'undefined') user.profile.fullName = fullName;
        if (typeof phone !== 'undefined') user.profile.phone = phone;
        await user.profile.save({ transaction: t });
      } else {
        await UserProfile.create({ userId: user.id, fullName: fullName || null, phone: phone || null }, { transaction: t });
      }
    });

    return res.json({ message: 'User updated successfully.' });
  } catch (err) {
    console.error('[Admin] Update user error:', err);
    return res.status(500).json({ error: 'Server error while updating user.' });
  }
};

/**
 * DELETE /api/admin/users/:id
 * Delete a user account
 */
exports.deleteUser = async (req, res) => {
  const { id } = req.params;
  if (!uuidRegex.test(id)) return res.status(400).json({ error: 'Invalid user id.' });

  try {
    const user = await User.findByPk(id);
    if (!user) return res.status(404).json({ error: 'User not found.' });

    await sequelize.transaction(async (t) => {
      await UserProfile.destroy({ where: { userId: id }, transaction: t });
      // Destroy assignments
      if (require('../../models').CheckerAssignment) {
        await require('../../models').CheckerAssignment.destroy({ where: { checkerId: id }, transaction: t });
      }
      await User.destroy({ where: { id }, transaction: t });
    });

    return res.json({ message: 'User deleted successfully.' });
  } catch (err) {
    console.error('[Admin] Delete user error:', err);
    return res.status(500).json({ error: 'Server error while deleting user.' });
  }
};

/**
 * GET /api/admin/orders
 */
exports.listOrders = async (req, res) => {
  const page = parseInt(req.query.page, 10) || 1;
  const limit = parseInt(req.query.limit, 10) || 20;
  const offset = (page - 1) * limit;
  const { status, concertId } = req.query;

  try {
    const whereClause = {};
    if (status) whereClause.status = status;
    if (concertId) whereClause.concertId = concertId;

    if (req.user?.role === 'ORGANIZER') {
      const concerts = await Concert.findAll({ where: { createdBy: req.user.id }, attributes: ['id'], raw: true });
      const concertIds = concerts.map(concert => concert.id);
      whereClause.concertId = { [Op.in]: concertIds.length ? concertIds : [null] };
    }

    const { count, rows } = await Order.findAndCountAll({
      where: whereClause,
      include: [
        { model: User, attributes: ['id', 'email'], include: [{ model: require('../../models').UserProfile, as: 'profile', attributes: ['fullName'] }] },
        { model: require('../../models').Guest, as: 'guest', attributes: ['id', 'name', 'email', 'phone'] },
        { model: Concert, attributes: ['id', 'title'] }
      ],
      order: [['createdAt', 'DESC']],
      limit,
      offset
    });

    // Map profile/guest back to frontend format
    const formattedRows = rows.map(order => {
      const o = order.toJSON();
      if (o.User && o.User.profile) o.User.fullName = o.User.profile.fullName;
      if (o.guest) o.guestName = o.guest.name;
      return o;
    });

    return res.json({
      orders: formattedRows,
      pagination: {
        total: count,
        page,
        limit,
        totalPages: Math.ceil(count / limit)
      }
    });
  } catch (err) {
    console.error('[Admin] List orders error:', err);
    return res.status(500).json({ error: 'Server error while loading orders.' });
  }
};

/**
 * GET /api/admin/orders/:id
 */
exports.getOrderDetails = async (req, res) => {
  const { id } = req.params;

  if (!uuidRegex.test(id)) {
    return res.status(400).json({ error: 'Invalid order id.' });
  }

  try {
    const order = await Order.findByPk(id, {
      include: [
        { model: User, attributes: ['id', 'email', 'phone'], include: [{ model: require('../../models').UserProfile, as: 'profile', attributes: ['fullName'] }] },
        { model: require('../../models').Guest, as: 'guest', attributes: ['id', 'name', 'email', 'phone'] },
        { model: Concert, attributes: ['id', 'title', 'eventDate', 'createdBy'], include: [{ model: require('../../models').Venue, as: 'venue' }] },
        {
          model: OrderItem,
          as: 'items',
          include: [{ model: TicketType, attributes: ['name', 'zoneId'] }]
        },
        {
          model: Ticket,
          attributes: ['id', 'qrCode', 'status']
        }
      ]
    });

    if (!order) {
      return res.status(404).json({ error: 'Order not found.' });
    }

    if (req.user?.role === 'ORGANIZER' && order.Concert?.createdBy !== req.user.id) {
      return res.status(404).json({ error: 'Order not found for this organizer.' });
    }

    const o = order.toJSON();
    if (o.User && o.User.profile) o.User.fullName = o.User.profile.fullName;
    if (o.guest) { o.guestName = o.guest.name; o.guestEmail = o.guest.email; }
    if (o.Concert && o.Concert.venue) o.Concert.venue = o.Concert.venue.name;

    return res.json({ order: o });
  } catch (err) {
    console.error('[Admin] Get order details error:', err);
    return res.status(500).json({ error: 'Server error while loading order details.' });
  }
};

/**
 * GET /api/admin/checkers
 * List all CHECKER users with their assigned concerts
 */
exports.listCheckers = async (req, res) => {
  const page = parseInt(req.query.page, 10) || 1;
  const limit = parseInt(req.query.limit, 10) || 20;
  const offset = (page - 1) * limit;

  try {
    const { count, rows } = await User.findAndCountAll({
      where: { role: 'CHECKER' },
      attributes: ['id', 'email', 'status', 'createdAt'],
      include: [
        { model: UserProfile, as: 'profile', attributes: ['fullName', 'phone'] },
        { model: CheckerAssignment, as: 'assignments', attributes: ['id', 'concertId'], include: [{ model: Concert, attributes: ['id', 'title', 'eventDate'] }] }
      ],
      order: [['createdAt', 'DESC']],
      limit,
      offset
    });

    const flattenedRows = rows.map(u => {
      const json = u.toJSON();
      json.fullName = json.profile?.fullName || null;
      json.phone = json.profile?.phone || null;
      json.assignedConcerts = (json.assignments || []).map(a => ({
        id: a.Concert?.id,
        title: a.Concert?.title,
        eventDate: a.Concert?.eventDate
      }));
      delete json.profile;
      delete json.assignments;
      return json;
    });

    return res.json({
      checkers: flattenedRows,
      pagination: {
        total: count,
        page,
        limit,
        totalPages: Math.ceil(count / limit)
      }
    });
  } catch (err) {
    console.error('[Admin] List checkers error:', err);
    return res.status(500).json({ error: 'Server error while loading checkers.' });
  }
};

/**
 * GET /api/admin/checkers/:id/concerts
 * Get assigned concerts for a specific checker
 */
exports.getCheckerConcerts = async (req, res) => {
  const { id } = req.params;

  if (!uuidRegex.test(id)) {
    return res.status(400).json({ error: 'Invalid checker id.' });
  }

  try {
    const user = await User.findOne({
      where: { id, role: 'CHECKER' },
      attributes: ['id', 'email', 'status'],
      include: [
        { model: UserProfile, as: 'profile', attributes: ['fullName', 'phone'] },
        { model: CheckerAssignment, as: 'assignments', attributes: ['concertId'], include: [{ model: Concert, attributes: ['id', 'title', 'eventDate', 'status'] }] }
      ]
    });

    if (!user) {
      return res.status(404).json({ error: 'Checker not found.' });
    }

    const json = user.toJSON();
    return res.json({
      id: json.id,
      email: json.email,
      fullName: json.profile?.fullName,
      phone: json.profile?.phone,
      status: json.status,
      assignedConcerts: (json.assignments || []).map(a => a.Concert)
    });
  } catch (err) {
    console.error('[Admin] Get checker concerts error:', err);
    return res.status(500).json({ error: 'Server error while loading checker concerts.' });
  }
};

/**
 * POST /api/admin/checkers/:id/assign-concerts
 * Assign concerts to a checker (replaces existing assignments)
 */
exports.assignCheckerConcerts = async (req, res) => {
  const { id } = req.params;
  const { concertIds = [] } = req.body;

  if (!uuidRegex.test(id)) {
    return res.status(400).json({ error: 'Invalid checker id.' });
  }

  if (!Array.isArray(concertIds)) {
    return res.status(400).json({ error: 'concertIds must be an array.' });
  }

  // Validate all concert IDs are valid UUIDs
  for (const cid of concertIds) {
    if (!uuidRegex.test(cid)) {
      return res.status(400).json({ error: `Invalid concert id: ${cid}` });
    }
  }

  try {
    const user = await User.findOne({ where: { id, role: 'CHECKER' } });
    if (!user) {
      return res.status(404).json({ error: 'Checker not found.' });
    }

    // Verify all concerts exist
    if (concertIds.length > 0) {
      const concerts = await Concert.findAll({ where: { id: { [Op.in]: concertIds } } });
      if (concerts.length !== concertIds.length) {
        return res.status(400).json({ error: 'One or more concerts do not exist.' });
      }
    }

    // Use transaction to delete old assignments and create new ones
    await sequelize.transaction(async (t) => {
      // Delete existing assignments
      await CheckerAssignment.destroy({ where: { checkerId: id }, transaction: t });

      // Create new assignments
      if (concertIds.length > 0) {
        const assignments = concertIds.map(concertId => ({
          checkerId: id,
          concertId,
          assignedBy: req.user.id
        }));
        await CheckerAssignment.bulkCreate(assignments, { transaction: t });
      }
    });

    return res.json({
      message: 'Checker concert assignments updated successfully.',
      checkerId: id,
      assignedConcertCount: concertIds.length
    });
  } catch (err) {
    console.error('[Admin] Assign checker concerts error:', err);
    return res.status(500).json({ error: 'Server error while assigning concerts.' });
  }
};

/**
 * DELETE /api/admin/checkers/:id/concerts/:concertId
 * Remove a specific concert assignment from a checker
 */
exports.removeCheckerConcert = async (req, res) => {
  const { id, concertId } = req.params;

  if (!uuidRegex.test(id) || !uuidRegex.test(concertId)) {
    return res.status(400).json({ error: 'Invalid checker id or concert id.' });
  }

  try {
    const assignment = await CheckerAssignment.findOne({
      where: { checkerId: id, concertId }
    });

    if (!assignment) {
      return res.status(404).json({ error: 'Assignment not found.' });
    }

    await assignment.destroy();

    return res.json({ message: 'Concert assignment removed successfully.' });
  } catch (err) {
    console.error('[Admin] Remove checker concert error:', err);
    return res.status(500).json({ error: 'Server error while removing assignment.' });
  }
};
