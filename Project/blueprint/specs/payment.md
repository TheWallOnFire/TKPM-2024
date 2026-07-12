# Spec: Mua vé & Thanh toán (Ticket Purchase & Payment)

> **Nguồn**: Dựa trên `order.controller.js`, `paymentService.js`, `rateLimit.middleware.js`, `workers/index.js`, schema `05_orders.prisma`, `06_tickets.prisma`, `13_transactions.prisma`.
>
> **Tích hợp SpecKit**: US1 (Tranh chấp vé), US2 (Chịu tải), US3 (Cổng thanh toán), US6 (Giới hạn cá nhân), US7 (Cache realtime).

## 1. Mô tả

Module mua vé và thanh toán bao gồm toàn bộ flow: đặt vé, kiểm tra tồn kho nguyên tử, chống trùng đơn, tạo link thanh toán qua Circuit Breaker, nhận webhook xác nhận thanh toán, tự động hủy đơn hết hạn.

## 2. Luồng chính — Sequence Diagram đầy đủ

### 2.1. Luồng đặt vé (POST /api/orders)

![Payment 1](image/payment_1.png)

```mermaid
sequenceDiagram
    actor User as "Khán Giả"
    participant FE as "Web App"
    participant RL as "Rate Limiter\n(rateLimit.middleware.js)"
    participant API as "Backend API\n(order.controller.js)"
    participant DB as "PostgreSQL"
    participant Redis as "Redis\n(Lua Script)"
    participant BQ as "BullMQ\norder-creation-queue"
    participant WRK as "Background Worker"

    User->>FE: Chọn vé → Bấm "Đặt vé"
    FE->>FE: Sinh idempotencyKey = UUID v4

    FE->>RL: POST /api/orders\n{concertId, items, idempotencyKey}

    Note over RL: Kiểm tra Rate Limit
    RL->>Redis: INCR ratelimit:ip:{ip}:{second}
    alt IP > 50 req/s
        RL-->>FE: 403 IP bị khóa 24h
    else User > 5 req/10s
        RL-->>FE: 429 Too Many Requests
    else Pass
        RL->>API: next()
    end

    Note over API: Bước 1 — Idempotency Check
    API->>DB: SELECT * FROM orders\nWHERE idempotency_key = key
    alt Key đã tồn tại
        DB-->>API: Order cũ
        API-->>FE: 200 OK (Order cũ, idempotent)
    else Key mới
        Note over API: Bước 2 — Validate Concert
        API->>DB: SELECT * FROM concerts\nWHERE id = concertId AND status = 'PUBLISHED'
        DB-->>API: Concert hợp lệ

        Note over API: Bước 3 — Kiểm tra Active Order
        API->>DB: SELECT * FROM orders\nWHERE userId = ? AND status IN ('PENDING','VALIDATING')
        alt Đang có đơn chờ thanh toán
            API-->>FE: 400 "Vui lòng hoàn tất đơn cũ trước"
        end

        Note over API: Bước 4 — Redis Lua Script Atomic
        loop Với mỗi ticket_type trong items
            API->>Redis: EVAL LUA_SCRIPT_RESERVE_TICKET\n[stockKey, userLimitKey]\n(quantity, maxPerUser, initialStock)
            alt result = -1
                Redis-->>API: Hết vé
                API-->>FE: 400 "Vé đã hết"
            else result = -2
                Redis-->>API: Vượt giới hạn cá nhân
                API-->>FE: 400 "Vượt giới hạn max/tài khoản"
            else result = 1
                Redis-->>API: OK — đã DECRBY stock, INCRBY user_limit
            end
        end

        Note over API: Bước 5 — Push Job (Async DB Write)
        API->>BQ: add('create-order', payload, {jobId})
        API-->>FE: 201 Created\n{orderId, status:"PENDING", totalAmount}

        Note over WRK: Worker xử lý background
        WRK->>DB: BEGIN TRANSACTION\nINSERT INTO orders\nINSERT INTO order_items\nCOMMIT
        WRK->>BQ: add('expire-order', {orderId}, {delay: 15.5 phút})
        WRK->>Redis: deleteCache('concerts:detail:{id}')\ndeleteCachePattern('concerts:list:*')
    end
```

### 2.2. Luồng Thanh toán (POST /api/orders/:id/pay)

![Payment 2](image/payment_2.png)

```mermaid
sequenceDiagram
    actor User
    participant FE as Web App
    participant API as Backend API
    participant CB as Circuit Breaker<br>(Opossum)
    participant MOCK as Mock Gateway<br>Port :4000

    User->>FE: Bấm "Thanh toán ngay"
    FE->>API: POST /api/orders/{orderId}/pay<br>{paymentMethod: 'MOCK'}

    API->>API: SELECT order WHERE id AND userId<br>Kiểm tra status = 'PENDING'

    API->>CB: createPaymentLink(orderId, amount, 'MOCK')

    alt Circuit CLOSED (bình thường)
        CB->>MOCK: POST /payment/create<br>{orderId, amount}
        MOCK-->>CB: {paymentUrl: "http://..."}
        CB-->>API: {status:"OK", paymentUrl}
        API-->>FE: 200 {paymentUrl}
        FE->>User: Redirect → trang thanh toán Mock
    else Circuit OPEN (Gateway sập)
        CB-->>API: fallback() → {status:"UNAVAILABLE", paymentUrl:null}
        API-->>FE: 200 {status:"UNAVAILABLE"}
        FE-->>User: Cổng thanh toán đang bảo trì.<br>Đơn hàng vẫn được giữ.
    else Circuit HALF-OPEN (thử lại)
        CB->>MOCK: 1 request thử nghiệm
        alt Thành công → CLOSED
            MOCK-->>CB: 200 OK
            Note over CB: Đóng Circuit (Khôi phục)
        else Thất bại → OPEN lại
            MOCK-->>CB: Timeout / Lỗi 500
            Note over CB: Mở lại Circuit (Tiếp tục chặn)
        end
    end
```

### 2.3. Luồng Webhook Thanh toán thành công

![Payment 3](image/payment_3.png)

```mermaid
sequenceDiagram
    participant MOCK as "Mock Gateway"
    participant API as "Backend API\n/api/payment/callback"
    participant DB as "PostgreSQL"
    participant BQ as "BullMQ email-queue"

    MOCK->>API: POST /api/payment/callback\n{orderId, status:'PAID', transactionId}
    API->>DB: UPDATE orders SET status='SUCCESS', paidAt=now\nWHERE id = orderId
    API->>DB: INSERT INTO transactions\n{orderId, gateway, status:'SUCCESS', payload}
    API->>BQ: add('send-ticket-email', {email, orderId})
    API-->>MOCK: 200 OK
    Note over BQ: Worker gửi email E-Ticket\nvới QR Code đính kèm
```

### 2.4. Luồng Tự hủy đơn hết hạn (Order Expiry Worker)

![Payment 4](image/payment_4.png)

```mermaid
sequenceDiagram
    participant BQ as "BullMQ\norder-expiry-queue"
    participant WRK as "Order Expiry Worker"
    participant GW as "Payment Gateway"
    participant DB as "PostgreSQL"s
    participant Redis as "Redis"

    Note over BQ: Sau 15 phút 30 giây kể từ tạo đơn
    BQ->>WRK: Job: {orderId}
    WRK->>DB: SELECT * FROM orders WHERE id = orderId\nstatus IN ('PENDING','VALIDATING')
    WRK->>GW: queryTransactionStatus(orderId)
    GW-->>WRK: {status: 'PAID' hoặc 'UNPAID'}

    alt Gateway báo PAID (webhook bị rớt)
        WRK->>DB: UPDATE orders SET status='SUCCESS'
        Note over WRK: Recover order — không hủy
    else Gateway báo UNPAID
        WRK->>DB: UPDATE orders SET status='CANCEL'
        loop Với mỗi order_item
            WRK->>Redis: INCRBY stock {quantity}
            WRK->>Redis: DECRBY user_limit {quantity}
        end
        Note over WRK: Hoàn lại tồn kho Redis
    end
```

## 3. Kịch bản lỗi

| Kịch bản | HTTP Code | Xử lý |
|---|---|---|
| Thiếu `idempotencyKey` trong body | 400 | "Thiếu idempotencyKey để đảm bảo không trùng đơn hàng." |
| Concert không tồn tại / chưa PUBLISHED | 400 | "Concert không tồn tại hoặc chưa mở bán." |
| Chưa đến thời gian mở bán | 400 | "Concert chưa mở bán vé." |
| Đang có đơn PENDING chưa thanh toán | 400 | "Vui lòng hoàn tất hoặc huỷ đơn hàng cũ trước." |
| Lua Script trả -1 (hết vé) | 400 | "Vé [name] đã hết hoặc không đủ số lượng." |
| Lua Script trả -2 (vượt giới hạn) | 400 | "Bạn đã vượt giới hạn tối đa N vé/tài khoản." |
| IP gửi > 50 req/s | 403 | "IP bị khóa do gửi quá nhiều request." |
| User gửi > 5 req/10s | 429 | "Bạn đang thao tác quá nhanh, vui lòng chờ vài giây." |
| Gateway timeout / lỗi (Circuit OPEN) | 200 | `{status: "UNAVAILABLE"}` — Graceful Degradation |
| Redis Lua Script trả -1 nhưng DB còn vé | ⚠️ Gap | Xảy ra nếu Redis bị flush → cần khởi tạo lại stock key |

## 4. Chi tiết Idempotency Key

![Payment 5](image/payment_5.png)

```mermaid
flowchart TD
    NEW_REQ["POST /api/orders\n{idempotencyKey: K}"] --> SELECT{"SELECT orders\nWHERE idempotency_key = K"}
    SELECT -->|"Tìm thấy"| RETURN_OLD["200 OK\nTraả về order cũ\n(không xử lý thêm)"]
    SELECT -->|"Không tìm thấy"| PROCESS["Xử lý tạo đơn\nLua Script, DB Insert"]
    PROCESS --> INSERT{"INSERT INTO orders\n(idempotency_key = K)"}
    INSERT -->|"OK"| SUCCESS["201 Created"]
    INSERT -->|"UniqueConstraintError\n(race condition)"| RETURN_EXIST["SELECT lại\nTraả về order vừa tạo"]
```

**Cách sinh key**: Frontend dùng `crypto.randomUUID()` hoặc `uuid` library → UUIDv4 (VD: `550e8400-e29b-41d4-a716-446655440000`).
**Nơi lưu**: Cột `orders.idempotency_key VARCHAR(255) UNIQUE` — lưu bền vững trong SQL, không dùng Redis TTL vì cần tham chiếu lâu dài.
**Kiểm tra trùng**: SELECT before INSERT (tầng ứng dụng) + Unique Index (tầng DB) = 2 lớp bảo vệ.

## 5. Ràng buộc

- Lua Script phải thực thi nguyên tử — **không** dùng GET rồi SET riêng lẻ cho stock.
- `redisKeysToRevert` được track từ đầu — nếu bất kỳ bước nào fail, rollback Redis ngay lập tức.
- Order hết hạn sau **15 phút** — Worker cross-check với Gateway trước khi hủy (tránh hủy nhầm đơn đã thanh toán nhưng webhook chưa về).
- Cache phải bị invalidate ngay sau khi đặt hàng thành công để trang concert hiển thị số vé mới.

## 6. Tiêu chí chấp nhận (từ SpecKit US1, US2, US3, US6, US7)

### AC-PAYMENT-01: Chống bán lố vé (US1 — SC-001)
- **Given** loại vé SVIP có `total_quantity = 200`
- **When** 500 users gọi đồng thời `POST /api/orders` trong cùng 1 giây
- **Then** chỉ tối đa 200 đơn hàng được tạo thành công; 300 còn lại nhận `400 "Vé đã hết"` — **0% over-selling**
- **Test file**: `concurrency/ticket_contention.test.js` ✅ PASS (32ms)

### AC-PAYMENT-02: Giới hạn cá nhân (US6 — SC-006)
- **Given** `max_per_user = 2` cho một loại vé
- **When** 1 user gửi đồng thời 5 request mua vé
- **Then** chỉ tối đa 2 vé được đặt thành công; 3 request còn lại nhận `400 "Vượt giới hạn"`
- **Test file**: `concurrency/user_limit.test.js` ✅ PASS (39ms)

### AC-PAYMENT-03: Chống trùng đơn (US3 — SC-004)
- **Given** user đã có đơn với `idempotencyKey = K`
- **When** gửi lại request `POST /api/orders` với cùng `K`
- **Then** nhận `200 OK` với đơn hàng cũ — không tạo đơn mới, không trừ tồn kho thêm
- **Test file**: `resilience/payment_timeout.test.js` ✅ PASS (16ms)

### AC-PAYMENT-04: Circuit Breaker (US3 — SC-003)
- **Given** Mock Gateway trả về timeout liên tục
- **When** Circuit Breaker chuyển sang trạng thái OPEN
- **Then** các request mới đến nhận ngay `{status: "UNAVAILABLE"}` (< 100ms, không chờ timeout 3s); API `GET /api/concerts` vẫn hoạt động < 500ms
- **Test file**: `resilience/payment_timeout.test.js` ✅ PASS (42ms)

### AC-PAYMENT-05: Rate Limiting (US2 — SC-002)
- **Given** hệ thống đang hoạt động bình thường
- **When** 1 IP gửi 51 request trong 1 giây
- **Then** request thứ 51 bị chặn `403`, IP bị khóa 24h; các request trong ngưỡng vẫn nhận phản hồi < 2s

### AC-PAYMENT-06: Cache realtime (US7 — SC-007)
- **Given** concert đang được cache với stock = 200
- **When** 1 đơn hàng mua 5 vé vừa được tạo thành công
- **Then** trong vòng 5 giây, người dùng khác xem chi tiết concert sẽ thấy stock đã giảm (cache bị invalidate, query DB mới)
