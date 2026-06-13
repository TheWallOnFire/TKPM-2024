const { Order, OrderItem, Concert, TicketType, Ticket, Venue, sequelize } = require('../models');
const { Op } = require('sequelize');

const paidStatuses = ['PAID', 'COMPLETED'];

class AdminService {
  /**
   * Get detailed revenue and check-in stats for a specific concert.
   */
  async getConcertRevenueStats(concertId) {
    const concert = await Concert.findByPk(concertId, {
      include: [
        { model: TicketType, as: 'ticketTypes', attributes: ['id', 'name', 'price', 'totalQuantity', 'zoneId'] },
        { model: Venue, as: 'venue' }
      ]
    });

    if (!concert) {
      throw new Error('Concert không tồn tại.');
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
        where: { concertId: concertId, status: { [Op.in]: paidStatuses } },
        attributes: []
      }],
      group: ['ticketTypeId'],
      raw: true
    });

    // Map ticket type names
    const typeMap = {};
    if (concert.ticketTypes) {
      concert.ticketTypes.forEach(tt => {
        typeMap[tt.id] = { name: tt.name, price: tt.price, totalQuantity: tt.totalQuantity, zoneId: tt.zoneId };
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
    const orderCount = await Order.count({ where: { concertId: concertId, status: { [Op.in]: paidStatuses } } });

    // Fill rate per zone — compute sold from OrderItem aggregation
    const soldByTicketType = await OrderItem.findAll({
      attributes: [
        'ticketTypeId',
        [sequelize.fn('SUM', sequelize.col('quantity')), 'totalSold']
      ],
      include: [{
        model: Order,
        where: { concertId: concertId, status: { [Op.in]: [...paidStatuses, 'SUCCESS'] } },
        attributes: []
      }],
      group: ['ticketTypeId'],
      raw: true
    });
    const soldMap = {};
    soldByTicketType.forEach(r => { soldMap[r.ticketTypeId] = parseInt(r.totalSold || 0); });

    const fillRate = concert.ticketTypes.map(tt => {
      const sold = soldMap[tt.id] || 0;
      const remaining = Math.max(0, tt.totalQuantity - sold);
      return {
        ticketTypeId: tt.id,
        name: tt.name,
        zoneId: tt.zoneId,
        totalQuantity: tt.totalQuantity,
        sold,
        remaining,
        fillPercent: tt.totalQuantity > 0 ? Math.round((sold / tt.totalQuantity) * 100) : 0
      };
    });

    const overallFillPercent = (() => {
      const totalCap = concert.ticketTypes.reduce((s, tt) => s + tt.totalQuantity, 0);
      const totalSold = concert.ticketTypes.reduce((s, tt) => s + (soldMap[tt.id] || 0), 0);
      return totalCap > 0 ? Math.round((totalSold / totalCap) * 100) : 0;
    })();

    // Check-in statistics
    const totalCheckedIn = await Ticket.count({
      where: { status: 'USED' },
      include: [{ model: Order, where: { concertId: concertId }, attributes: [] }]
    });

    const totalValidTickets = await Ticket.count({
      where: { status: { [Op.in]: ['VALID', 'USED'] } },
      include: [{ model: Order, where: { concertId: concertId }, attributes: [] }]
    });

    return {
      concert: {
        id: concert.id,
        title: concert.title,
        venue: concert.venue?.name || null,
        eventDate: concert.eventDate,
        status: concert.status
      },
      revenue: {
        total: totalRevenue,
        totalSold,
        orderCount,
        breakdown
      },
      fillRate: {
        overall: overallFillPercent,
        byZone: fillRate
      },
      checkin: {
        totalCheckedIn,
        totalValidTickets,
        checkinPercent: totalValidTickets > 0 ? Math.round((totalCheckedIn / totalValidTickets) * 100) : 0
      }
    };
  }

  /**
   * Get daily revenue timeline over a period of days.
   */
  async getRevenueTimelineStats(days, concertScope = {}) {
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);
    startDate.setHours(0, 0, 0, 0);

    const scopedConcerts = Object.keys(concertScope).length
      ? await Concert.findAll({ where: concertScope, attributes: ['id'], raw: true })
      : null;
    const concertIds = scopedConcerts ? scopedConcerts.map(concert => concert.id) : null;
    const scopedConcertFilter = concertIds ? { concertId: { [Op.in]: concertIds.length ? concertIds : [null] } } : {};

    // Daily revenue from paid orders
    const dailyRevenue = await Order.findAll({
      attributes: [
        [sequelize.fn('DATE', sequelize.col('paid_at')), 'date'],
        [sequelize.fn('SUM', sequelize.col('total_amount')), 'revenue'],
        [sequelize.fn('COUNT', sequelize.col('id')), 'orderCount']
      ],
      where: {
        ...scopedConcertFilter,
        status: { [Op.in]: paidStatuses },
        paidAt: { [Op.gte]: startDate }
      },
      group: [sequelize.fn('DATE', sequelize.col('paid_at'))],
      order: [[sequelize.fn('DATE', sequelize.col('paid_at')), 'ASC']],
      raw: true
    });

    // Tickets sold per day
    const dailyTickets = await Ticket.findAll({
      attributes: [
        [sequelize.fn('DATE', sequelize.col('Ticket.createdAt')), 'date'],
        [sequelize.fn('COUNT', sequelize.col('Ticket.id')), 'ticketCount']
      ],
      include: [{
        model: Order,
        where: { ...scopedConcertFilter, status: { [Op.in]: paidStatuses }, paidAt: { [Op.gte]: startDate } },
        attributes: []
      }],
      group: [sequelize.fn('DATE', sequelize.col('Ticket.createdAt'))],
      order: [[sequelize.fn('DATE', sequelize.col('Ticket.createdAt')), 'ASC']],
      raw: true
    });

    // Revenue per concert (top performers)
    const revenueByConcert = await Order.findAll({
      attributes: [
        'concertId',
        [sequelize.fn('SUM', sequelize.col('total_amount')), 'revenue'],
        [sequelize.fn('COUNT', sequelize.col('Order.id')), 'orderCount']
      ],
      where: { ...scopedConcertFilter, status: { [Op.in]: paidStatuses } },
      include: [{ model: Concert, attributes: ['title', 'eventDate'], include: [{ model: Venue, as: 'venue', attributes: ['name'] }] }],
      group: ['concertId', 'Concert.id', 'Concert->venue.id'],
      order: [[sequelize.fn('SUM', sequelize.col('total_amount')), 'DESC']],
      limit: 10,
      raw: true
    });

    // Summary totals
    const periodRevenue = dailyRevenue.reduce((sum, d) => sum + parseFloat(d.revenue || 0), 0);
    const periodOrders = dailyRevenue.reduce((sum, d) => sum + parseInt(d.orderCount || 0), 0);

    return {
      period: { days, startDate, endDate: new Date() },
      summary: {
        totalRevenue: periodRevenue,
        totalOrders: periodOrders,
        avgDailyRevenue: days > 0 ? Math.round(periodRevenue / days) : 0
      },
      dailyRevenue,
      dailyTickets,
      topConcerts: revenueByConcert
    };
  }
}

module.exports = new AdminService();
