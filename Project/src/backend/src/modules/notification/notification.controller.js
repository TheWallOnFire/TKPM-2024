const { Notification } = require('../../models');

/**
 * GET /api/notifications
 * Token — Danh sách thông báo của user hiện tại
 */
exports.listNotifications = async (req, res) => {
  const userId = req.user.id;
  const page = parseInt(req.query.page) || 1;
  const limit = parseInt(req.query.limit) || 20;
  const offset = (page - 1) * limit;

  try {
    const { count, rows } = await Notification.findAndCountAll({
      where: { userId },
      order: [['createdAt', 'DESC']],
      limit,
      offset
    });

    const unreadCount = await Notification.count({
      where: { userId, status: { [require('sequelize').Op.ne]: 'READ' } }
    });

    return res.json({
      notifications: rows,
      unreadCount,
      pagination: {
        total: count,
        page,
        limit,
        totalPages: Math.ceil(count / limit)
      }
    });
  } catch (err) {
    console.error('[Notification] List error:', err);
    return res.status(500).json({ error: 'Lỗi server khi lấy danh sách thông báo.' });
  }
};

/**
 * PUT /api/notifications/:id/read
 * Token — Đánh dấu thông báo đã đọc
 */
exports.markAsRead = async (req, res) => {
  const { id } = req.params;
  const userId = req.user.id;

  try {
    const notification = await Notification.findOne({
      where: { id, userId }
    });

    if (!notification) {
      return res.status(404).json({ error: 'Thông báo không tồn tại.' });
    }

    notification.status = 'READ';
    await notification.save();

    return res.json({ message: 'Đã đánh dấu đọc.', notification });
  } catch (err) {
    console.error('[Notification] Mark read error:', err);
    return res.status(500).json({ error: 'Lỗi server.' });
  }
};
