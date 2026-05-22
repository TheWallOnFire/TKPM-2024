# TicketBox — Technical Design

## Kiến trúc tổng thể

### Architectural Style: Modular Monolith + Event-Driven

TicketBox sử dụng kiến trúc **Modular Monolith** cho backend với các module tách biệt theo chức năng, kết hợp **Event-Driven** qua BullMQ message queue cho các tác vụ bất đồng bộ.

**Lý do lựa chọn:**
- **Monolith**: Đơn giản để deploy, debug, phù hợp với quy mô đồ án. Tránh complexity không cần thiết của microservices.
- **Modular**: Tách code theo domain (concert, order, payment, notification, checkin) — dễ maintain và mở rộng.
- **Event-Driven**: Decouple các tác vụ nặng (gửi email, AI processing, CSV import) khỏi request-response cycle.

### Thành phần chính

| Thành phần | Công nghệ | Vai trò |
|:--|:--|:--|
| Web App (Frontend) | React 18 + Vite | SPA cho khán giả + Admin dashboard |
| Backend API | Node.js + Express | REST API + WebSocket server |
| Database | PostgreSQL 16 | Lưu trữ chính (ACID transactions) |
| Cache / Rate Limiter | Redis 7 | Cache, rate limiting, session, atomic counters |
| Message Queue | BullMQ (Redis-backed) | Async jobs: email, AI bio, CSV import, reminders |
| Real-time | Socket.IO | Cập nhật số vé còn lại real-time |

### Ảnh hưởng khi sự cố

| Thành phần gặp sự cố | Ảnh hưởng |
|:--|:--|
| PostgreSQL down | Toàn bộ hệ thống ngừng (single point of failure) |
| Redis down | Mất cache → tải DB tăng; rate limiting tắt; mua vé chậm hơn nhưng vẫn hoạt động (fallback) |
| BullMQ Worker down | Email/notification bị delay; AI bio không xử lý; CSV không import — hệ thống chính vẫn chạy |
| Payment Gateway down | Circuit Breaker kích hoạt → disable nút thanh toán; browse concert/xem vé vẫn bình thường |
| Frontend down | Users không truy cập được; API vẫn hoạt động |

---

## C4 Diagram

### Level 1 — System Context

```mermaid
C4Context
    title TicketBox - System Context Diagram

    Person(audience, "Khán giả", "Xem concert, mua vé, nhận e-ticket")
    Person(organizer, "Ban tổ chức", "Tạo/quản lý concert, theo dõi doanh thu")
    Person(checker, "Nhân sự soát vé", "Quét QR tại cổng vào")

    System(ticketbox, "TicketBox", "Hệ thống bán vé concert trực tuyến")

    System_Ext(payment, "Payment Gateway", "VNPAY / MoMo - Xử lý thanh toán")
    System_Ext(ai, "AI Service", "Google Gemini - Tạo bio nghệ sĩ")
    System_Ext(email, "Email Service", "SMTP - Gửi e-ticket và thông báo")
    System_Ext(csv_system, "Hệ thống nhãn hàng", "Gửi CSV khách mời VIP")

    Rel(audience, ticketbox, "Xem concert, mua vé, check-in")
    Rel(organizer, ticketbox, "Quản lý concert và vé")
    Rel(checker, ticketbox, "Quét QR soát vé")
    Rel(ticketbox, payment, "Xử lý thanh toán", "HTTPS")
    Rel(ticketbox, ai, "Tạo bio nghệ sĩ", "HTTPS API")
    Rel(ticketbox, email, "Gửi email xác nhận", "SMTP")
    Rel(csv_system, ticketbox, "Gửi CSV khách mời", "File")
```

### Level 2 — Container

```mermaid
C4Container
    title TicketBox - Container Diagram

    Person(audience, "Khán giả")
    Person(organizer, "Ban tổ chức")
    Person(checker, "Nhân sự soát vé")

    System_Boundary(ticketbox, "TicketBox System") {
        Container(webapp, "Web Application", "React 18 + Vite", "SPA: xem concert, mua vé, admin dashboard")
        Container(pwa, "Check-in PWA", "React + IndexedDB", "Quét QR, offline support")
        Container(api, "Backend API", "Node.js + Express", "REST API + WebSocket + Business Logic")
        ContainerDb(db, "Database", "PostgreSQL 16", "Users, Concerts, Orders, Tickets, GuestList")
        ContainerDb(cache, "Cache & Queue", "Redis 7", "Cache, Rate Limiting, BullMQ Jobs")
        Container(worker, "Background Worker", "BullMQ Processor", "Email, AI Bio, CSV Import, Reminders")
    }

    System_Ext(payment, "Payment Gateway", "VNPAY / MoMo")
    System_Ext(ai, "AI Service", "Google Gemini")
    System_Ext(smtp, "SMTP Server", "Email delivery")

    Rel(audience, webapp, "Sử dụng", "HTTPS")
    Rel(organizer, webapp, "Quản trị", "HTTPS")
    Rel(checker, pwa, "Soát vé", "HTTPS / Offline")
    Rel(webapp, api, "API calls", "HTTPS + WebSocket")
    Rel(pwa, api, "Sync data", "HTTPS")
    Rel(api, db, "Read/Write", "TCP/5432")
    Rel(api, cache, "Cache/Queue", "TCP/6379")
    Rel(worker, cache, "Process jobs", "TCP/6379")
    Rel(worker, db, "Read/Write", "TCP/5432")
    Rel(api, payment, "Payment requests", "HTTPS")
    Rel(worker, ai, "Generate bio", "HTTPS")
    Rel(worker, smtp, "Send emails", "SMTP")
```

---

## High-Level Architecture Diagram

```mermaid
graph TB
    subgraph Clients
        WEB[Web App<br/>React + Vite]
        PWA[Check-in PWA<br/>IndexedDB + Camera]
    end

    subgraph API Layer
        NGINX[Reverse Proxy<br/>Rate Limit L1]
        API[Express API Server<br/>JWT Auth + RBAC]
        WS[Socket.IO Server<br/>Real-time updates]
    end

    subgraph Data Layer
        PG[(PostgreSQL<br/>Primary Data Store)]
        REDIS[(Redis<br/>Cache + Queue + Rate Limit)]
    end

    subgraph Background Workers
        WORKER[BullMQ Worker]
        EMAIL_JOB[Email Job]
        AI_JOB[AI Bio Job]
        CSV_JOB[CSV Import Job]
        REMINDER_JOB[Reminder Job]
    end

    subgraph External Systems
        PAY[Payment Gateway<br/>Mock VNPAY/MoMo]
        GEMINI[Google Gemini<br/>AI Service]
        SMTP[SMTP Server]
        CSV_FILE[CSV Files<br/>Guest List]
    end

    WEB -->|HTTPS| API
    WEB -->|WSS| WS
    PWA -->|HTTPS + Offline| API

    API -->|Read/Write| PG
    API -->|Cache/Rate Limit| REDIS
    API -->|Payment| PAY
    API -->|Enqueue Jobs| REDIS

    WS -->|Ticket Updates| REDIS

    WORKER -->|Dequeue| REDIS
    WORKER --> EMAIL_JOB --> SMTP
    WORKER --> AI_JOB --> GEMINI
    WORKER --> CSV_JOB --> CSV_FILE
    WORKER --> REMINDER_JOB --> SMTP

    WORKER -->|Update DB| PG

    style PG fill:#336791,color:#fff
    style REDIS fill:#DC382D,color:#fff
    style PAY fill:#f39c12,color:#fff
    style GEMINI fill:#4285F4,color:#fff
```

### Luồng dữ liệu quan trọng

1. **Mua vé**: Client → API → Redis (rate limit check) → PostgreSQL (lock + decrement) → Payment Gateway → PostgreSQL (confirm) → Redis (invalidate cache) → Socket.IO (broadcast remaining) → BullMQ (enqueue email)
2. **Soát vé offline**: PWA pre-sync tickets → IndexedDB → Scan QR locally → Queue sync → Online: sync to API → PostgreSQL
3. **CSV Import**: Cron trigger → Read CSV file → Validate rows → Batch upsert PostgreSQL → Log errors

---

## Thiết kế cơ sở dữ liệu

### Lựa chọn: PostgreSQL (SQL)

**Lý do:**
- **ACID Transactions**: Bắt buộc cho giao dịch tài chính (mua vé, thanh toán)
- **Row-level Locking**: `SELECT FOR UPDATE` cho tranh chấp vé
- **Constraints**: UNIQUE, CHECK, FOREIGN KEY đảm bảo data integrity
- **JSON support**: Lưu metadata linh hoạt khi cần
- **Mature ecosystem**: Sequelize ORM, production-proven

### Entity Relationship Diagram

```mermaid
erDiagram
    USERS ||--o{ ORDERS : places
    USERS ||--o{ TICKETS : owns
    CONCERTS ||--o{ TICKET_TYPES : has
    CONCERTS ||--o{ ORDERS : "ordered for"
    CONCERTS ||--o{ GUEST_LIST : has
    TICKET_TYPES ||--o{ ORDER_ITEMS : contains
    ORDERS ||--o{ ORDER_ITEMS : contains
    ORDERS ||--o{ TICKETS : generates
    TICKET_TYPES ||--o{ TICKETS : "issued as"
    TICKETS ||--o{ CHECK_IN_SYNC : "checked via"

    USERS {
        uuid id PK
        string email UK
        string password_hash
        string full_name
        string phone
        enum role "AUDIENCE|ORGANIZER|CHECKER"
        timestamp created_at
    }

    CONCERTS {
        uuid id PK
        string title
        text description
        string artist_name
        text artist_bio
        string venue
        string address
        timestamp event_date
        timestamp doors_open
        string cover_image
        text seat_map_svg
        enum status "DRAFT|PUBLISHED|CANCELLED|COMPLETED"
        timestamp sale_start_date
        uuid created_by FK
        timestamp created_at
        timestamp updated_at
    }

    TICKET_TYPES {
        uuid id PK
        uuid concert_id FK
        string name "GA|SVIP|VIP|CAT1|CAT2"
        decimal price
        int total_quantity
        int remaining_quantity
        int max_per_user
        timestamp sale_start
        timestamp sale_end
        string zone_id
    }

    ORDERS {
        uuid id PK
        uuid user_id FK
        uuid concert_id FK
        decimal total_amount
        enum status "PENDING|PAID|FAILED|CANCELLED|EXPIRED"
        string idempotency_key UK
        string payment_method
        string payment_ref
        timestamp created_at
        timestamp paid_at
    }

    ORDER_ITEMS {
        uuid id PK
        uuid order_id FK
        uuid ticket_type_id FK
        int quantity
        decimal unit_price
    }

    TICKETS {
        uuid id PK
        uuid order_id FK
        uuid ticket_type_id FK
        uuid user_id FK
        string qr_code UK
        enum status "VALID|USED|CANCELLED"
        timestamp checked_in_at
        uuid checked_in_by
    }

    GUEST_LIST {
        uuid id PK
        uuid concert_id FK
        string guest_name
        string guest_email
        string guest_phone
        string sponsor_name
        string zone
        enum status "PENDING|CONFIRMED|CHECKED_IN"
        string csv_batch_id
        timestamp imported_at
    }

    CHECK_IN_SYNC {
        uuid id PK
        uuid ticket_id FK
        uuid guest_id FK
        uuid checker_id FK
        timestamp checked_at
        timestamp synced_at
        string device_id
        boolean is_synced
    }

    NOTIFICATIONS {
        uuid id PK
        uuid user_id FK
        string type
        string channel
        text content
        enum status "PENDING|SENT|FAILED"
        timestamp sent_at
    }

    IDEMPOTENCY_KEYS {
        string key PK
        uuid user_id FK
        json response
        enum status "PROCESSING|COMPLETED|FAILED"
        timestamp created_at
        timestamp expires_at
    }
```

---

## Thiết kế kiểm soát truy cập

### Mô hình: RBAC (Role-Based Access Control)

#### Roles và Permissions

| Permission | AUDIENCE | ORGANIZER | CHECKER |
|:--|:--:|:--:|:--:|
| Xem danh sách concert | ✅ | ✅ | ✅ |
| Xem chi tiết concert | ✅ | ✅ | ✅ |
| Mua vé | ✅ | ❌ | ❌ |
| Xem vé của mình | ✅ | ❌ | ❌ |
| Tạo/sửa/hủy concert | ❌ | ✅ | ❌ |
| Cấu hình loại vé | ❌ | ✅ | ❌ |
| Xem thống kê doanh thu | ❌ | ✅ | ❌ |
| Upload PDF nghệ sĩ | ❌ | ✅ | ❌ |
| Import CSV khách mời | ❌ | ✅ | ❌ |
| Quét QR soát vé | ❌ | ❌ | ✅ |
| Xác nhận khách mời VIP | ❌ | ❌ | ✅ |

#### Kiểm tra quyền tại từng điểm truy cập

1. **API Endpoints**: Middleware `rbac(allowedRoles)` kiểm tra JWT token → extract role → so sánh với allowed roles → 403 nếu không đủ quyền
2. **Frontend Routes**: React Router guards kiểm tra role từ auth context → redirect nếu không đủ quyền
3. **PWA Check-in**: Chỉ users có role CHECKER mới có thể đăng nhập vào check-in mode

#### Implementation

```
Request → JWT Middleware (verify token) → RBAC Middleware (check role) → Controller
```

- JWT chứa: `{ userId, email, role, iat, exp }`
- Middleware chain: `authenticate → authorize(['ORGANIZER']) → controller`
- Token expiry: 24h cho web, 72h cho check-in PWA (longer vì offline scenarios)

---

## Thiết kế các cơ chế bảo vệ hệ thống

### 1. Kiểm soát tải đột biến — Token Bucket Algorithm

**Giải pháp**: Token Bucket với Redis (Lua script cho atomic operations)

**Cách hoạt động:**
- Mỗi user/IP có một "bucket" chứa tokens trong Redis
- Mỗi request tiêu tốn 1 token
- Tokens được refill theo tốc độ cố định
- Khi bucket rỗng → reject request với HTTP 429

**Cấu hình:**

| Endpoint | Bucket Size | Refill Rate | Scope |
|:--|:--|:--|:--|
| `POST /api/orders` | 5 | 1 token/12s | Per user |
| `GET /api/concerts` | 30 | 1 token/2s | Per IP |
| `POST /api/auth/login` | 5 | 1 token/60s | Per IP |

**Lý do chọn Token Bucket** (thay vì Fixed/Sliding Window):
- Cho phép burst ngắn (khi bucket đầy) nhưng kiểm soát rate dài hạn
- Smooth hơn Fixed Window (không có boundary problem)
- Đơn giản implement hơn Sliding Window Log

**Lua Script** (atomic trong Redis):
```lua
local key = KEYS[1]
local capacity = tonumber(ARGV[1])
local refillRate = tonumber(ARGV[2])
local now = tonumber(ARGV[3])

local bucket = redis.call('hmget', key, 'tokens', 'lastRefill')
local tokens = tonumber(bucket[1]) or capacity
local lastRefill = tonumber(bucket[2]) or now

local elapsed = now - lastRefill
local newTokens = math.min(capacity, tokens + elapsed * refillRate)

if newTokens >= 1 then
    redis.call('hmset', key, 'tokens', newTokens - 1, 'lastRefill', now)
    redis.call('expire', key, math.ceil(capacity / refillRate) * 2)
    return 1  -- allowed
else
    return 0  -- rejected
end
```

### 2. Xử lý cổng thanh toán không ổn định — Circuit Breaker

**Giải pháp**: Circuit Breaker pattern với 3 trạng thái

```mermaid
stateDiagram-v2
    [*] --> CLOSED
    CLOSED --> OPEN : failures >= threshold (5 trong 60s)
    OPEN --> HALF_OPEN : sau timeout (30s)
    HALF_OPEN --> CLOSED : test request thành công
    HALF_OPEN --> OPEN : test request thất bại
```

**Các trạng thái:**

| Trạng thái | Hành vi | Điều kiện chuyển |
|:--|:--|:--|
| **CLOSED** | Forward tất cả requests đến payment gateway | Failure count ≥ 5 trong 60s → OPEN |
| **OPEN** | Reject ngay lập tức, return "Thanh toán tạm thời không khả dụng" | Sau 30s → HALF_OPEN |
| **HALF_OPEN** | Cho phép 1 test request | Success → CLOSED, Fail → OPEN |

**Graceful Degradation khi OPEN:**
- Users vẫn xem concert, xem vé còn lại bình thường
- Nút "Thanh toán" hiển thị "Hệ thống thanh toán đang bảo trì" thay vì disabled
- Admin dashboard vẫn hoạt động đầy đủ
- Socket.IO vẫn broadcast ticket updates

### 3. Chống trừ tiền hai lần — Idempotency Key

**Giải pháp**: Client-generated UUID làm idempotency key kết hợp với cơ chế Redis Atomic Distributed Lock.

**Luồng xử lý:**

```mermaid
sequenceDiagram
    participant Client
    participant API
    participant Redis
    participant DB
    participant Payment

    Client->>Client: Generate UUID idempotency_key
    Client->>API: POST /orders (idempotency_key in header)
    API->>Redis: GET idempotency:{key}
    
    alt Key exists + COMPLETED
        Redis-->>API: Cached response
        API-->>Client: Return cached response (200)
    else Key exists + PROCESSING
        Redis-->>API: Status = PROCESSING
        API-->>Client: Return 409 Conflict
    else Key not found
        API->>Redis: SET idempotency:{key} = PROCESSING (NX, EX 86400)
        API->>DB: Create order (PENDING)
        API->>Payment: Process payment
        alt Payment success
            Payment-->>API: Success
            API->>DB: Update order (PAID) + decrement tickets
            API->>Redis: SET idempotency:{key} = COMPLETED + cached response
            API-->>Client: Return 200 + order details
        else Payment failure
            Payment-->>API: Failure
            API->>DB: Update order (FAILED)
            API->>Redis: DELETE idempotency:{key}
            API-->>Client: Return 402 Payment Failed
        end
    end
```

**Chi tiết giải quyết bài toán Key:**

1. **Cơ chế sinh Khóa (Key Generation)**:
   - Client sinh mã UUID v4 ngẫu nhiên ngay khi người dùng nhấn nút "Thanh toán".
   - Key được truyền qua HTTP Header: `Idempotency-Key: <UUID>`.
2. **Cơ chế xử lý bất đồng bộ nguyên tử (Atomic Check-and-Set)**:
   - Sử dụng lệnh `SET key value NX PX` của Redis. Ở đây:
     - `NX`: Chỉ lưu nếu key chưa tồn tại.
     - `PX 86400000`: Hết hạn (TTL) sau 24 giờ.
   - Thao tác này là atomic (nguyên tử), đảm bảo hai request trùng lặp gửi cùng một lúc thì chỉ có một request ghi nhận trạng thái `PROCESSING` thành công, request còn lại bị reject lập tức.
3. **Phân chia Namespace trong Redis**:
   Để tránh xung đột khóa giữa các tính năng khác nhau sử dụng chung một cụm Redis, dự án áp dụng quy tắc đặt tên khóa theo dạng tiền tố (Namespace) như sau:
   - `idempotency:order:<idempotency_key>`: Trạng thái và phản hồi cache của đơn hàng.
   - `tickets:inventory:<concert_id>:<ticket_type_id>`: Số lượng vé còn lại trong kho.
   - `rate_limit:<user_id_or_ip>`: Bucket token phục vụ giới hạn lượt gọi API.
   - `cache:concerts:detail:<concert_id>`: Cache thông tin concert.
4. **Giải pháp xử lý lỗi cổng thanh toán**:
   - Nếu thanh toán thất bại từ cổng ngân hàng, backend sẽ chạy lệnh `DEL idempotency:order:<idempotency_key>` trên Redis để cho phép người dùng bấm thử lại một giao dịch mới với chính key đó (hoặc sinh key mới).

### 4. Caching — Cache-Aside với Redis

**Chiến lược**: Cache-Aside (Lazy Loading)

**Cách hoạt động:**
1. Request đến → check Redis cache
2. Cache HIT → return cached data
3. Cache MISS → query PostgreSQL → store in Redis → return data

**Cấu hình TTL:**

| Đối tượng | TTL | Lý do | Invalidation |
|:--|:--|:--|:--|
| Danh sách concert | 5 phút | Ít thay đổi, high read | Invalidate khi tạo/sửa/hủy concert |
| Chi tiết concert | 5 phút | Ít thay đổi | Invalidate khi update concert |
| Số vé còn lại | 10 giây | Thay đổi thường xuyên khi mở bán | Invalidate proactively khi giao dịch thành công |
| Concert seat map | 1 giờ | Hầu như không thay đổi | Manual invalidate |

**Invalidation chủ động:**
- Khi order PAID thành công → invalidate `tickets:remaining:{concertId}` ngay lập tức
- Broadcast new count qua Socket.IO → frontend update không cần poll

```
Cache Key Pattern:
  concerts:list              → Danh sách concert (paginated)
  concerts:detail:{id}       → Chi tiết 1 concert
  tickets:remaining:{id}     → Số vé còn lại của concert
  concerts:seatmap:{id}      → SVG seat map
```

---

## Mô Tả Các Luồng Nghiệp Vụ Quan Trọng

### Luồng 1: Mua Vé (Ticket Purchase Flow)

Từ khi bấm "Mua vé" đến khi nhận e-ticket:

```mermaid
sequenceDiagram
    autonumber
    actor Khán giả
    participant WebApp as Web App
    participant API as Backend API
    participant Redis
    participant DB as PostgreSQL
    participant Payment as Payment Gateway
    participant Worker as BullMQ Worker

    Khán giả->>WebApp: Chọn loại vé + số lượng → Bấm Mua
    WebApp->>WebApp: Sinh Idempotency-Key (UUID v4)
    WebApp->>API: POST /api/orders {concertId, items, idempotencyKey}
    API->>Redis: GET idempotency:order:{key}
    Redis-->>API: null (key mới)
    API->>Redis: SET key=PROCESSING (NX, TTL 24h)
    API->>Redis: DECRBY tickets:inventory:{ttId} {qty}
    Redis-->>API: Số vé còn lại sau khi giảm

    alt Số vé âm → Hết vé
        API->>Redis: INCRBY (rollback)
        API-->>WebApp: 400 "Vé đã bán hết"
        WebApp-->>Khán giả: Thông báo hết vé
    else Còn vé
        API->>DB: BEGIN TRANSACTION
        API->>DB: CHECK per-user limit
        API->>DB: INSERT Order (PENDING) + OrderItems
        API->>DB: COMMIT
        API->>Worker: Enqueue order-expiry-job (delay 10 phút)
        API->>Redis: SET key=COMPLETED
        API-->>WebApp: 201 {order, paymentUrl}
        WebApp-->>Khán giả: Chuyển hướng trang thanh toán
        Khán giả->>Payment: Thực hiện thanh toán
        Payment-->>API: Webhook IPN (PAID)
        API->>DB: UPDATE order→PAID
        API->>DB: INSERT Tickets (QR code cho từng vé)
        API->>Redis: DEL cache concerts:detail:{id}
        API->>API: Socket.IO emit ticketUpdate
        API->>Worker: Enqueue email-notification-job
        Worker-->>Khán giả: 📧 Email xác nhận + E-ticket QR
    end
```

### Luồng 2: Soát Vé Khi Mất Mạng & Đồng Bộ Lại

```mermaid
sequenceDiagram
    autonumber
    actor Checker as Nhân sự soát vé
    participant PWA
    participant IndexedDB
    participant ServiceWorker as Service Worker
    participant API as Backend API
    participant DB as PostgreSQL

    note over PWA,IndexedDB: TRƯỚC SỰ KIỆN — Chuẩn bị dữ liệu offline
    PWA->>API: GET /api/concerts/{id}/tickets (bulk download)
    API->>DB: SELECT all valid tickets for concert
    DB-->>API: Danh sách {qrCode, ticketId, status}
    API-->>PWA: ~50.000 ticket records
    PWA->>IndexedDB: Lưu toàn bộ vào local store

    note over Checker,IndexedDB: TẠI SỰ KIỆN — Quét QR (có thể offline)
    Checker->>PWA: Quét QR code của khán giả
    PWA->>IndexedDB: Lookup qrCode
    IndexedDB-->>PWA: Ticket record

    alt Vé hợp lệ (VALID)
        PWA->>IndexedDB: UPDATE ticket.status = USED\nINSERT outbox {ticketId, checkedAt, deviceId}
        PWA-->>Checker: ✅ Vào cổng được
    else Vé đã dùng (USED)
        PWA-->>Checker: ❌ Vé đã sử dụng
    else Vé không tìm thấy
        PWA-->>Checker: ❌ Vé không hợp lệ
    end

    note over PWA,API: KHI CÓ MẠNG TRỞ LẠI — Đồng bộ
    ServiceWorker->>ServiceWorker: Phát hiện online event
    ServiceWorker->>IndexedDB: Đọc toàn bộ outbox records
    IndexedDB-->>ServiceWorker: Danh sách check-in offline
    ServiceWorker->>API: POST /api/checkin/sync {records: [...]}
    API->>DB: BEGIN TRANSACTION
    loop Từng record
        API->>DB: Kiểm tra ticket.status trên server
        alt Chưa check-in trên server
            API->>DB: UPDATE ticket→USED, INSERT checkin_sync
        else Đã check-in trên server (conflict)
            API->>DB: INSERT checkin_conflicts (ghi nhận điều tra)
        end
    end
    API->>DB: COMMIT
    API-->>ServiceWorker: {processed: [...ticketIds], conflicts: [...]}
    ServiceWorker->>IndexedDB: XÓA outbox records đã xử lý thành công
```

### Luồng 3: Nhập Danh Sách Khách Mời từ CSV

```mermaid
flowchart TD
    A([Ban tổ chức upload CSV\nPOST /api/concerts/:id/import-guests]) --> B{Validate file\n.csv, ≤ 5MB}
    B -->|Không hợp lệ| E1([400 Bad Request])
    B -->|Hợp lệ| C[Lưu file tạm\nuploads/]
    C --> D[Enqueue BullMQ\ncsv-import-queue]
    D --> R([202 Accepted\nXử lý ngầm trong nền])
    D -.->|Bất đồng bộ| W[CSV Worker nhận job]
    W --> F{Validate header\ncó cột guest_name?}
    F -->|Không có| E2[Job failed\nLog lỗi rõ ràng]
    F -->|Có| G[BEGIN Transaction]
    G --> H[Parse từng dòng CSV]
    H --> I{Email đã tồn tại\ntrong concert này?}
    I -->|Trùng lặp| J[Skip dòng\nghi log WARN]
    I -->|Chưa tồn tại| K{Validate dữ liệu\nname không rỗng}
    K -->|Lỗi| L[Skip dòng\nghi log ERROR]
    K -->|Hợp lệ| M[INSERT guest_list]
    J --> N{Còn dòng\ntiếp theo?}
    L --> N
    M --> N
    N -->|Có| H
    N -->|Hết| O[COMMIT Transaction]
    O --> P[Xóa file CSV tạm]
    P --> Q([Job hoàn thành\nLog: imported X, skipped Y])
```

---

## Các quyết định kỹ thuật quan trọng (ADR)

### ADR-1: SQL (PostgreSQL) thay vì NoSQL

**Lựa chọn**: PostgreSQL
**Lý do**: Dữ liệu có quan hệ rõ ràng (user → order → ticket → concert). Cần ACID cho giao dịch tài chính. Row-level locking cho ticket contention.
**Đánh đổi**: Scaling horizontal khó hơn NoSQL, nhưng chấp nhận được với quy mô đồ án.

### ADR-2: JWT thay vì Session

**Lựa chọn**: JWT (JSON Web Token)
**Lý do**: Stateless authentication phù hợp cho SPA + PWA offline. Không cần session store riêng. Token chứa role để RBAC check nhanh.
**Đánh đổi**: Không thể revoke token trước khi hết hạn (mitigation: short TTL + refresh token).

### ADR-3: BullMQ thay vì RabbitMQ/Kafka

**Lựa chọn**: BullMQ (Redis-backed)
**Lý do**: Đã dùng Redis cho cache/rate limiting → không cần thêm infrastructure. API đơn giản. Đủ cho quy mô đồ án.
**Đánh đổi**: Không durable bằng Kafka/RabbitMQ, nhưng chấp nhận được vì jobs không mission-critical (email delay vài giây OK).

### ADR-4: Pessimistic Locking cho ticket contention

**Lựa chọn**: Pessimistic Locking (`SELECT FOR UPDATE`)
**Lý do**: Với SVIP chỉ 200 chỗ và hàng nghìn concurrent buyers, optimistic locking sẽ gây retry storm. Pessimistic locking đảm bảo chỉ 1 transaction có thể modify ticket count tại một thời điểm.
**Đánh đổi**: Throughput thấp hơn optimistic locking trong trường hợp low contention, nhưng ticket purchase là high-contention scenario.

### ADR-5: PWA thay vì Native Mobile App cho Check-in

**Lựa chọn**: Progressive Web App
**Lý do**: Cross-platform (iOS + Android) không cần build riêng. IndexedDB cho offline storage. Camera API cho QR scanning. Service Worker cho background sync.
**Đánh đổi**: Performance kém hơn native app, camera access có thể hạn chế trên một số device cũ.

### ADR-6: Sử dụng UUIDv4 cho Khóa chính (Primary Key) của Database

**Lựa chọn**: UUIDv4 thay vì Auto-increment Integer (ID tự tăng)
**Lý do**:
1. **Bảo mật**: Tránh các cuộc tấn công đoán trước ID (Enumeration Attacks), ngăn kẻ xấu duyệt/phán đoán mã số vé hoặc đơn đặt hàng của người khác thông qua số thứ tự tự tăng.
2. **Khả năng Offline Sync**: Thiết bị soát vé offline (PWA) cần tạo bản ghi logs soát vé cục bộ trong IndexedDB. Việc sử dụng UUIDv4 cho phép máy khách tự sinh ID ngẫu nhiên không trùng lặp mà không cần kết nối về server trung tâm để xin cấp số ID tự tăng, loại bỏ hoàn toàn khả năng xung đột ID khi đồng bộ (sync) dữ liệu online trở lại.
**Đánh đổi**: Dung lượng lưu trữ lớn hơn (16 bytes so với 4 hoặc 8 bytes của Integer) và hiệu năng đánh index/sorting thấp hơn một chút, nhưng không đáng kể đối với hạ tầng phần cứng hiện đại.

### ADR-7: Quản lý Khóa Bí mật và Biến Môi trường (Secrets Management)

**Lựa chọn**: Sử dụng tệp cấu hình `.env` kết hợp thư viện `dotenv` và lưu trữ key qua biến môi trường của hệ điều hành/Docker container.
**Lý do**:
1. **Ngăn chặn lộ khóa**: Các khóa bảo mật cao như `JWT_SECRET`, mật khẩu cơ sở dữ liệu (`DB_PASSWORD`), và khóa kết nối mô hình AI (`GEMINI_API_KEY`) tuyệt đối không được ghi trực tiếp (hardcode) vào mã nguồn để tránh bị lộ khi đẩy code lên GitHub.
2. **Linh hoạt đa môi trường**: Dễ dàng thay đổi cấu hình kết nối khi chạy ở môi trường Development cục bộ và môi trường Production Docker mà không cần chỉnh sửa mã nguồn.
**Đánh đổi**: Cần phải hướng dẫn thành viên và người chấm cài đặt file `.env.example` thủ công khi chạy dự án.

