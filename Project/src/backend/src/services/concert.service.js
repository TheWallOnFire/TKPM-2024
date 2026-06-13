const { Concert, TicketType, Order, OrderItem, Ticket, Venue, sequelize } = require('../models');
const { deleteCache, deleteCachePattern, redis } = require('../config/redis');
const notificationDispatcher = require('./notification/NotificationDispatcher');

class ConcertService {
  /**
   * Cancel a concert, refund all paid orders, cancel valid tickets,
   * restore stock, and notify users.
   */
  async cancelConcert(concertId, io) {
    const transaction = await sequelize.transaction();

    try {
      const concert = await Concert.findByPk(concertId, {
        include: [
          { model: TicketType, as: 'ticketTypes' },
          { model: Venue, as: 'venue' }
        ],
        transaction
      });
      
      if (!concert) {
        await transaction.rollback();
        throw new Error('Concert không tồn tại.');
      }

      if (concert.status === 'CANCELLED') {
        await transaction.rollback();
        throw new Error('Concert đã được hủy trước đó.');
      }

      // 1. Set concert status to CANCELLED
      concert.status = 'CANCELLED';
      concert.updatedAt = new Date();
      await concert.save({ transaction });

      // 2. Find all PAID orders for this concert and refund them
      const paidOrders = await Order.findAll({
        where: { concertId: concertId, status: 'PAID' },
        include: [
          { model: require('../models').User, attributes: ['id', 'email'], include: [{ model: require('../models').UserProfile, as: 'profile', attributes: ['fullName'] }] },
          { model: OrderItem, as: 'items' }
        ],
        transaction
      });

      let totalRefundedOrders = 0;
      let totalRefundedTickets = 0;
      const affectedUserIds = new Set();
      const notificationPromises = [];
      const venueName = concert.venue?.name || 'N/A';

      for (const order of paidOrders) {
        // Update order status to REFUNDED
        order.status = 'REFUNDED';
        await order.save({ transaction });
        totalRefundedOrders++;

        if (order.User) {
          affectedUserIds.add(order.User.id);
          const userFullName = order.User.profile?.fullName || order.User.email;
          
          // Prepare notification payload
          notificationPromises.push(
            notificationDispatcher.dispatch({
              userId: order.User.id,
              email: order.User.email,
              type: 'CONCERT_CANCELLED',
              subject: `[TicketBox] Concert "${concert.title}" đã bị hủy — Hoàn tiền đơn hàng`,
              content: `Xin chào ${userFullName},\n\nThông báo: Concert "${concert.title}" tại ${venueName} ngày ${concert.eventDate.toLocaleString('vi-VN')} đã bị hủy. Đơn hàng #${order.id.substring(0, 8)} của bạn (${parseFloat(order.totalAmount).toLocaleString('vi-VN')}đ) đã được hoàn tiền tự động. Chúng tôi xin lỗi vì sự bất tiện này.`
            })
          );
        }

        // Restore stock in Redis (no DB remainingQuantity to increment in 3NF)
        for (const item of order.items) {
          const stockKey = `concert:${concertId}:ticket:${item.ticketTypeId}:stock`;
          await redis.incrby(stockKey, item.quantity);

          const userLimitKey = `user:${order.userId}:concert:${concertId}:ticket:${item.ticketTypeId}:purchased`;
          await redis.decrby(userLimitKey, item.quantity);
        }
      }

      // 3. Cancel all VALID tickets for this concert
      const validTickets = await Ticket.findAll({
        where: { status: 'VALID' },
        include: [{
          model: Order,
          where: { concertId: concertId }
        }],
        transaction
      });

      for (const ticket of validTickets) {
        ticket.status = 'CANCELLED';
        await ticket.save({ transaction });
        totalRefundedTickets++;
      }

      // 4. Also handle PENDING orders (cancel them too)
      await Order.update(
        { status: 'CANCELLED' },
        { where: { concertId: concertId, status: 'PENDING' }, transaction }
      );

      await transaction.commit();

      // 5. Send notifications to all affected users (outside transaction)
      if (notificationPromises.length > 0) {
        Promise.allSettled(notificationPromises).then((results) => {
          console.log(`[ConcertService] Dispatched ${results.length} cancellation notifications.`);
        });
      }

      // 6. Invalidate caches
      await deleteCache(`concerts:detail:${concertId}`);
      await deleteCachePattern('concerts:list:*');
      await deleteCachePattern(`concerts:ticket-types:${concertId}`);

      // 7. Emit Socket.IO event
      if (io) {
        io.to(`concert:${concertId}`).emit('concertCancelled', {
          concertId: concertId,
          title: concert.title,
          message: `Concert "${concert.title}" đã bị hủy bởi ban tổ chức.`
        });
      }

      return {
        concertId,
        concertTitle: concert.title,
        totalRefundedOrders,
        totalRefundedTickets,
        totalAffectedUsers: affectedUserIds.size
      };
    } catch (err) {
      if (!transaction.finished) {
        await transaction.rollback();
      }
      throw err;
    }
  }
}

module.exports = new ConcertService();
