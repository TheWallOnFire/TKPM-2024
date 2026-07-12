# TicketBox — Tech Stack Analysis & Comparison

> **Mục tiêu tài liệu**: Giải thích rõ **lý do lựa chọn** từng công nghệ trong dự án, dựa trên các yêu cầu đặc thù: high concurrency (80K users/5 phút), offline check-in, payment reliability, và ràng buộc đồ án (chạy local, Docker Compose).

---

## Tổng quan Stack đã triển khai

![Tổng quan Stack](specs/image/tech_stack_1.png)

```mermaid
graph TB
    subgraph " Client Layer"
        FE["React 18 + Vite\nFrontend Web\n:3000"]
        ADM["React 18 + Vite\nAdmin Portal\n127.0.0.1:3002"]
        PWA["React PWA\n+ IndexedDB\n+ Service Worker\n:3001"]
    end

    subgraph " Backend Layer"
        API["Node.js 18 + Express 4\nREST API + Socket.IO\n:5000\n─────────────\njwt, bcryptjs\nopossum (Circuit Breaker)\nioredis, sequelize, prisma\nmulter, swagger-jsdoc"]
        WRK["BullMQ Workers\nNode.js 18\n─────────────\nnodemailer (Email)\n@google/generative-ai (Gemini)\ncsv-parser\npdf-parse"]
    end

    subgraph " Data Layer"
        PG["PostgreSQL 16\n:5432\nACID Transactions\nRow-level Locking\nJSONB"]
        REDIS["Redis 7\n:6379\nLua Script (Atomic)\nBullMQ Queue\nRate Limit\nToken Blacklist\nCache"]
    end

    subgraph " External / Mock"
        MOCK["Mock Payment Gateway\nNode.js Express\n:4000"]
        GEMINI["Google Gemini API\ngemini-2.5-flash\n(Multimodal PDF)"]
        SMTP["SMTP Gmail\nNodemailer\n(Email E-Ticket)"]
    end

    FE & ADM & PWA -->|"REST JSON"| API
    API <-->|"Lua + INCR + Queue"| REDIS
    API <-->|"Sequelize + Prisma"| PG
    API -->|"add job"| REDIS
    WRK -->|"pull job"| REDIS
    WRK -->|"INSERT/UPDATE"| PG
    WRK --> GEMINI & SMTP
    API -->|"Circuit Breaker"| MOCK
```

---

## 1. Frontend — Web App (Audience + Admin)

### So sánh lựa chọn

| Tiêu chí | **React 18 + Vite** [x] | Next.js 14 | Vue 3 + Vite | Angular 17 |
|:---|:---|:---|:---|:---|
| Rendering | CSR (SPA) | SSR/SSG/CSR hybrid | CSR (SPA) | CSR (SPA) |
| HMR Dev Speed | ***** Cực nhanh (Vite) | **** | ***** | *** |
| SVG Sơ đồ ghế | [x] Xuất sắc | [x] Tốt | [x] Tốt | [!] Phức tạp hơn |
| Socket.IO React | [x] socket.io-client | [x] | [x] | [x] |
| Ecosystem | ***** Lớn nhất | ***** | **** | **** |
| Learning curve | **** | *** (cần hiểu SSR) | ***** | ** (DI, modules) |

**Lý do chọn React + Vite:**
- SEO không quan trọng (trang mua vé, không phải blog) → SSR của Next.js là overhead.
- Cùng stack với PWA checker → **tái sử dụng components, hooks, API client**.
- Vite HMR tốc độ cực nhanh cho DX trong đồ án.
- Ecosystem khổng lồ — mọi thư viện UI cần đều có (Recharts, react-qr-code, etc.).

---

## 2. Frontend — Check-in PWA (Soát vé Offline)

### So sánh lựa chọn

| Tiêu chí | **React PWA** [x] | Flutter Web | Ionic + Capacitor |
|:---|:---|:---|:---|
| Offline storage | IndexedDB + Service Worker | Hive/SharedPrefs (web yếu) | IndexedDB + SW |
| Camera/QR | html5-qrcode / jsQR | mobile_scanner (native) | Capacitor plugin |
| Offline-first | **** Workbox + custom sync | ** Web offline kém | *** |
| Bundle size | ***** Nhẹ | ** WASM nặng | *** |
| Share codebase | [x] Cùng React stack | [ ] Dart | [!] Khác stack |

**Lý do chọn React PWA:**
- **Code reuse**: Cùng React + hooks với web app chính. Không cần học thêm ngôn ngữ.
- **IndexedDB**: Lưu trữ 1.250+ mã vé local để quét offline < 100ms.
- **Service Worker**: Cache App Shell, intercept fetch, trigger background sync khi có mạng.
- Flutter Web: offline storage trên web vẫn yếu, WASM bundle lớn.

---

## 3. Backend API

### So sánh lựa chọn

| Tiêu chí | **Node.js + Express** [x] | NestJS | Go + Gin | Python + FastAPI |
|:---|:---|:---|:---|:---|
| Performance | ~15K req/s | ~12K req/s | ~50K+ req/s | ~20K req/s |
| Concurrency | Event Loop (I/O non-blocking) | Event Loop + DI | Goroutines (multi-core) | AsyncIO |
| Socket.IO | [x] First-class | [x] Built-in gateway | [!] Gorilla WS | [!] Cần lib riêng |
| BullMQ (Redis Queue) | [x] First-class Node | [x] @nestjs/bullmq | [ ] Khác ecosystem | [ ] Celery (khác) |
| Prisma/Sequelize ORM | [x] | [x] TypeORM/Prisma | GORM | SQLAlchemy |
| Learning curve | ***** | *** (DI, decorators) | *** (Go syntax) | **** |

**Lý do chọn Node.js + Express:**
- **Full-stack JavaScript**: Cùng ngôn ngữ với Frontend → không cần context switch.
- **Socket.IO**: Real-time ticket count update — tích hợp native, không cần adapter thêm.
- **BullMQ**: Chạy trực tiếp trên Redis đã có trong stack.
- **Circuit Breaker (opossum)**: Thư viện trưởng thành, well-tested trong Node.js ecosystem.
- Go nhanh hơn nhưng ecosystem cho Socket.IO + BullMQ không trưởng thành bằng Node.

---

## 4. Database — PostgreSQL 16

### So sánh lựa chọn

| Tiêu chí | **PostgreSQL 16** [x] | MySQL 8 | MongoDB 7 |
|:---|:---|:---|:---|
| ACID Transactions | [x] Full MVCC | [x] InnoDB | [!] Multi-doc (chậm hơn) |
| Row-level Locking | [x] `SELECT FOR UPDATE` | [x] | [ ] Document-level |
| Unique Constraints | [x] Idempotency Key | [x] | [ ] Không có FK |
| JSONB (metadata) | [x] Indexed | [!] Không index JSON | [x] Native |
| Concurrent writes | ***** MVCC xuất sắc | **** | *** WiredTiger |
| Prisma support | [x] | [x] | [x] (nhưng document model) |

**Lý do chọn PostgreSQL:**
- **Idempotency Key**: Cần `UNIQUE INDEX` trên `orders.idempotency_key` để đảm bảo chống trùng đơn ở tầng DB (lớp bảo vệ thứ 2 sau application).
- **ACID**: Giao dịch tài chính (mua vé = trừ tiền) tuyệt đối không chấp nhận partial write.
- **`SELECT FOR UPDATE`**: Dự phòng cho trường hợp Redis không khả dụng.
- MongoDB: **Không phù hợp** — data quan hệ rõ ràng (User → Order → Ticket → Concert), thiếu FK constraint = risk data integrity.

---

## 5. Cache & In-memory Store — Redis 7

### So sánh lựa chọn

| Tiêu chí | **Redis 7** [x] | Memcached | KeyDB |
|:---|:---|:---|:---|
| Lua Scripting (Atomic) | [x] Bắt buộc cho stock lock | [ ] | [x] |
| BullMQ Queue backend | [x] | [ ] | [x] Compatible |
| Token Blacklist | [x] SETEX | [ ] | [x] |
| Rate Limit counters | [x] INCR + EXPIRE | [ ] Cần code riêng | [x] |
| Pub/Sub | [x] | [ ] | [x] |
| Persistence (AOF) | [x] | [ ] Memory only | [x] |
| Multi-threading | [!] Single-thread I/O | [x] | [x] |

**Lý do chọn Redis:**

Redis đóng **4 vai trò** trong TicketBox — không cần thêm bất kỳ infrastructure nào:

```
Redis 7
  ├── Stock Counter     → Lua Script DECRBY (Atomic, chống over-selling)
  ├── Rate Limiter      → INCR + EXPIRE (Fixed Window)
  ├── BullMQ Queue      → order-creation, email, ai-bio, order-expiry
  ├── Token Blacklist   → SETEX key TTL (khi logout)
  └── Application Cache → GET/SET + EXPIRE (concert details, lists)
```

---

## 6. Message Queue — BullMQ (trên Redis)

### So sánh lựa chọn

| Tiêu chí | **BullMQ** [x] | RabbitMQ | Apache Kafka | Agenda |
|:---|:---|:---|:---|:---|
| Infrastructure | Dùng Redis đã có | Server riêng | Cluster + ZooKeeper | MongoDB |
| Setup | ***** `npm install` | *** Docker riêng | ** Complex | **** |
| Delayed Jobs | [x] Native | [!] Plugin | [ ] | [x] |
| Cron/Repeatable | [x] Native | [!] Plugin | [ ] | [x] |
| Retry / DLQ | [x] Built-in | [x] | [!] Manual | [!] Basic |
| Job Dashboard | [x] Bull Board UI | [x] Management UI | [!] Kafka UI riêng | [ ] |
| Throughput | *** Đủ cho đồ án | **** | ***** Extreme | ** |

**Lý do chọn BullMQ:**

BullMQ xử lý tất cả 4 loại Background Job mà không cần thêm bất kỳ server nào:

| Queue | Job | Trigger |
|---|---|---|
| `order-creation-queue` | INSERT orders vào DB (async) | Khi `POST /api/orders` thành công |
| `order-expiry-queue` | Tự hủy đơn hàng sau 15 phút | Scheduled delay job |
| `email-queue` | Gửi E-Ticket, nhắc nhở sự kiện 24h | Sau payment success hoặc cron 0h hàng ngày |
| `ai-bio-queue` | Gemini AI generate Artist Bio từ PDF | Khi Admin upload PDF |

---

## 7. ORM / Database Client

### Tình trạng hiện tại: Sử dụng song song 2 ORM

> [!] **Thực trạng code**: Dự án đang dùng cả **Sequelize** (model cũ) lẫn **Prisma** (cho các query mới). Đây là kết quả của quá trình migration dần dần.

| Tiêu chí | **Sequelize** | **Prisma** |
|:---|:---|:---|
| Type safety | [!] Runtime only | [x] Generated TypeScript types |
| Transaction API | [x] `sequelize.transaction()` | [x] `$transaction()` |
| Row Locking | [x] `lock: 'UPDATE'` | [!] Raw query cần thiết |
| Raw SQL | [x] `sequelize.query()` | [x] `$queryRaw` |
| Migration | [x] Built-in `db:migrate` | [x] `prisma migrate` |
| Schema split | [!] Model files JS | [x] Multiple `.prisma` files |
| Learning curve | **** | **** |

**Đang dùng ở đâu:**
- **Sequelize**: `Order`, `OrderItem`, `Ticket`, `Concert`, `User`, `UserProfile` (module cũ, Workers).
- **Prisma**: `listOrders`, các query phức tạp trong Admin module, Schema definition files `*.prisma`.

**Migration plan**: Dần chuyển hoàn toàn sang Prisma để thống nhất type safety và code generator.

---

## 8. Real-time — Socket.IO

### So sánh lựa chọn

| Tiêu chí | **Socket.IO** [x] | Server-Sent Events (SSE) | Raw WebSocket |
|:---|:---|:---|:---|
| Bidirectional | [x] Full duplex | [ ] Server → Client only | [x] |
| Auto reconnect | [x] Built-in | [x] Browser built-in | [ ] Manual |
| Rooms/Namespaces | [x] Built-in | [ ] Manual | [ ] Manual |
| Redis Adapter | [x] @socket.io/redis-adapter | N/A | [ ] |
| Fallback (long polling) | [x] | N/A | [ ] |

**Lý do chọn Socket.IO:**
- **Rooms**: `concert:{concertId}` room cho phép broadcast ticket count update chỉ đến users đang xem concert đó — không spam tất cả clients.
- **Redis Adapter**: Sẵn sàng scale horizontal (nếu cần thêm backend nodes) mà không cần refactor.

**Các events thực tế trong code:**

```javascript
// Server (app.js)
socket.on('subscribeConcert', (concertId) => {
  socket.join(`concert:${concertId}`);
});
socket.on('join_ticket_room', ({ ticketId }) => {
  socket.join(`ticket_room_${ticketId}`);
});

// Khi có order mới → broadcast
io.to(`concert:${concertId}`).emit('ticketUpdate', { remaining });
```

---

## 9. Authentication — JWT + Redis Blacklist

### So sánh lựa chọn

| Tiêu chí | **JWT + Redis Blacklist** [x] | Session + Redis | Firebase Auth |
|:---|:---|:---|:---|
| Stateless | [x] | [ ] | [x] |
| PWA offline auth | [x] Token stored locally | [ ] Cần server check | [!] SDK phức tạp |
| Token revocation | [x] Redis blacklist | [x] Delete session | [x] |
| Scalability | ***** No shared state | *** Redis store | ***** |
| Complexity | ***** Đơn giản | **** | *** (vendor lock) |

**Cách hoạt động trong TicketBox:**

```
Login → jwt.sign({id, email, role}, JWT_SECRET, {expiresIn: '24h'}) → Token
Request → Bearer <token> → authenticateToken middleware → redis.exists(blacklist:token:{jwt}) → jwt.verify()
Logout → redis.setex(blacklist:token:{jwt}, ttl_remaining, 1)
```

**3 endpoint login riêng biệt:**
- `POST /api/auth/login` → AUDIENCE (port 3000)
- `POST /api/auth/login/admin` → ADMIN/ORGANIZER (port 3002)
- `POST /api/auth/login/checker` → CHECKER (port 3001)

---

## 10. AI — Google Gemini API

### So sánh lựa chọn

| Tiêu chí | **Gemini 2.5 Flash** [x] | OpenAI GPT-4o | Ollama (Local) | Claude Sonnet |
|:---|:---|:---|:---|:---|
| Chi phí | Free tier đủ cho đồ án | Paid (tốn) | Free (cần GPU) | Paid |
| PDF Multimodal | [x] Native — gửi trực tiếp | [!] Cần pdf-parse trước | [!] Tùy model | [!] Cần preprocess |
| Tiếng Việt | **** Tốt | ***** | *** Tùy model | ***** |
| Latency | ~2-5s | ~3-8s | ~10-30s (CPU) | ~3-8s |
| Rate limit (free) | 15 RPM | Trả tiền mới nhiều | Unlimited local | Trả tiền |

**Lý do chọn Gemini:**
- **Multimodal PDF**: Gửi file PDF trực tiếp, không cần `pdf-parse` trước → giảm pipeline.
- **Free tier**: 15 RPM đủ dùng cho đồ án (Admin hiếm khi upload PDF liên tục).
- **`@google/generative-ai`**: SDK chính thức cho Node.js, maintained tốt.

**Luồng xử lý thực tế (trong `aiBio.service.js`):**
1. Worker nhận job `{filePath, artistId}` từ `ai-bio-queue`.
2. Check file tồn tại → đọc file binary.
3. Gọi Gemini API model `gemini-2.5-flash` với prompt + file PDF.
4. Nhận response text → `UPDATE artists.bio`.
5. `fs.unlinkSync(filePath)` — xóa file tạm.

---

## 11. DevOps — Docker Compose

### So sánh lựa chọn

| Tiêu chí | **Docker Compose** [x] | Kubernetes | Manual Setup |
|:---|:---|:---|:---|
| Setup complexity | **** 1 file YAML | * Rất phức tạp | *** |
| Reproducibility | [x] `docker-compose up` | [x] | [ ] "Works on my machine" |
| Multi-service | [x] API + DB + Redis + Worker | [x] | [!] Manual start |
| Phù hợp đồ án | [x] | [ ] Overkill | [!] Khó cho người chấm |

**Services trong Docker Compose:**

```yaml
services:
  backend-api:    # Node.js Express :5000
  worker:         # BullMQ Worker (tiến trình riêng)
  postgres:       # PostgreSQL 16 :5432
  redis:          # Redis 7 :6379 (AOF enabled)
  frontend:       # React Vite :3000
  admin:          # React Admin :3002 (127.0.0.1 only)
  pwa:            # React PWA :3001
  mock-gateway:   # Mock Payment Gateway :4000
```

**Lệnh chạy toàn bộ hệ thống:**
```bash
docker-compose up --build
```

---

## 12. Tổng hợp quyết định kỹ thuật

| Thành phần | Công nghệ đã triển khai | Lý do cốt lõi |
|:---|:---|:---|
| Frontend Web | React 18 + Vite | Ecosystem, reuse code với PWA, SVG seat map |
| Admin Portal | React 18 + Vite (port 3002) | Cùng stack, cô lập quyền truy cập localhost only |
| Checker PWA | React + IndexedDB + Service Worker | Offline-first, quét QR < 100ms khi mất mạng |
| Backend API | Node.js 18 + Express 4 | Full-stack JS, Socket.IO + BullMQ native |
| Database | PostgreSQL 16 | ACID + Unique Index (Idempotency) + JSONB |
| Cache/Queue/Lock | Redis 7 | All-in-one: Lua Lock + BullMQ + Rate Limit + Cache |
| Background Jobs | BullMQ | Zero infra thêm, delay/cron/retry built-in |
| Real-time | Socket.IO | Rooms + reconnect + Redis adapter ready |
| Auth | JWT + Redis Blacklist | Stateless + revocable ngay khi logout |
| AI | Google Gemini 2.5 Flash | Free tier, multimodal PDF native |
| ORM | Sequelize (cũ) + Prisma (mới) | Migration dần → Prisma hoàn toàn |
| Circuit Breaker | Opossum | Payment Gateway fault tolerance |
| Rate Limiter | Fixed Window Redis INCR | High-throughput, O(1), chặn bot tức thì |
| Mock Gateway | Node.js Express (:4000) | Test timeout/webhook mà không phụ thuộc Internet |
| DevOps | Docker Compose | 1 lệnh chạy 8 services, reproducible |
