# TicketBox — Technical Design

> **Lưu ý**: Tài liệu này được viết dựa trên **code thực tế** đã cài đặt trong repository (không phải thiết kế lý tưởng). Mọi cơ chế đều có trích dẫn file/dòng code minh chứng. Các mục chưa cài đặt được ghi rõ **"CHƯA CÀI ĐẶT"**.

---

## Kiến trúc tổng thể

### Các thành phần thực tế

TicketBox sử dụng kiến trúc **Modular Monolith** với backend Node.js/Express, tích hợp message queue BullMQ (Redis-backed) cho xử lý bất đồng bộ.

| Thành phần | Công nghệ thực tế | Port | Vai trò |
|:--|:--|:--|:--|
| **Frontend** (Web App) | React 18 + Vite + Tailwind CSS | 3000 | SPA cho khán giả + Dashboard admin |
| **Admin** (Admin Portal) | React (riêng biệt) | 3002 (localhost only) | Cổng quản trị chỉ mở nội bộ |
| **Backend API** | Node.js + Express 4 + Socket.IO | 5000 | REST API + WebSocket + Business Logic |
| **Worker** | BullMQ (chạy cùng image backend) | — | Xử lý email, AI bio, expiry đơn hàng |
| **PWA Check-in** | React + Vite + IndexedDB | 3001 | Soát vé offline, quét QR |
| **Database** | PostgreSQL 16 | 5432 | Lưu trữ chính (ORM: Sequelize + Prisma đồng thời) |
| **Cache/Queue** | Redis 7 (ioredis) | 6379 | Cache, rate limiting, BullMQ queues, stock counter |
| **Mock Gateway** | Node.js (standalone service) | 4000 | Giả lập cổng thanh toán VNPAY/MoMo cho dev |

**Cách các thành phần giao tiếp:**
- **Frontend ↔ Backend**: REST over HTTPS; WebSocket (Socket.IO) cho real-time updates vé
- **Backend ↔ Database**: PostgreSQL qua TCP/5432 — hai ORM được dùng đồng thời: Sequelize (models/index.js) và Prisma (config/prisma.js), tùy endpoint
- **Backend ↔ Redis**: ioredis qua TCP/6379 — cache, stock counter, rate limit, BullMQ
- **PWA ↔ Backend**: REST HTTPS cho sync; offline data lưu trong IndexedDB
- **Worker ↔ External**: SMTP (email), Gemini API (AI bio)

**Lý do chọn kiến trúc:**
- Monolith phù hợp quy mô đồ án, tránh complexity microservices không cần thiết
- BullMQ dùng Redis sẵn có, không cần thêm infrastructure (ADR-3)
- Modular theo domain (auth, concert, order, payment, checkin) dễ maintain

---

## C4 Diagram

### Level 1 — System Context (Actor và hệ thống ngoài thực tế)

```mermaid
C4Context
    title TicketBox - System Context Diagram

    Person(audience, "Khán giả", "Xem concert, mua vé, nhận e-ticket qua email/app")
    Person(organizer, "Ban tổ chức", "Tạo concert, quản lý vé, import CSV khách mời, xem doanh thu")
    Person(admin, "Admin hệ thống", "Quản lý users, phân quyền, duyệt concert")
    Person(checker, "Nhân sự soát vé", "Quét QR tại cổng — chỉ dùng PWA")

    System(ticketbox, "TicketBox", "Hệ thống bán vé concert + soát vé")

    System_Ext(vnpay, "VNPAY Gateway", "Xử lý thanh toán (tích hợp qua vnpay.gateway.js)")
    System_Ext(momo, "MoMo Gateway", "Xử lý thanh toán (tích hợp qua momo.gateway.js)")
    System_Ext(mock_gw, "Mock Gateway", "Giả lập VNPAY/MoMo cho môi trường dev (port 4000)")
    System_Ext(gemini, "Google Gemini API", "Tạo bio nghệ sĩ từ PDF (model: gemini-2.5-flash)")
    System_Ext(smtp, "SMTP Server", "Gửi email xác nhận + e-ticket QR + nhắc lịch")
    System_Ext(csv_source, "File CSV khách mời", "Upload từ ban tổ chức — không phải hệ thống tự động")

    Rel(audience, ticketbox, "Xem concert, mua vé, theo dõi đơn hàng")
    Rel(organizer, ticketbox, "Tạo concert, import CSV, xem doanh thu")
    Rel(admin, ticketbox, "Quản trị toàn hệ thống (port 3002)")
    Rel(checker, ticketbox, "Soát vé qua PWA (port 3001)")
    Rel(ticketbox, vnpay, "Tạo link thanh toán + nhận webhook", "HTTPS")
    Rel(ticketbox, momo, "Tạo link thanh toán + nhận webhook", "HTTPS")
    Rel(ticketbox, gemini, "Gửi nội dung PDF → nhận bio text", "HTTPS REST")
    Rel(ticketbox, smtp, "Gửi email", "SMTP/TLS")
    Rel(organizer, csv_source, "Upload file CSV qua UI")
```

### Level 2 — Container (Service thực tế + port + giao tiếp)

```mermaid
C4Container
    title TicketBox - Container Diagram

    Person(audience, "Khán giả")
    Person(organizer, "Ban tổ chức / Admin")
    Person(checker, "Nhân sự soát vé")

    System_Boundary(ticketbox, "TicketBox System") {
        Container(frontend, "Web App", "React 18 + Vite + Tailwind", "SPA: xem concert, mua vé, admin dashboard — Port 3000")
        Container(admin_portal, "Admin Portal", "React (riêng biệt)", "Cổng quản trị hệ thống — Port 3002, chỉ localhost")
        Container(pwa, "Check-in PWA", "React + IndexedDB + camera", "Soát vé offline, quét QR — Port 3001")
        Container(api, "Backend API", "Node.js 18 + Express 4 + Socket.IO", "REST API + WebSocket — Port 5000")
        Container(worker, "Background Worker", "BullMQ + Node.js", "Xử lý email, AI bio, expiry đơn hàng, reminder — cùng image backend")
        Container(mock_gw, "Mock Gateway", "Node.js Express", "Giả lập cổng thanh toán — Port 4000")
        ContainerDb(postgres, "PostgreSQL 16", "Relational DB", "Dữ liệu chính: users, concerts, orders, tickets — Port 5432")
        ContainerDb(redis, "Redis 7", "In-memory DB", "Cache, Rate Limiting, Stock Counter, BullMQ queues — Port 6379")
    }

    System_Ext(vnpay, "VNPAY / MoMo", "Cổng thanh toán thực")
    System_Ext(gemini, "Google Gemini API", "AI Service")
    System_Ext(smtp, "SMTP Server", "Email")

    Rel(audience, frontend, "Sử dụng", "HTTPS")
    Rel(organizer, frontend, "Quản lý concert, xem doanh thu", "HTTPS")
    Rel(organizer, admin_portal, "Quản trị hệ thống", "HTTPS/localhost")
    Rel(checker, pwa, "Soát vé", "HTTPS + offline")
    Rel(frontend, api, "API calls + WebSocket", "HTTPS + WSS")
    Rel(pwa, api, "Sync check-in data", "HTTPS")
    Rel(api, postgres, "Read/Write (Sequelize + Prisma)", "TCP/5432")
    Rel(api, redis, "Cache, Rate Limit, Stock, Queue", "TCP/6379")
    Rel(worker, postgres, "Read/Write", "TCP/5432")
    Rel(worker, redis, "Dequeue BullMQ jobs", "TCP/6379")
    Rel(api, mock_gw, "Tạo link thanh toán (dev)", "HTTP/4000")
    Rel(api, vnpay, "Tạo link thanh toán (prod)", "HTTPS")
    Rel(worker, gemini, "Generate artist bio", "HTTPS")
    Rel(worker, smtp, "Send emails", "SMTP")
```

---

## Thiết kế cơ sở dữ liệu

### Loại database: PostgreSQL (Relational / SQL)

Nguồn: [`src/backend/src/models/index.js`](../src/backend/src/models/index.js) (Sequelize definitions) và `prisma/schema.prisma` (Prisma schema).

**Lưu ý quan trọng về dual ORM**: Codebase hiện dùng đồng thời hai ORM:
- **Sequelize** (`models/index.js`): Dùng trong hầu hết controllers (order, payment, checkin, concert GET)
- **Prisma** (`config/prisma.js`): Dùng trong `listConcerts`, `listOrders` (filter phức tạp)

### Các bảng chính (đọc từ `models/index.js`)

| Bảng | Primary Key | Quan hệ chính | Ghi chú |
|:--|:--|:--|:--|
| `users` | UUID | hasOne: `user_profiles`; hasMany: `orders`, `concerts` | role: AUDIENCE, ORGANIZER, CHECKER, ADMIN |
| `user_profiles` | UUID | belongsTo: `users` | fullName, phone, avatar, bio |
| `user_addresses` | UUID | belongsTo: `users` | Địa chỉ giao hàng (tùy chọn) |
| `concerts` | UUID | hasMany: `ticket_types`, `orders`, `zones`, `guests`; belongsTo: `venues`, `users` (creator) | status: DRAFT, PENDING_REVIEW, APPROVED, PUBLISHED, CANCELLED |
| `venues` | UUID | hasMany: `concerts` | name, address, city, capacity |
| `genres` | UUID | M:N với `concerts` qua `concert_genres` | |
| `artists` | UUID | M:N với `concerts` qua `concert_artists` | bio được AI generate từ PDF |
| `zones` | UUID | belongsTo: `concerts`; hasMany: `seats` | Khu vực trong concert |
| `seats` | UUID | belongsTo: `zones` | status: AVAILABLE, RESERVED, SOLD |
| `ticket_types` | UUID | belongsTo: `concerts`; hasMany: `order_items`, `tickets` | price, totalQuantity, maxPerUser, zoneId |
| `orders` | UUID | belongsTo: `users`, `concerts`; hasMany: `order_items`, `tickets`, `transactions` | **idempotency_key** UNIQUE; status: PENDING, VALIDATING, PAID, CANCEL, REFUNDED |
| `order_items` | UUID | belongsTo: `orders`, `ticket_types` | quantity, unitPrice |
| `tickets` | UUID | belongsTo: `orders`, `ticket_types`, `users` | **qr_code** UNIQUE; status: VALID, USED, CANCELLED |
| `transactions` | UUID | belongsTo: `orders` | gateway, gatewayTransactionId, payload |
| `check_in_sync` | UUID | belongsTo: `tickets`, `users` (checker) | Lịch sử quét QR, deviceId, isSynced |
| `checker_assignments` | UUID | belongsTo: `users` (checker + assigner), `concerts` | Phân công checker cho concert cụ thể |
| `guests` | UUID | belongsTo: `concerts` | Khách mời VIP: name, isConfirmed |
| `sponsors` | UUID | — | Nhà tài trợ (model tồn tại, chưa có routes) |
| `reviews` | UUID | belongsTo: `concerts`, `users` (reviewer + organizer) | rating, comment, status |
| `event_metrics` | UUID | belongsTo: `concerts` | pageViews, uniqueVisitors, conversionRate theo ngày |

### Quan hệ chính (ER summary)

```
users ──< orders ──< order_items >── ticket_types >── concerts
                └──< tickets
                └──< transactions
concerts ──< ticket_types
concerts >── venues
concerts >─< artists (qua concert_artists)
concerts >─< genres (qua concert_genres)
concerts ──< zones ──< seats
concerts ──< guests
concerts ──< checker_assignments >── users (checker)
tickets ──< check_in_sync >── users (checker)
```

---

## Thiết kế kiểm soát truy cập

### Cơ chế xác thực: JWT (JSON Web Token)

Nguồn: [`src/backend/src/middleware/auth.middleware.js`](../src/backend/src/middleware/auth.middleware.js)

JWT được đọc từ header `Authorization: Bearer <token>`. Middleware kiểm tra:
1. Token có tồn tại không
2. Token có bị blacklist trong Redis không (`blacklist:token:<token>`)
3. `jwt.verify(token, JWT_SECRET)` — decode payload `{ id, email, role, fullName }`

```js
// auth.middleware.js:10-34
async function authenticateToken(req, res, next) {
  const token = authHeader && authHeader.split(' ')[1];
  const isBlacklisted = await redis.exists(`blacklist:token:${token}`);
  const decoded = jwt.verify(token, JWT_SECRET);
  req.user = decoded; // { id, email, role, fullName }
}
```

### Roles thực tế trong hệ thống

| Role | Mô tả |
|:--|:--|
| `AUDIENCE` | Khán giả mua vé (default khi đăng ký) |
| `ORGANIZER` | Ban tổ chức, tạo/quản lý concert |
| `CHECKER` | Nhân sự soát vé, dùng PWA |
| `ADMIN` | Quản trị toàn hệ thống |

### Middleware phân quyền

```js
// auth.middleware.js:64-76
function authorize(...roles) {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ error: `Yêu cầu role: ${roles.join(' hoặc ')}.` });
    }
    next();
  };
}
```

### Bảng kiểm tra quyền trên từng endpoint

| Endpoint | Method | Auth | Roles được phép | Nguồn |
|:--|:--|:--|:--|:--|
| `GET /api/concerts` | Public | Không | Tất cả | concert.routes.js:33 |
| `GET /api/concerts/:id` | Public | Không | Tất cả | concert.routes.js:54 |
| `GET /api/concerts/:id/ticket-types` | Public | Không | Tất cả | concert.routes.js:74 |
| `POST /api/concerts` | Tạo concert | JWT + Role | ADMIN, ORGANIZER | concert.routes.js:123 |
| `PUT /api/concerts/:id` | Sửa concert | JWT + Role | ADMIN, ORGANIZER | concert.routes.js:143 |
| `DELETE /api/concerts/:id` | Hủy concert | JWT + Role | ADMIN, ORGANIZER | concert.routes.js:163 |
| `GET /api/concerts/:id/guests` | Xem khách mời | JWT + Role | ADMIN, ORGANIZER, CHECKER | concert.routes.js:187 |
| `POST /api/concerts/:id/guests/import` | Import CSV | JWT + Role | ADMIN, ORGANIZER | concert.routes.js:209 |
| `POST /api/orders` | Tạo đơn hàng | JWT | Bất kỳ user đã đăng nhập | order.routes.js:57 |
| `GET /api/orders` | DS đơn hàng của tôi | JWT | Bất kỳ user đã đăng nhập | order.routes.js:80 |
| `POST /api/orders/:id/pay` | Kích hoạt TT | JWT | Bất kỳ user đã đăng nhập | order.routes.js:120 |
| `POST /api/checkin/verify` | Quét QR | JWT + Role | CHECKER, ADMIN | checkin.routes.js:41 |
| `POST /api/checkin/sync` | Sync offline | JWT + Role | CHECKER, ADMIN | checkin.routes.js:76 |
| `GET /api/checkin/events` | DS sự kiện soát | JWT + Role | CHECKER, ADMIN | checkin.routes.js:6 |
| `GET /api/checkin/offline-bundle/:id` | Tải bundle offline | JWT + Role | CHECKER, ADMIN | checkin.routes.js:8 |
| `GET /api/admin/dashboard` | Dashboard | JWT + Role | ADMIN, ORGANIZER | admin.routes.js:20 |
| `GET /api/admin/users` | DS users | JWT + Role | ADMIN | admin.routes.js:94 |
| `PUT /api/admin/users/:id/role` | Đổi role | JWT + Role | ADMIN | admin.routes.js:127 |
| `GET /api/payments/webhook` | Webhook TT | Không (signature check) | — | payment.routes.js |
| `/api-docs` | Swagger UI | Không | Tất cả | app.js:109 — **MỞ CÔNG KHAI** |

> ⚠️ **Phát hiện**: `/api-docs` (Swagger UI) không có bất kỳ kiểm tra xác thực nào — mở công khai cho tất cả.

### Kiểm tra phân quyền trong Checkin controller (theo concert)

CHECKER chỉ được phép soát vé ở concert được phân công. Logic kiểm tra bổ sung trong `checkin.controller.js:33-37`:
```js
async function canCheckConcert(req, concertId) {
  if (req.user?.role === 'ADMIN') return true;
  const count = await CheckerAssignment.count({ where: { checkerId: req.user.id, concertId } });
  return count > 0;
}
```

---

## Các cơ chế bảo vệ hệ thống

### 1. Rate Limiting

**ĐÃ CÀI ĐẶT — hai tầng độc lập**

#### Tầng 1: Global rate limit trên toàn `/api/`

Nguồn: [`src/backend/src/app.js:54-59`](../src/backend/src/app.js)

Thư viện: `express-rate-limit` (sliding window, per IP)

```js
// app.js:54-59
const apiLimiter = rateLimit({
  windowMs: 1 * 60 * 1000, // 1 phút
  max: parseInt(process.env.RATE_LIMIT_MAX) || 100, // mặc định 100 req/min/IP
  message: { error: 'Too many requests from this IP, please try again after a minute.' }
});
app.use('/api/', apiLimiter);
```

**Cơ chế**: Fixed Window Counter — đơn giản, đủ dùng cho layer này. Giới hạn per IP, cấu hình được qua env `RATE_LIMIT_MAX`.

#### Tầng 2: Strict rate limit riêng cho tạo đơn hàng

Nguồn: [`src/backend/src/middleware/rateLimit.middleware.js`](../src/backend/src/middleware/rateLimit.middleware.js)

Áp dụng tại: `POST /api/orders` (order.routes.js:57)

Thư viện: ioredis (tự cài đặt, dùng Redis INCR + TTL)

**Hai lớp kiểm tra:**

```js
// rateLimit.middleware.js:22-38 — IP Rate Limit (50 req/s)
const currentSecond = Math.floor(Date.now() / 1000);
const ipLimitKey = `ratelimit:ip:${ip}:${currentSecond}`;
const ipResults = await redis.multi().incr(ipLimitKey).expire(ipLimitKey, 5).exec();
const ipCount = ipResults[0][1];
if (ipCount > 50) {
  await redis.setex(ipBanKey, 86400, 'banned'); // Ban IP 24h
  return res.status(403).json({ error: 'IP bị khóa...' });
}

// rateLimit.middleware.js:41-54 — User Rate Limit (5 req/10s)
const userLimitKey = `ratelimit:user:${userId}:${currentTenSeconds}`;
const userResults = await redis.multi().incr(userLimitKey).expire(userLimitKey, 20).exec();
const userCount = userResults[0][1];
if (userCount > 5) {
  return res.status(429).json({ error: 'Thao tác quá nhanh...' });
}
```

**Cơ chế**: Fixed Window Counter với Redis INCR/TTL. IP bị ban 24h nếu vượt 50 req/s. User bị throttle 429 nếu vượt 5 req/10s.

**Lưu ý**: Nếu Redis lỗi, middleware `catch` bắt lỗi và cho phép request tiếp tục (fail-open) để không gián đoạn hệ thống — đây là tradeoff có chủ đích (rateLimit.middleware.js:58-62).

> ⚠️ **Giới hạn**: Rate limiting tầng 1 chỉ theo IP, không theo user/session — có thể bị lách bằng nhiều IP. Tầng 2 có theo userId nhưng chỉ áp dụng cho `/api/orders`.

---

### 2. Circuit Breaker cho cổng thanh toán (VNPAY/MoMo)

**ĐÃ CÀI ĐẶT**

Nguồn: [`src/backend/src/services/paymentService.js`](../src/backend/src/services/paymentService.js)

Thư viện: `opossum` (Circuit Breaker library)

```js
// paymentService.js:25-31
const options = {
  timeout: 3000,                 // Timeout sau 3s nếu gateway không phản hồi
  errorThresholdPercentage: 50,  // Mở circuit khi ≥50% requests lỗi
  resetTimeout: 10000,           // Thử lại sau 10s (HALF_OPEN)
};
const breaker = new CircuitBreaker(createConfiguredGatewayLink, options);
```

**Fallback khi circuit OPEN:**
```js
// paymentService.js:33-44
breaker.fallback(async function(orderId, totalAmount, paymentMethod, err) {
  return {
    status: 'UNAVAILABLE',
    provider: method,
    message: 'Payment gateway is unavailable or not configured.',
    paymentUrl: null,
  };
});
```

**Logging trạng thái:**
```js
// paymentService.js:46-48
breaker.on('open', () => console.warn('[Payment Circuit Breaker] OPEN'));
breaker.on('close', () => console.log('[Payment Circuit Breaker] CLOSED'));
breaker.on('halfOpen', () => console.log('[Payment Circuit Breaker] HALF_OPEN'));
```

**Cơ chế**: khi gateway lỗi nhiều lần, `opossum` tự động chuyển sang OPEN state → fallback trả về `UNAVAILABLE` ngay, không phải chờ timeout → giảm tải cho gateway đang gặp sự cố. Sau 10s thử lại 1 request (HALF_OPEN).

**Áp dụng tại**: `order.controller.js:495` — `payOrder` gọi `createPaymentLink` qua breaker.

**Graceful degradation**: Khi circuit OPEN, hệ thống vẫn xem concert, số vé, lịch sử đơn hàng bình thường — chỉ luồng tạo link thanh toán bị ảnh hưởng.

---

### 3. Idempotency Key cho thanh toán / tạo đơn hàng

**ĐÃ CÀI ĐẶT** (tại tầng database + application logic)

Nguồn: [`src/backend/src/modules/order/order.controller.js:67-82`](../src/backend/src/modules/order/order.controller.js) và [`src/backend/src/models/index.js:162`](../src/backend/src/models/index.js)

**Cài đặt thực tế:**

1. **Schema**: Cột `idempotency_key` trong bảng `orders` có constraint `UNIQUE` (`models/index.js:162`)
   ```js
   idempotencyKey: { type: DataTypes.STRING(255), unique: true, field: 'idempotency_key' }
   ```

2. **Validation**: API yêu cầu bắt buộc `idempotencyKey` trong body (`order.controller.js:67-69`)
   ```js
   if (!idempotencyKey) {
     return res.status(400).json({ error: 'Thiếu idempotencyKey...' });
   }
   ```

3. **Check trùng**: Trước khi tạo đơn, tìm kiếm đơn hàng với key đó (`order.controller.js:73-82`)
   ```js
   const existingOrder = await Order.findOne({ where: { idempotencyKey } });
   if (existingOrder) {
     return res.status(200).json({ message: 'Đơn hàng đã tạo trước đó (idempotent).', order: existingOrder });
   }
   ```

4. **Webhook idempotency** (payment.controller.js:119-122): Nếu đơn hàng đã `PAID`, webhook trùng trả về ngay mà không xử lý lại:
   ```js
   if (order.status !== 'PENDING') {
     return res.json({ message: 'Order was already processed', currentStatus: order.status });
   }
   ```

**Cơ chế lưu trữ**: Không dùng Redis separate store cho idempotency key — dùng chính UNIQUE constraint của PostgreSQL. Nếu hai request đến cùng lúc với cùng key, một trong hai sẽ nhận 409/duplicate key error từ DB.

> ⚠️ **Giới hạn so với thiết kế lý tưởng**: Không có cơ chế `PROCESSING` lock ở Redis cho concurrent requests — hai request đến cùng lúc với key mới đều có thể vượt qua check `findOne` (read) và cùng thử INSERT, một request sẽ lỗi DB constraint. Đây là eventual consistency, không phải strong idempotency với distributed lock.

---

### 4. Cache-Aside với Redis

**ĐÃ CÀI ĐẶT**

Nguồn: [`src/backend/src/config/redis.js`](../src/backend/src/config/redis.js), [`src/backend/src/modules/concert/concert.controller.js`](../src/backend/src/modules/concert/concert.controller.js)

**Cơ sở hạ tầng cache:**
```js
// redis.js:22-41 — Cache helpers
async function getCache(key) { /* JSON.parse từ Redis */ }
async function setCache(key, data, ttlSeconds) { /* JSON.stringify + SET EX */ }
async function deleteCache(key) { /* DEL key */ }
async function deleteCachePattern(pattern) { /* KEYS pattern → DEL */ }
```

**Áp dụng thực tế:**

| Đối tượng | Cache Key | TTL | Invalidation |
|:--|:--|:--|:--|
| Danh sách concert (không filter) | `concerts:list:p{page}:l{limit}:s{search}` | **60s** | Tạo/sửa/hủy concert → `deleteCachePattern('concerts:list:*')` |
| Chi tiết concert | `concerts:detail:{id}` | **30s** | Update concert, hủy order, thanh toán thành công |
| Ticket types + stock | `concerts:ticket-types:{id}` | **5s** | Invalidate khi hủy concert |
| Stock vé (atomic counter) | `concert:{id}:ticket:{ttId}:stock` | Không TTL (managed manually) | INCRBY khi hủy đơn/cancel payment; DECRBY khi đặt vé |

**Luồng cache-aside cho danh sách concert (concert.controller.js:100-103):**
```js
if (!hasComplexFilters) {
  const cached = await getCache(cacheKey);
  if (cached) return res.json({ ...cached, _cached: true });
}
// ... query DB ...
await setCache(cacheKey, result, 60);
```

**Luồng chi tiết concert (concert.controller.js:276-351):**
- Kiểm tra cache trước
- Cache MISS → query PostgreSQL + tính `remainingQuantity` từ Redis stock counter
- Lưu kết quả (kể cả remainingQuantity) vào cache 30s

> ⚠️ **Quan trọng**: Số vé còn lại trong cache chỉ phục vụ **hiển thị** — không được dùng làm source of truth khi đặt vé. Khi tạo đơn hàng (`createOrder`), stock check qua Redis Lua script + DB sum, không qua cache.

**Stock counter dùng Lua script atomic (order.controller.js:11-46):**
```lua
local stockKey = KEYS[1]
local userLimitKey = KEYS[2]
-- Kiểm tra stock + user limit atomically
-- Nếu đủ: DECRBY stockKey; INCRBY userLimitKey; return 1
-- Hết vé: return -1; Vượt limit: return -2
```

**Invalidation chủ động:**
- Tạo/sửa/hủy concert → xóa `concerts:detail:{id}` và `concerts:list:*`
- Hủy đơn hàng → xóa `concerts:detail:{id}` (order.controller.js:554-555)
- Worker tạo đơn thành công → xóa cache (workers/index.js:82-83)

---

## Thiết kế PWA Check-in (Offline Support)

Nguồn: [`src/pwa/src/App.jsx`](../src/pwa/src/App.jsx), [`src/pwa/src/db/indexedDB.js`](../src/pwa/src/db/indexedDB.js)

**Luồng offline:**
1. Khi chọn concert (có mạng): Tải offline bundle từ `GET /api/checkin/offline-bundle/:concertId` — danh sách tất cả vé hợp lệ
2. Lưu vào IndexedDB (`addTickets`)
3. Khi quét QR (offline): Tra cứu IndexedDB, đánh dấu USED cục bộ, thêm vào outbox queue
4. Khi có mạng: Auto-sync outbox qua `POST /api/checkin/sync`

**Backend xử lý sync (checkin.controller.js:300-326):**
- `Ticket.update({ status: 'USED' }, { where: { id: ticket.id, status: { [Op.in]: checkableTicketStatuses } }, transaction })`
- Nếu `updatedCount === 0` → race condition, vé đã được check-in rơi vào `ALREADY_CHECKED_IN`
- Transaction bao toàn bộ để tránh bán trùng

---

## Luồng xử lý đơn hàng (thực tế)

Khác với design cũ, luồng thực tế trong code dùng **BullMQ queue** cho việc ghi DB:

1. `POST /api/orders` → Rate limit → Idempotency check → Redis Lua stock reserve → **Enqueue job vào `order-creation-queue`** → Trả về 201 ngay
2. Worker `order-creation-queue` → `sequelize.transaction()` → INSERT `orders` + `order_items` → Commit → Enqueue `order-expiry-queue` (delay 15.5 phút)
3. `POST /api/orders/:id/pay` → Gọi `createPaymentLink` (qua Circuit Breaker) → Trả link thanh toán
4. Gateway callback webhook → `POST /api/payments/webhook` → Verify signature → `sequelize.transaction()` → UPDATE order PAID → INSERT transaction → Commit → Gửi email (BullMQ) → Socket.IO broadcast
5. Nếu đơn không thanh toán sau 15p → Worker `order-expiry-queue` → Cross-check gateway → Hủy đơn hoặc recover → Revert Redis stock

---

## ADR (Architecture Decision Records)

### ADR-1: Dual ORM (Sequelize + Prisma đồng thời)

**Quyết định**: Codebase dùng cả Sequelize (models/index.js) và Prisma (config/prisma.js)  
**Lý do**: Prisma được thêm sau để xử lý các query phức tạp (filter nhiều điều kiện, join nested) mà Sequelize khó viết. Sequelize vẫn dùng cho phần còn lại vì đã có sẵn.  
**Đánh đổi**: Hai ORM làm tăng complexity, tăng bundle size, phải đảm bảo schema đồng bộ. Cần migrate dần về một ORM.

### ADR-2: JWT + Token Blacklist (Redis)

**Quyết định**: JWT stateless + blacklist logout token trong Redis  
**Lý do**: JWT stateless cho PWA offline. Blacklist giải quyết vấn đề revoke token khi logout.  
**Đánh đổi**: Mỗi request phải hit Redis để kiểm tra blacklist — thêm latency nhỏ.

### ADR-3: BullMQ (Redis-backed) cho async jobs

**Quyết định**: BullMQ thay vì RabbitMQ/Kafka  
**Lý do**: Redis đã dùng sẵn cho cache/rate limit → không thêm infrastructure. API đủ đơn giản cho email + AI job.  
**Đánh đổi**: Không durable bằng message broker chuyên dụng; Redis restart có thể mất jobs chưa xử lý (Redis AOF mitigate).

### ADR-4: Redis Lua Script cho atomic stock reserve

**Quyết định**: Lua script chạy trên Redis để kiểm tra và trừ stock atomically  
**Lý do**: Tránh race condition khi nhiều requests đến cùng lúc mua cùng loại vé. Lua script được execute as single atomic operation trên Redis.  
**Đánh đổi**: Nếu Redis restart, stock counter cần khởi tạo lại từ DB (đã có cơ chế fallback: tính từ `OrderItem.sum`).

### ADR-5: Bỏ `remainingQuantity` cột trong DB (3NF)

**Quyết định**: Không lưu `remainingQuantity` trong bảng `ticket_types` — tính động từ `totalQuantity - sum(order_items)`  
**Lý do**: Tránh denormalization, giảm nguy cơ inconsistency giữa cột và thực tế đơn hàng.  
**Đánh đổi**: Cần query aggregate để biết stock — được Redis counter giải quyết để không phải aggregate mỗi request.

### ADR-6: Admin Portal chỉ mở ở localhost:3002

**Quyết định**: Admin container bind port `127.0.0.1:3002:80`  
**Lý do**: Ngăn truy cập admin từ internet — chỉ qua SSH tunnel hoặc VPN.  
**Đánh đổi**: Admin không thể dùng từ xa nếu không có SSH tunnel.
