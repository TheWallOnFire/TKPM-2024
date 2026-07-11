const { Order, OrderItem, TicketType, Concert, Ticket, Venue, sequelize } = require('../../models');
const { redis } = require('../../config/redis');
const { deleteCache, deleteCachePattern } = require('../../config/redis');
const { orderCreationQueue } = require('../../config/queue');
const { createPaymentLink } = require('../../services/paymentService');

const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const ORDER_EXPIRY_MS = 15 * 60 * 1000; // 15 minutes

const LUA_SCRIPT_RESERVE_TICKET = `
  local stockKey = KEYS[1]
  local userLimitKey = KEYS[2]

  local quantity = tonumber(ARGV[1])
  local maxPerUser = tonumber(ARGV[2])
  local initialStock = tonumber(ARGV[3])

  local currentStock = redis.call('GET', stockKey)
  if currentStock == false then
    redis.call('SET', stockKey, initialStock)
    currentStock = initialStock
  else
    currentStock = tonumber(currentStock)
  end

  if currentStock < quantity then
    return -1
  end

  local currentUserCount = redis.call('GET', userLimitKey)
  if currentUserCount == false then
    currentUserCount = 0
  else
    currentUserCount = tonumber(currentUserCount)
  end

  if maxPerUser > 0 and (currentUserCount + quantity) > maxPerUser then
    return -2
  end

  redis.call('DECRBY', stockKey, quantity)
  redis.call('INCRBY', userLimitKey, quantity)

  return 1
`;

/**
 * POST /api/orders
 * Token — Tạo đơn hàng mua vé
 * Sử dụng Redis atomic decrement để chống tranh chấp vé,
 * Idempotency key để chống trùng đơn,
 * BullMQ delay để tự hủy đơn hết hạn.
 */
exports.createOrder = async (req, res) => {
  const { concertId, items, idempotencyKey } = req.body;
  const userId = req.user ? req.user.id : null;

  if (!userId) {
    return res.status(401).json({ error: 'Bắt buộc phải đăng nhập để tạo đơn hàng.' });
  }

  if (!concertId || !items || !Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: 'Thiếu thông tin: concertId và items (mảng [{ticketTypeId, quantity}]).' });
  }

  if (!idempotencyKey) {
    return res.status(400).json({ error: 'Thiếu idempotencyKey để đảm bảo không trùng đơn hàng.' });
  }

  // Check idempotency — if order already exists with this key, return it
  try {
    const existingOrder = await Order.findOne({
      where: { idempotencyKey },
      include: [{ model: OrderItem, as: 'items' }]
    });
    if (existingOrder) {
      return res.status(200).json({
        message: 'Đơn hàng đã được tạo trước đó (idempotent).',
        order: existingOrder
      });
    }

    // Check if user already has an active pending/validating order
    const { Op } = require('sequelize');
    const activeOrder = await Order.findOne({
      where: {
        userId,
        status: ['PENDING', 'VALIDATING'],
        idempotencyKey: { [Op.ne]: idempotencyKey }
      }
    });

    if (activeOrder) {
      return res.status(400).json({ error: 'Bạn đang có một đơn hàng chờ thanh toán. Vui lòng hoàn tất hoặc huỷ đơn hàng cũ trước khi tạo mới.' });
    }
  } catch (err) {
    console.error('[Order] Check existing/active order error:', err);
  }

  // Validate concert
  const concert = await Concert.findByPk(concertId);
  if (!concert || concert.status !== 'PUBLISHED') {
    return res.status(400).json({ error: 'Concert không tồn tại hoặc chưa mở bán.' });
  }

  // Check sale window
  const now = new Date();
  if (now < new Date(concert.saleStartDate)) {
    return res.status(400).json({ error: 'Concert chưa mở bán vé.' });
  }

  // External Validation Check
  const validationUrl = process.env.VALIDATION_API_URL;
  if (validationUrl) {
    try {
      const response = await fetch(validationUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId, concertId, items })
      });
      if (!response.ok) {
        let errorMsg = 'Đơn hàng không thỏa mãn điều kiện validation từ hệ thống ngoài.';
        try {
          const errorData = await response.json();
          if (errorData.message) errorMsg = errorData.message;
        } catch (e) {
          // Ignore parse errors, fallback to default error message
        }
        return res.status(400).json({ error: errorMsg });
      }
    } catch (err) {
      console.error('[Order] External validation error:', err);
      return res.status(500).json({ error: 'Lỗi kết nối đến server validation.' });
    }
  }

  const redisKeysToRevert = []; // Track redis decrements for rollback

  try {
    let totalAmount = 0;
    const orderItems = [];

    // Pre‑validation: ensure total requested quantity per ticket type does not exceed maxPerUser
    const requestedMap = {};
    for (const { ticketTypeId, quantity } of items) {
      if (!requestedMap[ticketTypeId]) requestedMap[ticketTypeId] = 0;
      requestedMap[ticketTypeId] += quantity;
    }

    for (const [ticketTypeId, totalQty] of Object.entries(requestedMap)) {
      const ticketType = await TicketType.findOne({
        where: { id: ticketTypeId, concertId }
      });
      if (!ticketType) {
        throw { status: 404, message: `Loại vé ${ticketTypeId} không tồn tại cho concert này.` };
      }
      const maxPerUser = ticketType.maxPerUser;
      if (maxPerUser && maxPerUser > 0) {
        const userLimitKey = `user:${userId}:concert:${concertId}:ticket:${ticketTypeId}:purchased`;
        const existing = await redis.get(userLimitKey);
        const existingCount = existing ? parseInt(existing, 10) : 0;
        if (existingCount + totalQty > maxPerUser) {
          throw {
            status: 400,
            message: `Bạn đã vượt giới hạn tối đa ${maxPerUser} vé/tài khoản cho loại "${ticketType.name}".`
          };
        }
      }
    }

    for (const item of items) {
      const { ticketTypeId, quantity } = item;
      if (!ticketTypeId || !quantity || quantity < 1) {
        throw { status: 400, message: 'Mỗi item cần có ticketTypeId và quantity >= 1.' };
      }

      // Fetch ticket type
      const ticketType = await TicketType.findOne({
        where: { id: ticketTypeId, concertId }
      });
      console.log('TICKET TYPE IN SECOND LOOP:', ticketType);

      if (!ticketType) {
        throw { status: 404, message: `Loại vé ${ticketTypeId} không tồn tại cho concert này.` };
      }

      const stockKey = `concert:${concertId}:ticket:${ticketTypeId}:stock`;
      const userLimitKey = `user:${userId}:concert:${concertId}:ticket:${ticketTypeId}:purchased`;

      // Initialize userLimitKey if not exists to ensure atomic check
      const limitExists = await redis.exists(userLimitKey);
      if (!limitExists) {
        const existingCount = await OrderItem.sum('quantity', {
          include: [{
            model: Order,
            where: {
              userId,
              concertId,
              status: ['PAID', 'PENDING', 'VALIDATING', 'SUCCESS']
            },
            attributes: []
          }],
          where: { ticketTypeId }
        }) || 0;
        await redis.set(userLimitKey, existingCount);
      }

      // Calculate actual available stock (remaining - reserved) for initialStock
      const reservedCount = await OrderItem.sum('quantity', {
        include: [{
          model: Order,
          where: { concertId, status: ['PENDING', 'VALIDATING', 'SUCCESS'] },
          attributes: []
        }],
        where: { ticketTypeId }
      }) || 0;
      const initialStock = Math.max(0, ticketType.totalQuantity - reservedCount);

      const result = await redis.eval(
        LUA_SCRIPT_RESERVE_TICKET,
        2,
        stockKey,
        userLimitKey,
        quantity,
        ticketType.maxPerUser || 0,
        initialStock
      );

      if (result === -1) {
        throw {
          status: 400,
          message: `Vé "${ticketType.name}" đã hết hoặc không đủ số lượng.`
        };
      }

      if (result === -2) {
        throw {
          status: 400,
          message: `Bạn đã vượt giới hạn tối đa ${ticketType.maxPerUser} vé/tài khoản cho loại "${ticketType.name}".`
        };
      }

      redisKeysToRevert.push({ stockKey, userLimitKey, quantity });


      const unitPrice = parseFloat(ticketType.price);
      totalAmount += unitPrice * quantity;

      orderItems.push({
        ticketTypeId,
        quantity,
        unitPrice
      });
    }

    const crypto = require('crypto');
    const orderId = crypto.randomUUID();

    const payload = {
      orderId,
      userId,
      concertId,
      totalAmount,
      idempotencyKey,
      now: now.toISOString(),
      orderItems,
      redisKeysToRevert
    };

    // Push to creation queue
    await orderCreationQueue.add('create-order', payload, {
      jobId: `create-order-${orderId}`
    });

    return res.status(201).json({
      message: `Yêu cầu tạo đơn hàng đã được ghi nhận. Bạn có ${ORDER_EXPIRY_MS / 60000} phút để thanh toán.`,
      order: {
        id: orderId,
        userId,
        concertId,
        totalAmount,
        status: 'PENDING',
        idempotencyKey,
        createdAt: now,
        items: orderItems
      }
    });
  } catch (err) {

    // Revert Redis decrements on failure
    for (const { stockKey, userLimitKey, quantity } of redisKeysToRevert) {
      await redis.incrby(stockKey, quantity);
      await redis.decrby(userLimitKey, quantity);
    }

    if (err.status) {
      return res.status(err.status).json({ error: err.message });
    }
    console.error('[Order] Create error:', err.stack || err);
    return res.status(500).json({ error: 'Lỗi server khi tạo đơn hàng.' });
  }
};

/**
 * GET /api/orders
 * Token — Danh sách đơn hàng của user hiện tại với bộ lọc động (Transaction History)
 */
exports.listOrders = async (req, res) => {
  const prisma = require('../../config/prisma');
  const userId = req.user.id;
  const page = parseInt(req.query.page) || 1;
  const limit = parseInt(req.query.limit) || 10;
  const offset = (page - 1) * limit;

  // Lấy các tham số lọc từ query
  const { search, paymentMethod, status, minAmount, maxAmount, fromDate, toDate } = req.query;

  try {
    const whereClause = { user_id: userId };

    if (search) {
      whereClause.OR = [
        { id: { equals: search } }, // Prisma yêu cầu UUID hợp lệ, catch bằng regex ở route hoặc bỏ qua nếu không hợp lệ
        { payment_ref: { contains: search, mode: 'insensitive' } },
        { idempotency_key: { contains: search, mode: 'insensitive' } }
      ];
      // Note: If search is not a valid UUID, Prisma might throw error on `id: { equals: search }`.
      // We conditionally add it if it matches uuidRegex:
      if (uuidRegex.test(search)) {
        whereClause.OR[0] = { id: search };
      } else {
        whereClause.OR.shift(); // Remove id condition if not UUID
      }
    }

    if (paymentMethod) {
      whereClause.payment_method = paymentMethod;
    }

    if (status) {
      whereClause.status = status;
    }

    if (minAmount !== undefined || maxAmount !== undefined) {
      whereClause.total_amount = {
        gte: minAmount !== undefined ? parseFloat(minAmount) : undefined,
        lte: maxAmount !== undefined ? parseFloat(maxAmount) : undefined
      };
    }

    if (fromDate || toDate) {
      whereClause.created_at = {
        gte: fromDate ? new Date(fromDate) : undefined,
        lte: toDate ? new Date(toDate) : undefined
      };
    }

    const [count, orders] = await Promise.all([
      prisma.orders.count({ where: whereClause }),
      prisma.orders.findMany({
        where: whereClause,
        include: {
          order_items: true,
          concerts: {
            select: { id: true, title: true, venues: { select: { name: true } }, event_date: true, cover_image: true }
          },
          transactions: {
            select: { gateway: true, gateway_transaction_id: true, amount: true, status: true }
          }
        },
        orderBy: { created_at: 'desc' },
        skip: offset,
        take: limit
      })
    ]);

    // Format lại keys cho khớp với API cũ đang dùng Sequelize
    const formattedOrders = orders.map(o => ({
      id: o.id,
      userId: o.user_id,
      concertId: o.concert_id,
      totalAmount: o.total_amount,
      status: o.status,
      idempotencyKey: o.idempotency_key,
      paymentMethod: o.payment_method,
      paymentRef: o.payment_ref,
      createdAt: o.created_at,
      paidAt: o.paid_at,
      items: o.order_items.map(i => ({
        id: i.id,
        ticketTypeId: i.ticket_type_id,
        quantity: i.quantity,
        unitPrice: i.unit_price
      })),
      Concert: {
        id: o.concerts?.id,
        title: o.concerts?.title,
        venue: o.concerts?.venues?.name,
        eventDate: o.concerts?.event_date,
        coverImage: o.concerts?.cover_image
      },
      transactions: o.transactions.map(t => ({
        gateway: t.gateway,
        gatewayTransactionId: t.gateway_transaction_id,
        amount: t.amount,
        status: t.status
      }))
    }));

    return res.json({
      orders: formattedOrders,
      pagination: {
        total: count,
        page,
        limit,
        totalPages: Math.ceil(count / limit)
      }
    });
  } catch (err) {
    console.error('[Order] List error:', err);
    return res.status(500).json({ error: 'Lỗi server khi lấy danh sách đơn hàng.' });
  }
};

/**
 * GET /api/orders/:id
 * Token — Chi tiết đơn hàng
 */
exports.getOrder = async (req, res) => {
  const { id } = req.params;
  const userId = req.user ? req.user.id : null;

  if (!uuidRegex.test(id)) {
    return res.status(400).json({ error: 'ID đơn hàng không hợp lệ.' });
  }

  try {
    const order = await Order.findOne({
      where: userId ? { id, userId } : { id, userId: null },
      include: [
        {
          model: OrderItem,
          as: 'items',
          include: [{ model: TicketType, attributes: ['name'] }]
        },
        {
          model: Concert,
          attributes: ['id', 'title', 'eventDate', 'coverImage'],
          include: [{ model: Venue, as: 'venue', attributes: ['name', 'address'] }]
        },
        { model: Ticket, as: 'tickets' }
      ]
    });

    if (!order) {
      return res.status(404).json({ error: 'Đơn hàng không tồn tại.' });
    }

    return res.json({ order });
  } catch (err) {
    console.error('[Order] Get error:', err);
    return res.status(500).json({ error: 'Lỗi server khi lấy chi tiết đơn hàng.' });
  }
};

/**
 * POST /api/orders/:id/pay
 * Token — Kích hoạt thanh toán (Circuit Breaker)
 */
exports.payOrder = async (req, res) => {
  const { id } = req.params;
  const userId = req.user ? req.user.id : null;

  if (!uuidRegex.test(id)) {
    return res.status(400).json({ error: 'ID đơn hàng không hợp lệ.' });
  }

  try {
    const order = await Order.findOne({
      where: userId ? { id, userId } : { id, userId: null }
    });

    if (!order) {
      return res.status(404).json({ error: 'Đơn hàng không tồn tại.' });
    }

    if (order.status !== 'PENDING') {
      return res.status(400).json({ error: `Đơn hàng đã ở trạng thái "${order.status}", không thể thanh toán.` });
    }

    const paymentMethod = req.body.paymentMethod || 'MOCK';

    // Lưu lại phương thức thanh toán mà user vừa chọn
    order.paymentMethod = paymentMethod;
    await order.save();

    // Call payment service (with Circuit Breaker)
    const result = await createPaymentLink(order.id, parseFloat(order.totalAmount), paymentMethod);

    return res.json({
      message: 'Đường dẫn thanh toán đã được tạo.',
      payment: result
    });
  } catch (err) {
    console.error('[Order] Pay error:', err);
    return res.status(500).json({ error: 'Lỗi server khi tạo thanh toán.' });
  }
};

/**
 * POST /api/orders/:id/cancel
 * Token — Hủy đơn hàng chủ động
 */
exports.cancelOrder = async (req, res) => {
  const { id } = req.params;
  const userId = req.user ? req.user.id : null;

  if (!uuidRegex.test(id)) {
    return res.status(400).json({ error: 'ID đơn hàng không hợp lệ.' });
  }

  const transaction = await sequelize.transaction();
  try {
    const order = await Order.findOne({
      where: userId ? { id, userId } : { id, userId: null },
      include: [{ model: OrderItem, as: 'items' }],
      transaction
    });

    if (!order) {
      await transaction.rollback();
      return res.status(404).json({ error: 'Đơn hàng không tồn tại.' });
    }

    if (order.status !== 'PENDING') {
      await transaction.rollback();
      return res.status(400).json({ error: `Đơn hàng đang ở trạng thái ${order.status}, không thể hủy.` });
    }

    // Mark as CANCEL
    order.status = 'CANCEL';
    await order.save({ transaction });

    // Restore Redis limits and DB limits
    for (const item of order.items) {
      // Restore Redis stock and limit
      const stockKey = `concert:${order.concertId}:ticket:${item.ticketTypeId}:stock`;
      const userLimitKey = `user:${order.userId}:concert:${order.concertId}:ticket:${item.ticketTypeId}:purchased`;

      await redis.incrby(stockKey, item.quantity);
      await redis.decrby(userLimitKey, item.quantity);
    }

    await transaction.commit();

    // Xóa cache vì số lượng vé đã thay đổi
    await deleteCache(`concerts:detail:${order.concertId}`);
    await deleteCachePattern('concerts:list:*');

    return res.json({ message: 'Đơn hàng đã được hủy thành công. Giới hạn mua vé đã được hoàn lại.' });
  } catch (err) {
    if (transaction.finished !== 'commit' && transaction.finished !== 'rollback') {
      await transaction.rollback();
    }
    console.error('[Order] Cancel error:', err);
    return res.status(500).json({ error: 'Lỗi server khi hủy đơn hàng.' });
  }
};

/**
 * POST /api/orders/validate-cart
 * Kiểm tra giỏ hàng có hợp lệ không trước khi vào trang thanh toán
 */
exports.validateCart = async (req, res) => {
  const { concertId, items } = req.body;
  const userId = req.user ? req.user.id : null;

  if (!concertId || !items || !Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: 'Thiếu thông tin: concertId và items.' });
  }

  const errors = [];
  try {
    if (userId) {
      const activeOrder = await Order.findOne({
        where: {
          userId,
          status: ['PENDING', 'VALIDATING']
        }
      });

      if (activeOrder) {
        errors.push('Bạn đang có một đơn hàng chờ thanh toán. Vui lòng hoàn tất hoặc huỷ đơn hàng cũ trước khi tiếp tục.');
        return res.status(400).json({ valid: false, errors });
      }
    }

    const requestedMap = {};
    for (const { ticketTypeId, quantity } of items) {
      if (!requestedMap[ticketTypeId]) requestedMap[ticketTypeId] = 0;
      requestedMap[ticketTypeId] += quantity;
    }

    for (const [ticketTypeId, totalQty] of Object.entries(requestedMap)) {
      const ticketType = await TicketType.findOne({ where: { id: ticketTypeId, concertId } });
      if (!ticketType) {
        errors.push(`Loại vé ${ticketTypeId} không tồn tại hoặc không thuộc sự kiện này.`);
        continue;
      }

      // 1. Check stock
      const stockKey = `concert:${concertId}:ticket:${ticketTypeId}:stock`;
      let currentStock = await redis.get(stockKey);
      if (currentStock === null) {
        const reservedCount = await OrderItem.sum('quantity', {
          include: [{ model: Order, where: { concertId, status: ['PENDING', 'VALIDATING', 'SUCCESS'] }, attributes: [] }],
          where: { ticketTypeId }
        }) || 0;
        currentStock = Math.max(0, ticketType.totalQuantity - reservedCount);
      } else {
        currentStock = parseInt(currentStock, 10);
      }

      if (currentStock < totalQty) {
        errors.push(`Vé "${ticketType.name}" đã hết hoặc không đủ số lượng.`);
      }

      // 2. Check user limit
      const maxPerUser = ticketType.maxPerUser;
      if (maxPerUser && maxPerUser > 0 && userId) {
        const userLimitKey = `user:${userId}:concert:${concertId}:ticket:${ticketTypeId}:purchased`;
        let existingCount = await redis.get(userLimitKey);
        if (existingCount === null) {
          existingCount = await OrderItem.sum('quantity', {
            include: [{ model: Order, where: { userId, concertId, status: ['PAID', 'PENDING', 'VALIDATING', 'SUCCESS'] }, attributes: [] }],
            where: { ticketTypeId }
          }) || 0;
        } else {
          existingCount = parseInt(existingCount, 10);
        }

        if (existingCount + totalQty > maxPerUser) {
          errors.push(`Bạn đã vượt giới hạn tối đa ${maxPerUser} vé/tài khoản cho loại "${ticketType.name}".`);
        }
      }
    }

    if (errors.length > 0) {
      return res.status(400).json({ valid: false, errors });
    }

    return res.json({ valid: true, errors: [] });
  } catch (err) {
    console.error('[Order] Validate cart error:', err);
    return res.status(500).json({ error: 'Lỗi server khi kiểm tra giỏ hàng.' });
  }
};
