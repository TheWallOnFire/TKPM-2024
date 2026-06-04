# BAO CAO REVIEW HE THONG TICKETBOX

Ngay nhin theo goc do mon Thiet ke phan mem va backend high-load, project da co khung kha day du cho mot he thong ban ve: frontend React, backend Express, PostgreSQL, Redis, BullMQ, Socket.IO, Docker, PWA checker va seed data demo. Diem bi tru nang nam o giao dich dat ve/thanh toan, phan quyen organizer, validation va mot so truy van se vo khi du lieu lon.

## 1. Tom tat tinh trang hien tai

He thong hien tai lam duoc:

- Frontend audience: xem concert, chi tiet concert, cart, checkout, profile, my tickets.
- Frontend admin/organizer: dashboard, concert management, user management, order/guest views.
- Checker web/PWA: check-in UI, verify QR/guest, offline mock IndexedDB.
- Backend REST API: auth, concerts, orders, payment mock, tickets, admin, organizer, check-in, notifications.
- Database: PostgreSQL voi users, concerts, ticket_types, orders, order_items, tickets, guest_list, check_in_sync, notifications, event_metrics.
- Redis: cache concert list/detail, stock counter, token blacklist, BullMQ connection.
- Worker: email mock, CSV import, AI bio mock/Gemini, order expiry.

Kien truc hien tai:

```text
Browser React / PWA
  -> Express API / Socket.IO
    -> PostgreSQL: source of truth cho users/orders/tickets
    -> Redis: cache, stock reservation, token blacklist, queues
    -> BullMQ Worker: email, CSV, AI bio, order expiry
```

Luồng xử lý chính:

```text
Login/Register
  -> JWT lưu localStorage
  -> API protected đọc Authorization Bearer

Xem concert
  -> GET /api/concerts
  -> Redis cache 60s
  -> PostgreSQL concerts + ticket_types

Đặt vé
  -> POST /api/orders
  -> kiểm concert, ticket type
  -> Redis Lua giảm stock atomic
  -> DB transaction tạo order/order_items và decrement remaining_quantity
  -> BullMQ schedule expire-order

Thanh toán
  -> POST /api/orders/:id/pay tạo mock payment link
  -> POST /api/payments/webhook
  -> update order PAID hoặc FAILED
  -> nếu PAID tạo tickets + notification job
  -> nếu FAILED hoàn stock DB/Redis

Check-in
  -> POST /api/checkin/verify
  -> tìm ticket/guest
  -> update USED/CHECKED_IN
  -> ghi check_in_sync
```

Module chính:

| Module | File chính | Trách nhiệm |
|---|---|---|
| Auth | `src/backend/src/modules/auth/auth.controller.js` | register/login/me/logout/reset password |
| Concert | `src/backend/src/modules/concert/concert.controller.js` | public list/detail, admin CRUD, guest import |
| Order | `src/backend/src/modules/order/order.controller.js` | create/list/get/pay/cancel order |
| Payment | `src/backend/src/modules/payment/payment.controller.js` | mock gateway, webhook, create payment link |
| Ticket | `src/backend/src/modules/ticket/ticket.controller.js` | list/get user tickets |
| Check-in | `src/backend/src/modules/checkin/checkin.controller.js` | QR verify, sync, stats, offline bundle |
| Worker | `src/backend/src/workers/index.js` | email, CSV, AI bio, order expiry |
| Models | `src/backend/src/models/index.js` | Sequelize models and associations |

Đánh giá mở rộng:

- Có nền tảng đúng hướng: tách frontend/backend, có Redis, queue, Docker, pagination nhiều API.
- Nhưng controller đang chứa nhiều business logic, repository/DTO/validation chưa rõ.
- Rủi ro lớn nhất là consistency giữa Redis stock và DB stock, payment webhook không có xác thực, organizer có thể sửa/hủy event không thuộc mình.

## 2. Uoc luong chiu tai

Ước lượng dựa trên code hiện tại, không phải benchmark thật:

| Loại tải | Ước lượng hiện tại / 1 backend instance | Lý do |
|---|---:|---|
| User online browse concert | 200-800 user đồng thời | GET list/detail có Redis cache, nhưng rate limit 100 req/phút/IP và DB pool 20 |
| User cùng đặt vé | 30-100 user đồng thời ổn định | mỗi order chạm Redis, DB transaction, BullMQ, cache invalidation |
| Spike hot sale | 100-300 request đặt vé trong vài giây có thể chịu nhưng dễ trả 429/400 | Redis Lua nhanh, nhưng DB decrement/transaction và pool 20 là bottleneck |
| Demo 1.000 user | Cần k6 với nhiều IP hoặc tắt/tăng rate limit | global rate limit theo IP sẽ bóp demo local |
| Demo 10.000-100.000 user | Chưa phù hợp với kiến trúc hiện tại | cần multi instance, LB, read replica, queue hóa payment, monitoring |

API dễ nghẽn nhất:

- `POST /api/orders`: transaction + Redis Lua + DB decrement + cache invalidation.
- `POST /api/payments/webhook`: tạo ticket từng cái một, enqueue email từng ticket.
- `GET /api/concerts?search=...`: `ILIKE '%keyword%'` không dùng index B-tree thường.
- `GET /api/checkin/offline-bundle/:concertId`: load toàn bộ tickets + guests của concert lên memory.
- `GET /api/admin/dashboard`: nhiều aggregate và một số N+1 ở event summaries.

Database dễ nghẽn nhất:

- `orders`, `tickets`, `notifications`, `check_in_sync` sẽ phình nhanh nhất.
- `tickets` có thể lên hàng triệu dòng; query list tickets, check-in stats, reminder worker cần index tốt.
- DB pool max 20 trong `src/backend/src/config/db.js`; khi nhiều request checkout, queue chờ connection sẽ tăng.

Rủi ro lớn nhất khi demo:

- Test hot ticket với cùng ticket type có thể làm Redis và DB lệch nếu DB decrement fail sau Redis decrement hoặc Redis mất state.
- Payment webhook public có thể bị gọi giả để set order PAID.
- Rate limit 100 req/phút/IP làm k6 local dễ bị 429 trước khi thấy năng lực thật.

## 3. Loi nghiem trong can sua ngay

| Mức độ | Vấn đề | File | Hậu quả | Cách sửa |
|---|---|---|---|---|
| Critical | DB decrement không atomic theo điều kiện còn vé | `src/backend/src/modules/order/order.controller.js:177` | DB có thể âm/không khớp Redis khi nhiều request hoặc Redis lệch | `UPDATE ... WHERE remaining_quantity >= quantity`, rollback Redis nếu affectedRows = 0 |
| Critical | Payment webhook không xác thực | `src/backend/src/modules/payment/payment.routes.js:11` | Ai biết orderId có thể gọi webhook PAID để tạo vé | Ký HMAC, IP allowlist, secret header, idempotency event id |
| High | Organizer có thể update/delete concert không thuộc mình | `src/backend/src/modules/concert/concert.routes.js`, `concert.controller.js:updateConcert/deleteConcert` | Organizer A sửa/hủy event của Organizer B | Scope `where: { id, createdBy: req.user.id }` nếu role ORGANIZER |
| High | Check-in duplicate race | `src/backend/src/modules/checkin/checkin.controller.js:90-118` | 2 scanner cùng quét một QR có thể cùng thấy VALID trước khi save | Lock row hoặc conditional update `WHERE status='VALID'` |
| High | Redis cache invalidation dùng `KEYS` | `src/backend/src/config/redis.js:57-64` | Khi nhiều cache key, Redis bị block | Dùng SCAN hoặc namespace versioning |
| Medium | Reset password trả token trong response và log token | `src/backend/src/modules/auth/auth.controller.js:324,330` | Lộ reset token trong log/API | Không log token, gửi email thật, không trả `_mockToken` ở production |
| Medium | CORS mở toàn bộ | `src/backend/src/app.js:29,36` | Web khác domain có thể gọi API với token nếu token bị lộ | Cấu hình origin theo env |
| Medium | Offline bundle load toàn bộ tickets | `src/backend/src/modules/checkin/checkin.controller.js:472` | Concert lớn làm API nặng, RAM tăng | Pagination/chunk sync, delta sync theo updatedAt |

## 4. Loi concurrency / overselling

### 4.1 Redis atomic nhưng DB decrement chưa đủ an toàn

Tên lỗi: DB stock update không có điều kiện `remaining_quantity >= quantity`.

Mức độ nghiêm trọng: Critical.

File liên quan:

- `src/backend/src/modules/order/order.controller.js:151`: Redis Lua reserve.
- `src/backend/src/modules/order/order.controller.js:177`: `TicketType.decrement`.
- `src/backend/src/modules/order/order.controller.js:255`: revert Redis khi catch.

Đoạn code liên quan:

```js
const result = await redis.eval(LUA_SCRIPT_RESERVE_TICKET, ...);
await TicketType.decrement({ remainingQuantity: quantity }, {
  where: { id: ticketTypeId },
  transaction
});
```

Vì sao lỗi xảy ra:

- Redis là lớp giữ stock nhanh, nhưng DB mới là source of truth.
- DB decrement hiện tại chỉ `WHERE id = ticketTypeId`, không kiểm `remaining_quantity >= quantity`.
- Nếu Redis key bị reset sai, stale, mất dữ liệu, hoặc nhiều backend khởi tạo Redis từ DB cùng lúc, DB vẫn có thể bị trừ quá số còn lại.
- Transaction DB không khóa row ticket type trước khi kiểm tra/trừ.

Demo lỗi:

- DB còn 1 vé, Redis key bị xóa hoặc set lại 1 không đúng thời điểm.
- User A và B cùng bấm đặt.
- Cả hai đi qua Redis trong các tình huống Redis stale/restore sai.
- DB decrement không có guard nên có thể thành -1 hoặc tạo order vượt tồn.

Cách sửa tầng code:

```js
const [updatedRows] = await TicketType.update(
  {
    remainingQuantity: sequelize.literal(`remaining_quantity - ${Number(quantity)}`)
  },
  {
    where: {
      id: ticketTypeId,
      concertId,
      remainingQuantity: { [Op.gte]: quantity }
    },
    transaction
  }
);

if (updatedRows !== 1) {
  throw { status: 409, message: 'Không đủ vé ở database. Reservation bị hủy.' };
}
```

Cách sửa tầng database:

```sql
ALTER TABLE ticket_types
ADD CONSTRAINT chk_ticket_types_remaining_non_negative
CHECK (remaining_quantity >= 0);

CREATE INDEX IF NOT EXISTS idx_ticket_types_stock_guard
ON ticket_types(id, concert_id, remaining_quantity);
```

Có cần transaction: Có. Toàn bộ create order + order_items + DB stock update phải cùng transaction.

Có cần locking: Nên dùng atomic conditional update. Nếu cần chắc hơn, dùng `SELECT ... FOR UPDATE` trên `ticket_types` trong transaction, nhưng sẽ giảm throughput khi hot sale.

### 4.2 Race khi thanh toán và hết hạn order cùng lúc

Tên lỗi: Webhook payment và worker expiry cùng xử lý order PENDING.

Mức độ nghiêm trọng: High.

File liên quan:

- `src/backend/src/modules/payment/payment.controller.js:113-129`
- `src/backend/src/workers/index.js:369-386`

Giải thích:

- Webhook tìm order PENDING rồi set PAID.
- Worker expiry cũng tìm order PENDING rồi set EXPIRED và hoàn stock.
- Nếu chạy cùng lúc, thiếu row lock có thể gây trạng thái cuối sai hoặc hoàn stock trong lúc đã thanh toán.

Code sửa mẫu:

```js
const order = await Order.findByPk(orderId, {
  include: [{ model: OrderItem, as: 'items' }],
  transaction,
  lock: transaction.LOCK.UPDATE
});

if (order.status !== 'PENDING') {
  await transaction.commit();
  return res.json({ message: 'Order already processed', currentStatus: order.status });
}
```

Áp dụng tương tự cho worker expiry và cancel order.

### 4.3 Double check-in khi hai scanner quét cùng QR

Tên lỗi: Check-in update không atomic.

Mức độ nghiêm trọng: High.

File liên quan: `src/backend/src/modules/checkin/checkin.controller.js:90-118`.

Giải thích:

- Request A và B cùng đọc ticket status `VALID`.
- Cả hai đều qua kiểm tra `ticket.status === 'USED'`.
- Cả hai save `USED` và ghi `check_in_sync`.

Code sửa mẫu:

```js
const [updated] = await Ticket.update(
  {
    status: 'USED',
    checkedInAt: new Date(),
    checkedInBy: checkerId
  },
  {
    where: { id: ticket.id, status: 'VALID' },
    transaction
  }
);

if (updated !== 1) {
  await transaction.rollback();
  return res.status(409).json({ error: 'Ticket was already checked in.' });
}
```

Database nên thêm index:

```sql
CREATE INDEX IF NOT EXISTS idx_tickets_status_id ON tickets(status, id);
CREATE INDEX IF NOT EXISTS idx_check_in_sync_ticket_id ON check_in_sync(ticket_id);
```

### 4.4 API tạo order có thể bị spam với idempotencyKey khác nhau

Tên lỗi: Idempotency bắt buộc nhưng client tự sinh key mới mỗi lần.

Mức độ nghiêm trọng: Medium.

File liên quan:

- `src/frontend/src/services/orderService.js`
- `src/backend/src/modules/order/order.controller.js:74-91`

Giải thích:

- Nếu user double-click hoặc bot gửi nhiều request với key khác nhau, mỗi request là một order mới.
- Redis user limit có chặn maxPerUser, nhưng guest checkout dùng email/phone tùy ý nên vẫn spam được.

Cách sửa:

- Frontend disable nút trong lúc submit.
- Backend rate-limit riêng `/api/orders`.
- Dùng idempotency scoped theo cart fingerprint: userId + concertId + normalized items trong TTL 1-3 phút.
- Với guest, bắt buộc CAPTCHA hoặc OTP/email verification ở hot sale.

## 5. Van de database

### 5.1 Thiếu index cho query hot

Vấn đề: Một số query thường xuyên chưa có index phù hợp.

Ảnh hưởng khi tải cao: scan bảng `orders`, `tickets`, `check_in_sync` khi có 1.000.000 vé/order.

SQL đề xuất:

```sql
CREATE INDEX IF NOT EXISTS idx_orders_user_created
ON orders(user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_orders_concert_status_paid
ON orders(concert_id, status, paid_at DESC);

CREATE INDEX IF NOT EXISTS idx_order_items_ticket_type
ON order_items(ticket_type_id);

CREATE INDEX IF NOT EXISTS idx_tickets_user_created
ON tickets(user_id, "createdAt" DESC);

CREATE INDEX IF NOT EXISTS idx_tickets_ticket_type_status
ON tickets(ticket_type_id, status);

CREATE INDEX IF NOT EXISTS idx_tickets_order_status
ON tickets(order_id, status);

CREATE INDEX IF NOT EXISTS idx_check_in_sync_checked_at
ON check_in_sync(checked_at DESC);

CREATE INDEX IF NOT EXISTS idx_notifications_user_status_created
ON notifications(user_id, status, "createdAt" DESC);
```

Trade-off: index tăng dung lượng và làm insert/update chậm hơn một chút. Nhưng với ticket/order/reporting, trade-off này đáng giá.

### 5.2 Search concert dùng ILIKE `%keyword%`

File: `src/backend/src/modules/concert/concert.controller.js:167-169`.

Vấn đề: `%keyword%` không tận dụng B-tree index.

Cải thiện:

```sql
CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE INDEX IF NOT EXISTS idx_concerts_title_trgm
ON concerts USING gin (title gin_trgm_ops);

CREATE INDEX IF NOT EXISTS idx_concerts_artist_trgm
ON concerts USING gin (artist_name gin_trgm_ops);

CREATE INDEX IF NOT EXISTS idx_concerts_venue_trgm
ON concerts USING gin (venue gin_trgm_ops);
```

### 5.3 Thiếu unique constraint guest/check-in

Vấn đề:

- `guest_list` chưa unique `(concert_id, guest_email)` hoặc phone.
- `check_in_sync` không unique `ticket_id`, nên duplicate check-in log có thể xảy ra.

SQL đề xuất:

```sql
CREATE UNIQUE INDEX IF NOT EXISTS uq_guest_concert_email
ON guest_list(concert_id, lower(guest_email))
WHERE guest_email IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS uq_check_in_sync_ticket_once
ON check_in_sync(ticket_id)
WHERE ticket_id IS NOT NULL;
```

Trade-off: nếu nghiệp vụ cho phép cùng email nhận nhiều guest pass thì cần khóa theo `(concert_id, guest_email, zone)` hoặc thêm guest code riêng.

### 5.4 Bảng phình nhanh nhất

| Bảng | Lý do phình | Cách xử lý |
|---|---|---|
| `tickets` | mỗi vé trả tiền tạo một dòng | index theo user/order/type/status, partition theo concert nếu rất lớn |
| `orders` | mỗi attempt checkout tạo order PENDING/FAILED/EXPIRED | cleanup/archive order cũ, index status/created_at |
| `notifications` | mỗi ticket có notification/email | queue + batch + archive |
| `check_in_sync` | mỗi scan ghi log | index checked_at, partition theo concert/date |
| `event_metrics` | traffic theo ngày/event | unique `(concert_id, metric_date)`, aggregate trước |

### 5.5 Query load quá nhiều memory

- `src/backend/src/modules/checkin/checkin.controller.js:472`: offline bundle trả tất cả tickets/guests.
- `src/backend/src/workers/index.js:65`: reminder worker load tất cả tickets của concert.
- `src/backend/src/workers/index.js:165`: CSV file đọc toàn bộ vào memory.

Cách sửa:

- Dùng cursor/pagination/chunk.
- Offline bundle chia `?cursor=&limit=1000`.
- Worker reminder batch theo `limit/offset` hoặc cursor id.

## 6. Review clean code va thiet ke phan mem

### SOLID/Clean Code

Vấn đề: Controller chứa quá nhiều business logic.

File:

- `src/backend/src/modules/order/order.controller.js`
- `src/backend/src/modules/payment/payment.controller.js`
- `src/backend/src/modules/concert/concert.controller.js`
- `src/backend/src/workers/index.js`

Nguyên tắc bị vi phạm: Single Responsibility Principle, Open/Closed.

Vì sao khó mở rộng:

- Muốn thay payment gateway phải sửa controller.
- Muốn đổi reservation từ Redis sang DB lock phải sửa controller lớn.
- Validation, transaction, mapping response, cache invalidation trộn chung.

Cách refactor:

```text
modules/order/
  order.controller.js    // HTTP only
  order.service.js       // business flow
  order.repository.js    // DB query
  reservation.service.js // Redis/DB stock
  order.dto.js           // validation schema
```

Code mẫu:

```js
class OrderController {
  constructor(orderService) {
    this.orderService = orderService;
  }

  create = async (req, res, next) => {
    try {
      const dto = createOrderSchema.parse(req.body);
      const order = await this.orderService.createOrder(dto, req.user);
      res.status(201).json({ order });
    } catch (err) {
      next(err);
    }
  };
}
```

### Design Patterns nên áp dụng

| Pattern | Áp dụng ở đâu | Lợi ích |
|---|---|---|
| Service Layer | Order, Payment, Concert | tách HTTP khỏi nghiệp vụ |
| Repository | Order/Ticket/User query | query tập trung, dễ test |
| Unit of Work | checkout/payment | quản lý transaction rõ |
| Strategy | payment providers, notification channels | thay gateway/email/SMS dễ |
| Observer/Event-driven | order paid, ticket issued, check-in | giảm coupling controller |
| Saga | reserve -> pay -> issue ticket -> notify | xử lý nhiều bước có rollback |
| Adapter | Gemini/payment/mock gateway | tách vendor API khỏi core |

### Validation/error handling

Hiện tại validation chủ yếu `if (!field)`. Nên dùng Zod/Joi/Yup cho DTO:

```js
const createOrderSchema = z.object({
  concertId: z.string().uuid(),
  idempotencyKey: z.string().min(8).max(255),
  items: z.array(z.object({
    ticketTypeId: z.string().uuid(),
    quantity: z.number().int().min(1).max(10)
  })).min(1).max(5)
});
```

## 7. API va bao mat

Vấn đề quan trọng:

- Payment webhook public: `src/backend/src/modules/payment/payment.routes.js:11`.
- JWT secret fallback hard-code: `src/backend/src/modules/auth/auth.controller.js:6`, `src/backend/src/middleware/auth.middleware.js:4`.
- Reset password trả `_mockToken`: `src/backend/src/modules/auth/auth.controller.js:330`.
- CORS `origin: '*'`: `src/backend/src/app.js:29`.
- Rate limit chung 100 req/phút/IP: `src/backend/src/app.js:53-58`, chưa có limit riêng login/order/webhook.
- Organizer authorization thiếu ownership check trong concert update/delete/import guests.
- Frontend lưu JWT trong localStorage: dễ bị lấy nếu XSS.

Cách sửa nhanh:

```js
// Webhook HMAC verification
function verifyPaymentSignature(req, res, next) {
  const signature = req.headers['x-ticketbox-signature'];
  const raw = JSON.stringify(req.body);
  const expected = crypto
    .createHmac('sha256', process.env.PAYMENT_WEBHOOK_SECRET)
    .update(raw)
    .digest('hex');

  if (!signature || !crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected))) {
    return res.status(401).json({ error: 'Invalid payment signature' });
  }
  next();
}
```

```js
// Role + ownership guard for organizer
async function findOwnedConcert(req, id) {
  const where = req.user.role === 'ORGANIZER'
    ? { id, createdBy: req.user.id }
    : { id };
  return Concert.findOne({ where });
}
```

## 8. De xuat cai thien hieu nang

### Can lam ngay truoc khi demo

- Sửa DB stock decrement có điều kiện `remaining_quantity >= quantity`.
- Lock order row trong webhook, cancel, expiry.
- Xác thực payment webhook.
- Ownership check cho organizer concert/guest APIs.
- Tạo script reset Redis stock từ DB trước demo hot sale.
- Tăng/tắt rate limit cho môi trường k6 local hoặc chạy k6 nhiều IP.
- Dùng k6 `race` test để chứng minh không oversell.

### Nen lam som de chiu tai tot hon

- Thêm index như phần database.
- Tách `OrderService`, `ReservationService`, `PaymentService`.
- Dùng Redis SCAN hoặc cache namespace version thay vì KEYS.
- Batch ticket generation và email notification trong worker.
- Offline bundle phân trang/delta sync.
- Monitoring: Prometheus/Grafana hoặc ít nhất pino logs + slow query logs.
- Connection pool tuning theo CPU/RAM và số backend replicas.

### Lam khi he thong lon hon

- Load balancer + nhiều backend instance.
- Read replica cho concert browse/reporting.
- CDN cho frontend/static images.
- API gateway/WAF.
- Partition `tickets`, `orders`, `check_in_sync` theo concert/date.
- Saga/event-driven cho order payment lifecycle.
- Blue/green deployment, CI/CD, migration tool Sequelize CLI/Flyway.

## 9. Cong cu load test

So sánh:

| Công cụ | Phù hợp | Nhận xét |
|---|---|---|
| k6 | Rất phù hợp | Script JS, CLI nhẹ, đo p95/p99 tốt, dễ chạy Docker |
| JMeter | Phù hợp nếu cần GUI | Nặng hơn, khó maintain script |
| Locust | Tốt nếu team Python | Dễ viết behavior phức tạp |
| Gatling | Tốt cho JVM/Scala | Mạnh nhưng setup nặng |
| Artillery | Tốt cho Node/WebSocket | Dễ dùng, nhưng k6 phổ biến hơn cho threshold |
| wrk/ab | Chỉ hợp endpoint đơn giản | Không tốt cho flow login/order |
| Postman Runner | Smoke/regression | Không phù hợp load lớn |

Chọn k6 cho project này vì đã có `src/backend/tests/load/order.load.js`, Docker có thể chạy nhanh, script JS gần với frontend/backend stack.

Script đã tạo:

- `src/backend/tests/load/load-test.js`

Cách chạy với k6 local:

```powershell
cd src
k6 run -e BASE_URL=http://localhost:5000 -e MODE=smoke backend/tests/load/load-test.js
k6 run -e BASE_URL=http://localhost:5000 -e MODE=browse backend/tests/load/load-test.js
k6 run -e BASE_URL=http://localhost:5000 -e MODE=booking backend/tests/load/load-test.js
k6 run -e BASE_URL=http://localhost:5000 -e MODE=stress backend/tests/load/load-test.js
k6 run -e BASE_URL=http://localhost:5000 -e MODE=spike -e VUS=1000 backend/tests/load/load-test.js
k6 run -e BASE_URL=http://localhost:5000 -e MODE=soak -e VUS=100 -e DURATION=30m backend/tests/load/load-test.js
```

Cách chạy bằng Docker k6 trên Windows:

```powershell
cd src
docker run --rm -i `
  -v ${PWD}/backend/tests/load:/scripts `
  grafana/k6 run `
  -e BASE_URL=http://host.docker.internal:5000 `
  -e MODE=smoke `
  /scripts/load-test.js
```

Race condition test:

1. Chuẩn bị 1 ticket type còn đúng 1 vé:

```sql
UPDATE ticket_types
SET remaining_quantity = 1
WHERE id = 'd0000000-0000-0000-0000-000000000001';
```

2. Đồng bộ Redis stock:

```powershell
docker exec ticketbox-redis redis-cli SET concert:e0000000-0000-0000-0000-000000000001:ticket:d0000000-0000-0000-0000-000000000001:stock 1
```

3. Chạy race:

```powershell
cd src
k6 run -e BASE_URL=http://localhost:5000 -e MODE=race -e VUS=100 -e DURATION=20s backend/tests/load/load-test.js
```

Chỉ số cần xem:

- RPS: số request/giây backend chịu được.
- p95 latency: 95% request nhanh hơn mốc này; demo nên < 1.2s cho browse, < 2.5s cho order.
- p99 latency: tail latency; nếu cao bất thường là DB/Redis/queue nghẽn.
- error rate/server_errors: 5xx phải gần 0. 400 sold-out và 429 rate-limit có thể là expected trong race.
- throughput: order_created/order_attempts.
- CPU/RAM: backend, postgres, redis, worker.
- DB connections: nếu chạm pool max 20, latency sẽ tăng.
- Slow queries/deadlock/timeout: bật Postgres slow query log nếu demo nghiêm túc.

## 10. Checklist truoc khi demo

- [ ] Chạy app local bằng Docker Compose.
- [ ] Reset và seed dữ liệu demo.
- [ ] Kiểm tra login audience/admin/organizer/checker.
- [ ] Test xem danh sách concert và chi tiết concert.
- [ ] Test đặt vé bình thường.
- [ ] Test thanh toán mock thành công và sinh ticket.
- [ ] Test hủy order PENDING và hoàn stock.
- [ ] Test order hết hạn bằng worker.
- [ ] Test 2 user cùng đặt vé khi chỉ còn 1 vé bằng k6 `MODE=race`.
- [ ] Test load 100 users browse.
- [ ] Test load 1000 users spike.
- [ ] Kiểm tra log backend/worker.
- [ ] Kiểm tra Redis stock và DB `remaining_quantity` khớp.
- [ ] Kiểm tra Postgres connection count.
- [ ] Chuẩn bị slide demo flow: browse -> order -> payment -> ticket -> check-in.

## 11. Cham diem nhu giao vien kho tinh

| Hạng mục | Điểm /10 | Nhận xét |
|---|---:|---|
| Kiến trúc | 7.0 | Có Docker, Redis, queue, module rõ bước đầu; thiếu service/repository chuẩn |
| Clean code | 6.0 | Controller dài, business logic trộn HTTP, validation thủ công |
| Database design | 6.5 | Schema đủ nghiệp vụ cơ bản; thiếu index/constraint quan trọng |
| Chịu tải | 6.0 | Có Redis reservation và cache; consistency DB/Redis chưa đủ chắc |
| Bảo mật | 5.5 | JWT/role có, nhưng webhook/reset token/CORS còn yếu |
| Dễ mở rộng | 6.5 | Có nền tảng scale, nhưng cần tách service và event-driven |
| Tổng điểm | 6.3 | Đủ demo môn học nếu sửa vài lỗi critical; chưa đạt production high-load |

Nếu nộp môn Thiết kế phần mềm, điểm khoảng 7/10 nếu demo chạy ổn, nhưng sẽ bị trừ vì:

- Luồng đặt vé/thanh toán chưa chứng minh được không oversell ở DB.
- Controller quá nhiều trách nhiệm.
- Webhook thanh toán public.
- Database thiếu constraint/index cho dữ liệu lớn.
- PWA offline còn mock nhiều.

Sửa gì để tăng điểm nhanh nhất:

1. Sửa atomic DB stock update và lock order row trong webhook/expiry/cancel.
2. Thêm ownership guard organizer.
3. Thêm HMAC cho payment webhook.
4. Thêm index/constraint đề xuất.
5. Chạy k6 race test và đưa kết quả vào slide.
