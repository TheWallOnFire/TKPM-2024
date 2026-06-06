const { Concert, TicketType, Order, OrderItem, Ticket, EventMetric, Venue, sequelize } = require('../../models');
const { Op } = require('sequelize');

const paidStatuses = ['PAID', 'COMPLETED'];

function getOrganizerConcertWhere(req) {
  if (req.user?.role === 'ORGANIZER') {
    return { createdBy: req.user.id };
  }

  if (req.query.organizerId) {
    return { createdBy: req.query.organizerId };
  }

  return {};
}

function toNumber(value) {
  return Number(value || 0);
}

async function summarizeConcert(concert) {
  const ticketTypes = concert.ticketTypes || [];
  const totalCapacity = ticketTypes.reduce((sum, type) => sum + toNumber(type.totalQuantity), 0);

  // Compute sold from OrderItem instead of remainingQuantity
  const soldCount = await OrderItem.sum('quantity', {
    include: [{ model: Order, where: { concertId: concert.id, status: { [Op.in]: [...paidStatuses, 'SUCCESS'] } }, attributes: [] }]
  }) || 0;
  const remaining = Math.max(0, totalCapacity - soldCount);

  const revenue = await Order.sum('totalAmount', {
    where: { concertId: concert.id, status: { [Op.in]: paidStatuses } }
  }) || 0;
  const ticketCount = await Ticket.count({
    where: { status: { [Op.ne]: 'CANCELLED' } },
    include: [{ model: Order, where: { concertId: concert.id, status: { [Op.in]: paidStatuses } }, attributes: [] }]
  });
  const traffic = await EventMetric.findOne({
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
    remaining,
    sold: Math.max(soldCount, ticketCount),
    revenue: toNumber(revenue),
    fillPercent: totalCapacity > 0 ? Math.round((soldCount / totalCapacity) * 100) : 0,
    pageViews: toNumber(traffic?.pageViews),
    uniqueVisitors: toNumber(traffic?.uniqueVisitors),
    conversionRate: toNumber(traffic?.conversionRate),
    ticketTypes
  };
}

exports.getDashboard = async (req, res) => {
  try {
    const where = getOrganizerConcertWhere(req);
    const concerts = await Concert.findAll({
      where,
      include: [{ model: TicketType, as: 'ticketTypes' }, { model: Venue, as: 'venue' }],
      order: [['eventDate', 'ASC']]
    });
    const concertIds = concerts.map(concert => concert.id);
    const concertFilter = { concertId: { [Op.in]: concertIds.length ? concertIds : [null] } };
    const paidOrderWhere = { ...concertFilter, status: { [Op.in]: paidStatuses } };

    const totalRevenue = await Order.sum('totalAmount', { where: paidOrderWhere }) || 0;
    const totalTicketsSold = await Ticket.count({
      where: { status: { [Op.ne]: 'CANCELLED' } },
      include: [{ model: Order, where: paidOrderWhere, attributes: [] }]
    });
    const traffic = await EventMetric.findOne({
      where: concertFilter,
      attributes: [
        [sequelize.fn('SUM', sequelize.col('page_views')), 'pageViews'],
        [sequelize.fn('SUM', sequelize.col('unique_visitors')), 'uniqueVisitors'],
        [sequelize.fn('AVG', sequelize.col('conversion_rate')), 'conversionRate']
      ],
      raw: true
    });

    const salesTimeline = await Order.findAll({
      attributes: [
        [sequelize.fn('DATE', sequelize.col('paid_at')), 'date'],
        [sequelize.fn('SUM', sequelize.col('total_amount')), 'revenue'],
        [sequelize.fn('COUNT', sequelize.col('id')), 'orderCount']
      ],
      where: paidOrderWhere,
      group: [sequelize.fn('DATE', sequelize.col('paid_at'))],
      order: [[sequelize.fn('DATE', sequelize.col('paid_at')), 'ASC']],
      raw: true
    });

    const events = await Promise.all(concerts.map(summarizeConcert));

    return res.json({
      overview: {
        totalRevenue: toNumber(totalRevenue),
        totalTicketsSold,
        totalEvents: concerts.length,
        publishedEvents: concerts.filter(concert => concert.status === 'PUBLISHED').length,
        pageViews: toNumber(traffic?.pageViews),
        uniqueVisitors: toNumber(traffic?.uniqueVisitors),
        conversionRate: toNumber(traffic?.conversionRate)
      },
      salesTimeline,
      events
    });
  } catch (err) {
    console.error('[Organizer] Dashboard error:', err);
    return res.status(500).json({ error: 'Server error while loading organizer dashboard.' });
  }
};

exports.listEvents = async (req, res) => {
  try {
    const concerts = await Concert.findAll({
      where: getOrganizerConcertWhere(req),
      include: [{ model: TicketType, as: 'ticketTypes' }, { model: Venue, as: 'venue' }],
      order: [['eventDate', 'ASC']]
    });

    const events = await Promise.all(concerts.map(summarizeConcert));
    return res.json({ events });
  } catch (err) {
    console.error('[Organizer] Events error:', err);
    return res.status(500).json({ error: 'Server error while loading organizer events.' });
  }
};
