# System Design: TicketBox

## 1. Kiến trúc tổng thể

TicketBox áp dụng mô hình **Modular Monolith với Background Worker tách biệt**, chạy trên Docker Compose với các container riêng lẻ, giao tiếp nội bộ qua mạng Docker Bridge.

**Lý do chọn kiến trúc này:**
- API server (Express) chỉ xử lý các tác vụ đồng bộ (Auth, Validation, Rate Limiting, gọi Redis/DB) để giảm độ trễ tối đa.
- Toàn bộ tác vụ nặng (sinh Artist Bio bằng Gemini AI, gửi email SMTP, import CSV, tự hủy đơn hết hạn) được đẩy vào **BullMQ Queue (Redis)** và xử lý bởi **Worker process riêng** — không bao giờ block HTTP server.
- Checker PWA chạy độc lập với Service Worker + IndexedDB để đảm bảo offline-first.

---

## 2. C4 Diagram — Level 1: System Context

![Design 1](specs/image/design_1.png)

```mermaid
graph TB
    subgraph Actors
        A1["👤 Khán Giả\n(Audience)"]
        A2["🏢 Ban Tổ Chức\n(Organizer/Admin)"]
        A3["🔍 Đội Soát Vé\n(Checker)"]
    end

    subgraph TicketBox["🎫 TicketBox System"]
        TB[("Hệ thống bán vé\nconcert trực tuyến")]
    end

    subgraph External["Hệ thống ngoài"]
        P["💳 Mock Payment Gateway\n(Port 4000)"]
        G["🤖 Google Gemini AI\n(gemini-2.5-flash)"]
        E["📧 Email Service\n(SMTP/Nodemailer)"]
    end

    A1 -->|"Tìm concert, mua vé\nxem lịch sử đơn hàng"| TB
    A2 -->|"Tạo sự kiện, upload CSV\nxem dashboard doanh thu"| TB
    A3 -->|"Quét QR offline/online\nđồng bộ check-in"| TB

    TB -->|"Tạo payment link\nNhận webhook thanh toán"| P
    TB -->|"Upload PDF nghệ sĩ\nNhận Artist Bio text"| G
    TB -->|"Gửi E-Ticket QR\nNhắc nhở sự kiện 24h"| E
```

---

## 3. C4 Diagram — Level 2: Container Diagram

![Design 2](specs/image/design_2.png)

```mermaid
graph TB
    subgraph Clients["🖥️ Client Layer"]
        FE["Frontend Web\nReact + Vite\nPort :3000"]
        ADM["Admin Portal\nReact + Vite\n127.0.0.1:3002"]
        PWA["Checker PWA\nReact + IndexedDB\nPort :3001"]
    end

    subgraph Backend["⚙️ Backend Layer"]
        API["Backend API Server\nNode.js + Express\nPort :5000\n───────────────\n• Auth Middleware (JWT)\n• RBAC (authorize)\n• Rate Limiter (Redis)\n• Circuit Breaker (Opossum)\n• REST API + Socket.IO"]
        WRK["Background Workers\nNode.js + BullMQ\n───────────────\n• order-creation-queue\n• email-queue\n• ai-bio-queue\n• order-expiry-queue\n• csv-import (trong Worker)"]
    end

    subgraph Data["🗄️ Data Layer"]
        PG[("PostgreSQL 16\nPort :5432\n───────────────\nusers, concerts\norders, tickets\ncheck_in_sync\nguests, transactions")]
        RD[("Redis 7\nPort :6379\n───────────────\nCache concert/details\nStock counter (Lua)\nUser limit counter\nBullMQ queues\nToken blacklist")]
    end

    subgraph ExtSvc["🌐 External Services"]
        MOCK["Mock Gateway\nNode.js\nPort :4000"]
        GEM["Google Gemini\ngemini-2.5-flash"]
        SMTP["SMTP Server\nGmail/Nodemailer"]
    end

    FE -->|"REST JSON\nHTTP/HTTPS"| API
    ADM -->|"REST JSON\nHTTP/HTTPS"| API
    PWA -->|"REST JSON (Sync)\nHTTP/HTTPS"| API

    API -->|"Lua Script: DECRBY stock\nINCR rate_limit\nblacklist:token"| RD
    API -->|"Sequelize + Prisma\nSQL Queries"| PG
    API -->|"BullMQ: add job\norder-creation-queue"| RD
    API -->|"Circuit Breaker\nHTTP POST"| MOCK

    WRK -->|"BullMQ: pull job\nfrom Redis queues"| RD
    WRK -->|"INSERT orders\nINSERT tickets\nUPSERT guests"| PG
    WRK -->|"POST /api/generate\nGemini REST API"| GEM
    WRK -->|"sendMail SMTP\nE-Ticket PDF"| SMTP
```

---

## 4. High-Level Architecture Diagram — Luồng dữ liệu & Tích hợp

![Design 3](specs/image/design_3.png)

```mermaid
graph TD
    subgraph "1️⃣ Luồng Mua Vé"
        U1[Khán Giả] -->|"POST /api/orders\n{items, idempotencyKey}"| RL["Rate Limiter\nRedis INCR/EXPIRE\n50 req/s IP\n5 req/10s User"]
        RL -->|Pass| IDEM["Idempotency Check\nSELECT orders WHERE\nidempotency_key = ?"]
        IDEM -->|"Key mới"| LUA["Redis Lua Script\nLUA_SCRIPT_RESERVE_TICKET\nDECRBY stock\nCHECK user_limit"]
        LUA -->|"result=1 (OK)"| Q["BullMQ\norder-creation-queue"]
        Q --> WRK["Worker:\nINSERT orders\nINSERT order_items\nDELETE cache"]
        WRK -->|"Sau 15 phút"| EXP["order-expiry-queue\n(Auto Cancel)"]
    end

    subgraph "2️⃣ Luồng Thanh Toán"
        U2[Khán Giả] -->|"POST /api/orders/:id/pay"| CB["Circuit Breaker\nOpossum\ntimeout=3s\nthreshold=50%\nreset=10s"]
        CB -->|"Closed: Gọi Gateway"| MOCK["Mock Gateway\nPort :4000"]
        CB -->|"Open: Fallback"| UNAVL["status: UNAVAILABLE\n(Graceful Degradation)"]
        MOCK -->|"Webhook callback"| WH["POST /api/payment/callback\nCập nhật orders.status=PAID\nTạo transactions record"]
    end

    subgraph "3️⃣ Luồng Soát Vé Offline"
        C1[Checker] -->|"Khi có mạng: GET /api/tickets"| CACHE["Redis Cache\nhoặc DB query"]
        CACHE --> IDB["IndexedDB\n(Lưu local)"]
        C1 -->|"Mất mạng: Quét QR"| IDB
        IDB -->|"Khi có mạng lại"| SYNC["POST /api/checkin/sync\nbatch records"]
        SYNC -->|"UPDATE tickets.status=CHECKED_IN\nINSERT check_in_sync"| PG2[(PostgreSQL)]
    end

    subgraph "4️⃣ Luồng Import CSV"
        ADM[Admin] -->|"POST /api/concerts/:id/guests"| MUL["Multer\nLưu file uploads/"]
        MUL -->|"Add job"| CSVQ["BullMQ csv-import\n(qua email-queue hoặc worker riêng)"]
        CSVQ -->|"Stream parse từng dòng"| UPSERT["UPSERT INTO guests\nSkip malformed rows\nDedup by email"]
    end

    subgraph "5️⃣ Luồng AI Artist Bio"
        ADM2[Admin] -->|"POST /api/artists/:id/upload-pdf"| MUL2["Multer\nLưu file uploads/"]
        MUL2 -->|"Add job ai-bio-queue"| AIQ["BullMQ\nai-bio-queue"]
        AIQ --> GEM["Google Gemini API\ngemini-2.5-flash\nExtract PDF → Generate Bio"]
        GEM --> DB["UPDATE artists.bio\nDELETE file uploads/"]
    end
```

---

## 5. Thiết kế cơ sở dữ liệu

### 5.1. Lựa chọn Database

| Loại dữ liệu | Database | Lý do |
|---|---|---|
| Users, Concerts, Orders, Tickets, Transactions | **PostgreSQL 16** | Tính ACID bắt buộc cho giao dịch tài chính; quan hệ dữ liệu phức tạp (FK, JOIN); Prisma ORM hỗ trợ tốt |
| Tồn kho vé realtime, giới hạn user, Rate Limit counters, BullMQ Queue | **Redis 7** | Tốc độ I/O in-memory; Lua Script thực thi nguyên tử; BullMQ yêu cầu Redis |
| Cache trang chi tiết concert | **Redis 7** | TTL tự động; `deleteCache` + `deleteCachePattern` để invalidate |

### 5.2. Entity Relationship Diagram

![Design 4](specs/image/design_4.png)

```mermaid
erDiagram
    users {
        uuid id PK
        varchar email UK
        varchar password_hash
        varchar role "AUDIENCE|ADMIN|CHECKER"
        varchar status "ACTIVE|BANNED"
        boolean is_verified
        timestamp created_at
    }

    concerts {
        uuid id PK
        varchar title
        text description
        uuid venue_id FK
        timestamp event_date
        timestamp sale_start_date
        timestamp sale_end_date
        varchar status "DRAFT|PUBLISHED|CANCELLED"
        uuid created_by FK
    }

    ticket_types {
        uuid id PK
        uuid concert_id FK
        varchar name "VIP|SVIP|GA"
        decimal price
        int total_quantity
        int max_per_user "default:4"
        varchar zone_id
    }

    orders {
        uuid id PK
        uuid user_id FK
        uuid concert_id FK
        decimal total_amount
        varchar status "PENDING|PAID|CANCEL|SUCCESS"
        varchar idempotency_key UK "Chống trùng đơn"
        varchar payment_method
        varchar payment_ref
        timestamp created_at
        timestamp paid_at
    }

    order_items {
        uuid id PK
        uuid order_id FK
        uuid ticket_type_id FK
        int quantity
        decimal unit_price
    }

    tickets {
        uuid id PK
        uuid order_id FK
        uuid ticket_type_id FK
        uuid user_id FK
        varchar qr_code UK
        varchar status "VALID|CHECKED_IN|CANCELLED"
        timestamp checked_in_at
        uuid checked_in_by FK
    }

    transactions {
        uuid id PK
        uuid order_id FK
        varchar gateway "MOCK|VNPAY|MOMO"
        varchar gateway_transaction_id
        decimal amount
        varchar status "PENDING|SUCCESS|FAILED"
        json payload
    }

    check_in_sync {
        uuid id PK
        uuid ticket_id FK
        uuid checker_id FK
        timestamp checked_at
        timestamp synced_at
        varchar device_id
        boolean is_synced
    }

    checker_assignments {
        uuid id PK
        uuid checker_id FK
        uuid concert_id FK
        uuid assigned_by FK
    }

    guests {
        uuid id PK
        uuid concert_id FK
        varchar name
        boolean is_confirmed
    }

    venues {
        uuid id PK
        varchar name
        varchar address
    }

    users ||--o{ orders : "đặt"
    users ||--o{ tickets : "sở hữu"
    users ||--o{ checker_assignments : "được phân công"
    concerts ||--o{ ticket_types : "có"
    concerts ||--o{ orders : "thuộc"
    concerts ||--o{ checker_assignments : "cho"
    concerts ||--o{ guests : "có khách mời"
    concerts }o--|| venues : "tổ chức tại"
    orders ||--o{ order_items : "gồm"
    orders ||--o{ tickets : "tạo ra"
    orders ||--o{ transactions : "giao dịch"
    ticket_types ||--o{ order_items : "thuộc"
    ticket_types ||--o{ tickets : "loại vé"
    tickets ||--o{ check_in_sync : "lịch sử quét"
```

### 5.3. Schema chi tiết các entity cốt lõi (Prisma)

```prisma
// ===== USERS =====
model users {
  id               String    @id @default(uuid()) @db.Uuid
  email            String    @unique @db.VarChar(255)
  password_hash    String    @db.VarChar(255)
  role             String?   @default("AUDIENCE") @db.VarChar(50)
  // AUDIENCE | ADMIN | CHECKER
  status           String?   @default("ACTIVE") @db.VarChar(50)
  is_verified      Boolean?  @default(false)
  last_activity_at DateTime? @db.Timestamp(6)
  created_at       DateTime? @default(now()) @db.Timestamp(6)
}

// ===== CONCERTS =====
model concerts {
  id              String    @id @default(uuid()) @db.Uuid
  title           String    @db.VarChar(255)
  description     String?
  venue_id        String?   @db.Uuid
  event_date      DateTime  @db.Timestamp(6)
  doors_open      DateTime? @db.Timestamp(6)
  cover_image     String?   @db.VarChar(255)
  seat_map_svg    String?
  seat_map_config Json?
  status          String?   @default("DRAFT") @db.VarChar(50)
  // DRAFT | PUBLISHED | CANCELLED
  sale_start_date DateTime  @db.Timestamp(6)
  sale_end_date   DateTime? @db.Timestamp(6)
  created_by      String?   @db.Uuid
  created_at      DateTime? @default(now()) @db.Timestamp(6)
}

// ===== TICKET_TYPES =====
model ticket_types {
  id             String    @id @default(uuid()) @db.Uuid
  concert_id     String    @db.Uuid
  name           String    @db.VarChar(50)   // "SVIP", "VIP", "GA"
  price          Decimal   @db.Decimal(12, 2)
  total_quantity Int
  max_per_user   Int?      @default(4)        // Giới hạn mua/tài khoản
  zone_id        String    @db.VarChar(50)
  benefits       String?
  sale_start     DateTime? @db.Timestamp(6)
  sale_end       DateTime? @db.Timestamp(6)

  @@index([concert_id], map: "idx_ticket_types_concert_id")
}

// ===== ORDERS — Entity quan trọng nhất =====
model orders {
  id              String    @id @default(uuid()) @db.Uuid
  user_id         String?   @db.Uuid
  concert_id      String    @db.Uuid
  total_amount    Decimal   @db.Decimal(12, 2)
  status          String?   @default("PENDING") @db.VarChar(50)
  // PENDING → thanh toán → PAID/SUCCESS hoặc hết 15p → CANCEL

  idempotency_key String?   @unique @db.VarChar(255)
  // ⚠️ UNIQUE INDEX: Chống trùng đơn & trừ tiền 2 lần

  payment_method  String?   @db.VarChar(50)   // MOCK | VNPAY | MOMO
  payment_ref     String?   @db.VarChar(255)  // Mã tham chiếu từ Gateway
  created_at      DateTime? @default(now()) @db.Timestamp(6)
  paid_at         DateTime? @db.Timestamp(6)

  @@index([concert_id], map: "idx_orders_concert_id")
  @@index([user_id], map: "idx_orders_user_id")
  @@index([status], map: "idx_orders_status")
}

// ===== TICKETS — Vé thực tế với QR Code =====
model tickets {
  id             String    @id @default(uuid()) @db.Uuid
  order_id       String?   @db.Uuid
  ticket_type_id String    @db.Uuid
  user_id        String?   @db.Uuid
  qr_code        String    @unique @db.VarChar(255)
  // ⚠️ UNIQUE INDEX: Mỗi vé có 1 QR duy nhất
  status         String?   @default("VALID") @db.VarChar(50)
  // VALID | CHECKED_IN | CANCELLED
  checked_in_at  DateTime? @db.Timestamp(6)
  checked_in_by  String?   @db.Uuid  // ID checker

  @@index([order_id], map: "idx_tickets_order_id")
  @@index([qr_code], map: "idx_tickets_qr_code")
}

// ===== TRANSACTIONS — Lịch sử giao dịch thanh toán =====
model transactions {
  id                     String    @id @db.Uuid
  order_id               String    @db.Uuid
  gateway                String    @db.VarChar(50)
  gateway_transaction_id String?   @db.VarChar(255)
  amount                 Decimal   @db.Decimal(12, 2)
  status                 String    @db.VarChar(50)  // PENDING|SUCCESS|FAILED
  payload                Json?     // Raw webhook payload từ Gateway
  created_at             DateTime? @db.Timestamptz(6)
}

// ===== CHECK_IN_SYNC — Lịch sử soát vé offline =====
model check_in_sync {
  id         String    @id @default(uuid()) @db.Uuid
  ticket_id  String?   @db.Uuid
  checker_id String?   @db.Uuid
  checked_at DateTime  @db.Timestamp(6)  // Thời điểm quét thực tế
  synced_at  DateTime? @default(now()) @db.Timestamp(6)
  device_id  String?   @db.VarChar(255)  // Định danh thiết bị quét
  is_synced  Boolean?  @default(true)
}

// ===== GUESTS — Khách mời VIP import từ CSV =====
model guests {
  id           String    @id @default(uuid()) @db.Uuid
  concert_id   String    @db.Uuid
  name         String    @db.VarChar(255)
  is_confirmed Boolean?  @default(false)
  created_at   DateTime? @default(now()) @db.Timestamp(6)
}
```

### 5.4. Redis Key Design

```
# Tồn kho vé realtime (Lua Script atomic DECRBY)
concert:{concertId}:ticket:{ticketTypeId}:stock          → Integer (số vé còn lại)

# Giới hạn mua theo user
user:{userId}:concert:{concertId}:ticket:{ticketTypeId}:purchased → Integer (đã mua)

# Rate Limiting — Fixed Window
ratelimit:ip:{ip}:{currentSecond}                        → Integer (đếm req trong giây)
ratelimit:user:{userId}:{currentTenSeconds}              → Integer (đếm req trong 10s)
ban:ip:{ip}                                              → "banned" (TTL: 86400s = 24h)

# Token Blacklist (khi logout)
blacklist:token:{jwt_token}                              → 1 (TTL: thời gian còn lại của token)

# Cache
concerts:detail:{concertId}                             → JSON string (TTL: tùy config)
concerts:list:*                                          → JSON string (xóa toàn bộ khi cần)
```

---

## 6. Thiết kế kiểm soát truy cập (RBAC)

### 6.1. Mô hình phân quyền

TicketBox dùng **Role-Based Access Control (RBAC)** tích hợp vào JWT. Khi đăng nhập, payload JWT chứa `{ id, email, role, fullName }`.

![Design 5](specs/image/design_5.png)

```mermaid
graph LR
    subgraph Roles
        AU["AUDIENCE"]
        AD["ADMIN"]
        CH["CHECKER"]
    end

    subgraph Quyền hạn
        AU -->|"Xem"| C1["Danh sách / Chi tiết Concert"]
        AU -->|"Tạo"| C2["Orders (có idempotencyKey)"]
        AU -->|"Xem"| C3["Orders của chính mình"]
        AU -->|"Xem"| C4["Tickets của chính mình"]

        AD -->|"CRUD"| D1["Concerts, Ticket Types"]
        AD -->|"Xem tất cả"| D2["Orders, Users, Reports"]
        AD -->|"Upload"| D3["CSV Guests, Artist PDF"]
        AD -->|"Phân công"| D4["Checker Assignments"]

        CH -->|"Xem"| E1["Tickets thuộc concert được phân công"]
        CH -->|"POST"| E2["/api/checkin/sync"]
    end
```

### 6.2. Chuỗi Middleware trên Backend

![Design 6](specs/image/design_6.png)

```mermaid
sequenceDiagram
    participant Client
    participant authenticateToken as "authenticateToken\n(auth.middleware.js)"
    participant authorize as "authorize('ADMIN')\n(auth.middleware.js)"
    participant Redis as "Redis\nToken Blacklist"
    participant Controller

    Client->>authenticateToken: Request + Bearer JWT
    authenticateToken->>Redis: EXISTS blacklist:token:{jwt}
    Redis-->>authenticateToken: 0 (không bị blacklist)
    authenticateToken->>authenticateToken: jwt.verify(token, JWT_SECRET)
    authenticateToken->>Controller: req.user = {id, email, role}

    Note over Controller: Nếu route cần role cụ thể
    Controller->>authorize: Gọi middleware tiếp theo
    authorize->>authorize: roles.includes(req.user.role)?
    alt Đủ quyền
        authorize->>Controller: next()
    else Không đủ quyền
        authorize-->>Client: 403 Forbidden
    end
```

### 6.3. Ma trận quyền truy cập API

| API Endpoint | AUDIENCE | ADMIN | CHECKER |
|---|---|---|---|
| `GET /api/concerts` | ✅ | ✅ | ✅ |
| `GET /api/concerts/:id` | ✅ | ✅ | ✅ |
| `POST /api/concerts` | ❌ | ✅ | ❌ |
| `POST /api/orders` | ✅ | ✅ | ❌ |
| `GET /api/orders` | ✅ (của mình) | ✅ (tất cả) | ❌ |
| `POST /api/orders/:id/pay` | ✅ (của mình) | ✅ | ❌ |
| `POST /api/checkin/sync` | ❌ | ✅ | ✅ |
| `GET /api/concerts/:id/tickets` | ❌ | ✅ | ✅ (concert phân công) |
| `POST /api/concerts/:id/guests` | ❌ | ✅ | ❌ |
| Admin Dashboard (port 3002) | ❌ | ✅ (localhost only) | ❌ |

---

## 7. Thiết kế các cơ chế bảo vệ hệ thống

### 7.1. Kiểm soát tải đột biến — Fixed Window Rate Limiter

**Vấn đề**: 80.000 users truy cập cùng lúc, bot spam API mua vé.

**Giải pháp**: Fixed Window bằng Redis `INCR` + `EXPIRE` nguyên tử, triển khai trong `rateLimit.middleware.js`.

![Design 7](specs/image/design_7.png)

```mermaid
flowchart TD
    R["Request đến\nPOST /api/orders"] --> BAN{"Redis:\nGET ban:ip:{ip}\n= 'banned'?"}
    BAN -->|"Có"| F403["HTTP 403\nIP bị khóa 24h"]
    BAN -->|"Không"| IP_COUNT["Redis MULTI:\nINCR ratelimit:ip:{ip}:{second}\nEXPIRE 5s"]
    IP_COUNT --> IP_CHECK{"count > 50\nreq/giây?"}
    IP_CHECK -->|"Có"| BAN_IP["SETEX ban:ip:{ip} 86400\nHTTP 403 + Khóa 24h"]
    IP_CHECK -->|"Không"| USER_CHECK{"userId\ncó trong JWT?"}
    USER_CHECK -->|"Có"| USER_COUNT["Redis MULTI:\nINCR ratelimit:user:{userId}:{tenSecond}\nEXPIRE 20s"]
    USER_COUNT --> USER_LIMIT{"count > 5\nreq/10s?"}
    USER_LIMIT -->|"Có"| F429["HTTP 429\nThao tác quá nhanh"]
    USER_LIMIT -->|"Không"| NEXT["next()\n→ Controller"]
    USER_CHECK -->|"Không"| NEXT
```

**Tại sao chọn Fixed Window thay vì Sliding Window hay Token Bucket?**

| Thuật toán | Ưu điểm | Nhược điểm | Phù hợp TicketBox? |
|---|---|---|---|
| **Fixed Window** ✅ | O(1) Redis INCR, cực nhanh, ít memory | Có thể bị spike ở boundary giây | ✅ Đủ tốt, triển khai đơn giản |
| Sliding Window | Chính xác hơn, không có spike | Tốn memory lưu timestamps | ❌ Over-engineering cho bài toán này |
| Token Bucket | Cho phép burst hợp lý | Phức tạp hơn, cần timer | ❌ Không cần thiết, ta muốn Fail-fast |
| Leaky Bucket | Smooth rate, chống spam tốt | Tăng latency do phải chờ | ❌ Tăng độ trễ — không phù hợp khi 80K user |

**Ngưỡng thực tế trong code:**
- IP Level: > 50 req/giây → Block IP **24 giờ** (file: `rateLimit.middleware.js` line 34-36).
- User Level: > 5 req/10 giây → HTTP 429 (file: `rateLimit.middleware.js` line 52-53).
- Redis lỗi → Fail-Open: `next()` vẫn được gọi, tránh làm gián đoạn toàn bộ hệ thống.

---

### 7.2. Xử lý cổng thanh toán không ổn định — Circuit Breaker

**Giải pháp**: Thư viện `opossum` bọc quanh hàm `createConfiguredGatewayLink()` trong `paymentService.js`.

![Design 8](specs/image/design_8.png)

```mermaid
stateDiagram-v2
    [*] --> Closed : Khởi động

    Closed --> Closed : Request thành công
    Closed --> Open : Tỷ lệ lỗi > 50%\nhoặc timeout > 3000ms

    Open --> HalfOpen : resetTimeout = 10s đã trôi qua
    Open --> Open : Request → Fallback ngay\n(status: UNAVAILABLE)

    HalfOpen --> Closed : Request thử nghiệm thành công
    HalfOpen --> Open : Request thử nghiệm thất bại
```

**Tham số cấu hình (từ `paymentService.js`):**

```javascript
const options = {
  timeout: 3000,               // Timeout mỗi request: 3 giây
  errorThresholdPercentage: 50, // Ngưỡng lỗi: 50%
  resetTimeout: 10000,         // Thời gian thử lại Half-Open: 10 giây
};
```

**Graceful Degradation khi Circuit OPEN:**
- Hàm `fallback()` trả về `{ status: 'UNAVAILABLE', paymentUrl: null }`.
- Frontend nhận về và hiển thị thông báo: *"Hệ thống thanh toán đang tạm gián đoạn. Đơn hàng của bạn vẫn được giữ — vui lòng thử lại sau ít phút."*
- Các API khác (xem concert, đăng nhập) **không bị ảnh hưởng** vì Circuit Breaker chỉ wrap hàm gateway.

---

### 7.3. Chống trừ tiền hai lần — Idempotency Key + Redis Lua

**Vấn đề**: Mạng lag → user click "Thanh toán" 2 lần → 2 request đến server → 2 đơn hàng → trừ tiền 2 lần.

![Design 9](specs/image/design_9.png)

```mermaid
sequenceDiagram
    actor User
    participant FE as "Web App"
    participant API as "Backend API"
    participant DB as "PostgreSQL\n(orders table)"
    participant Redis as "Redis\n(Lua Script)"

    User->>FE: Click "Mua vé"
    FE->>FE: Sinh idempotencyKey = UUID v4
    note right of FE: key = "550e8400-e29b-41d4-a716"

    FE->>API: POST /api/orders\n{items, idempotencyKey}
    API->>DB: SELECT * FROM orders\nWHERE idempotency_key = key

    alt [Lần 1] Key chưa tồn tại
        DB-->>API: null (không tìm thấy)
        API->>Redis: EVAL LUA_SCRIPT_RESERVE_TICKET\nDECRBY stock, INCRBY user_limit
        Redis-->>API: 1 (thành công)
        API->>API: Push job → order-creation-queue
        API-->>FE: 201 Created\n{orderId, status: "PENDING"}
        FE-->>User: "Đặt hàng thành công!"
    end

    User->>FE: [Mạng lag] Click lại "Mua vé"
    FE->>API: POST /api/orders\n{items, CÙNG idempotencyKey}
    API->>DB: SELECT * FROM orders\nWHERE idempotency_key = key
    DB-->>API: Order đã tồn tại
    API-->>FE: 200 OK\n{message: "Đơn hàng đã tạo trước đó (idempotent)"}
    FE-->>User: Hiển thị đơn cũ — KHÔNG tạo thêm
```

**Lớp bảo vệ thứ 2 — Unique Index SQL:**
Kể cả khi 2 request lách được qua bước SELECT (race condition cực hiếm), database PostgreSQL sẽ throw `UniqueConstraintError` khi INSERT vì `idempotency_key` có ràng buộc `@unique`. Order thứ 2 bị rollback.

---

### 7.4. Caching — Cache-aside với Redis

![Design 10](specs/image/design_10.png)

```mermaid
flowchart TD
    REQ["GET /api/concerts/:id"] --> CACHE{"Redis:\nGET concerts:detail:{id}"}
    CACHE -->|"Cache Hit"| RESP1["Trả về JSON\n(không query DB)"]
    CACHE -->|"Cache Miss"| DB["PostgreSQL:\nSELECT * FROM concerts\nJOIN ticket_types\nJOIN venues..."]
    DB --> SET["Redis:\nSET concerts:detail:{id}\n{jsonData}\nEX {TTL}"]
    SET --> RESP2["Trả về JSON\n(từ DB)"]

    subgraph "Invalidation khi có giao dịch"
        ORDER["Đơn hàng tạo thành công\n(Worker)"] --> DEL1["deleteCache\n'concerts:detail:{concertId}'"]
        CANCEL["Đơn hàng hủy / hết hạn"] --> DEL2["deleteCachePattern\n'concerts:list:*'"]
        DEL1 --> NEXT_REQ["Request kế tiếp\n→ Cache Miss → Query DB"]
        DEL2 --> NEXT_REQ
    end
```

**Chiến lược TTL theo loại dữ liệu:**

| Dữ liệu | TTL | Lý do |
|---|---|---|
| Thông tin concert (title, date, venue) | Dài (tùy config, VD: 1h) | Ít thay đổi, đọc nhiều |
| Số vé còn lại | Không cache — dùng **Redis counter trực tiếp** | Cần near-realtime (<5s sau giao dịch) |
| Danh sách concert (list) | Xóa khi có giao dịch thành công | Đảm bảo consistency |

**Invalidate thực tế (từ code `order.controller.js` và `workers/index.js`):**
```javascript
// Sau khi tạo/hủy đơn hàng thành công:
await deleteCache(`concerts:detail:${concertId}`);
await deleteCachePattern('concerts:list:*');
```

---

## 8. Các Quyết định Kỹ thuật (Architecture Decision Records)

### ADR-01: Redis Lua Script thay vì SQL Pessimistic Lock

- **Quyết định**: Dùng `EVAL LUA_SCRIPT_RESERVE_TICKET` trên Redis để trừ tồn kho vé.
- **Lý do**: Lua Script trên Redis thực thi **nguyên tử (atomic)** mà không cần network round-trip; throughput đạt ~100.000 ops/giây. SQL `SELECT FOR UPDATE` (Pessimistic Lock) cần giữ DB connection trong suốt transaction, dễ gây **connection pool exhaustion** khi 500 requests đến đồng thời.
- **Đánh đổi**: Redis phải bật AOF (`--appendonly yes` trong docker-compose) để bền bỉ. Nếu Redis mất điện và không có AOF, stock counter có thể bị reset.

### ADR-02: BullMQ (Redis) thay vì RabbitMQ/Kafka

- **Quyết định**: Dùng BullMQ với Redis làm Message Queue.
- **Lý do**: Redis đã có sẵn trong stack (Rate Limit, Cache, Lua Script) → không cần thêm infrastructure. BullMQ hỗ trợ: delayed jobs (auto expire order sau 15 phút), repeatable jobs (daily email reminder), job retry khi fail.
- **Đánh đổi**: Kafka phù hợp hơn cho event sourcing ở scale lớn (> 1M msg/s), nhưng over-engineering cho đồ án này.

### ADR-03: JWT stateless + Redis Blacklist thay vì Session

- **Quyết định**: Dùng JWT với Redis blacklist khi logout.
- **Lý do**: JWT stateless giúp scale horizontal dễ hơn (không cần sticky session). Redis blacklist xử lý trường hợp cần revoke token ngay lập tức (logout, đổi mật khẩu).
- **Đánh đổi**: Mỗi request phải `EXISTS blacklist:token:{jwt}` trên Redis — thêm 1 round-trip, nhưng Redis in-memory nên < 1ms.

### ADR-04: Prisma + Sequelize song song

- **Quan sát từ code**: Hệ thống đang dùng **cả 2 ORM** — Sequelize cho các model cũ (Order, Ticket, Concert trong `models/index.js`) và Prisma cho các query phức tạp trong controllers mới (listOrders, v.v.).
- **Rủi ro**: Hai ORM quản lý cùng database có thể gây inconsistency về naming convention, migration conflict.
- **Đề xuất**: Migration plan dần dần sang Prisma hoàn toàn, giữ Sequelize cho các module chưa cần refactor.
