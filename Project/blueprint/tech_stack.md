# TicketBox — Tech Stack Analysis & Comparison

## Tổng quan

Phân tích chi tiết các lựa chọn tech stack cho từng thành phần của hệ thống TicketBox, dựa trên các yêu cầu đặc thù: **high concurrency (80K users/5min)**, **offline check-in**, **payment reliability**, và **ràng buộc đồ án** (chạy local, Docker).

---

## 1. Frontend — Web App (Khán giả + Admin)

### Ứng viên

| Tiêu chí | React 18 + Vite | Next.js 14 | Vue 3 + Vite | Angular 17 |
|:--|:--|:--|:--|:--|
| **Rendering** | CSR (SPA) | SSR/SSG/CSR hybrid | CSR (SPA) | CSR (SPA) |
| **Performance** | ⭐⭐⭐⭐ HMR cực nhanh | ⭐⭐⭐⭐ SSR tốt cho SEO | ⭐⭐⭐⭐ Tương đương React | ⭐⭐⭐ Build chậm hơn |
| **Learning curve** | ⭐⭐⭐⭐ Phổ biến nhất | ⭐⭐⭐ Cần hiểu SSR concepts | ⭐⭐⭐⭐⭐ Dễ học nhất | ⭐⭐ Steep learning curve |
| **Ecosystem** | ⭐⭐⭐⭐⭐ Lớn nhất | ⭐⭐⭐⭐⭐ Full-stack | ⭐⭐⭐⭐ Tốt | ⭐⭐⭐⭐ Enterprise |
| **Real-time (Socket.IO)** | ✅ Dễ tích hợp | ✅ Hỗ trợ tốt | ✅ Dễ tích hợp | ✅ Dùng được |
| **SVG Interactive** | ✅ Xuất sắc | ✅ Tốt | ✅ Tốt | ⚠️ Phức tạp hơn |
| **PWA Support** | ⚠️ Cần cấu hình thêm | ✅ next-pwa plugin | ⚠️ Cần plugin | ✅ Built-in |

### Phân tích

- **React + Vite**: Lựa chọn an toàn nhất. Ecosystem khổng lồ, tài liệu nhiều, dễ tuyển thêm người. Vite cho DX tuyệt vời. Phù hợp SPA vì TicketBox không cần SEO mạnh (trang mua vé, không phải blog).
- **Next.js**: Overkill cho đồ án. SSR/SSG hữu ích cho SEO nhưng TicketBox là app nội bộ + mua vé, không cần Google index. Thêm complexity (server component, routing conventions) không cần thiết.
- **Vue 3**: Template dễ đọc hơn JSX, learning curve thấp nhất. Nhưng ecosystem nhỏ hơn React, ít thư viện UI chuyên biệt.
- **Angular**: Quá nặng cho đồ án. TypeScript bắt buộc, dependency injection, module system — thêm nhiều boilerplate.

> **Khuyến nghị: React 18 + Vite** — Cân bằng tốt giữa DX, ecosystem, và độ phức tạp. Phù hợp nhất cho team đã quen JavaScript/React.

---

## 2. Frontend — Check-in PWA (Soát vé offline)

### Ứng viên

| Tiêu chí | React PWA | Flutter Web | Ionic + Capacitor |
|:--|:--|:--|:--|
| **Offline storage** | IndexedDB + Service Worker | Hive/SharedPrefs (limited web) | IndexedDB + SW |
| **Camera/QR** | html5-qrcode / jsQR | mobile_scanner (native) | Barcode Scanner plugin |
| **Offline-first** | ⭐⭐⭐⭐ Workbox + custom sync | ⭐⭐ Web support yếu offline | ⭐⭐⭐ Capacitor plugins |
| **Cross-platform** | Web only (cần browser) | Web + iOS + Android | Web + iOS + Android |
| **Bundle size** | ⭐⭐⭐⭐⭐ Nhẹ | ⭐⭐ Nặng (engine WASM) | ⭐⭐⭐ Trung bình |
| **Share codebase với main app** | ✅ Cùng React | ❌ Dart khác stack | ⚠️ Angular/React/Vue |

### Phân tích

- **React PWA**: Cùng stack với main app → share components, hooks, API client. IndexedDB + Service Worker đủ mạnh cho offline. Camera API hoạt động tốt trên mobile browsers hiện đại.
- **Flutter Web**: Lợi thế native app nhưng web support cho offline storage còn yếu. Thêm Dart vào stack = thêm learning curve.
- **Ionic**: Tốt cho hybrid app nhưng thêm abstraction layer không cần thiết khi PWA đã đủ.

> **Khuyến nghị: React PWA (cùng stack)** — Tối ưu code reuse, IndexedDB + Service Worker đủ cho offline check-in.

---

## 3. Backend API

### Ứng viên

| Tiêu chí | Node.js + Express | Node.js + NestJS | Go + Gin | Python + FastAPI |
|:--|:--|:--|:--|:--|
| **Performance (req/s)** | ⭐⭐⭐ ~15K rps | ⭐⭐⭐ ~12K rps (overhead) | ⭐⭐⭐⭐⭐ ~50K+ rps | ⭐⭐⭐⭐ ~20K rps (async) |
| **Concurrency model** | Event loop (single thread) | Event loop + DI | Goroutines (multi-core) | AsyncIO (single thread) |
| **Learning curve** | ⭐⭐⭐⭐⭐ Rất dễ | ⭐⭐⭐ Angular-like DI | ⭐⭐⭐ Cần học Go | ⭐⭐⭐⭐ Dễ với Python |
| **WebSocket/Socket.IO** | ✅ Native support | ✅ Built-in gateway | ⚠️ Gorilla (khác lib) | ⚠️ Cần lib riêng |
| **Redis/BullMQ** | ✅ First-class | ✅ @nestjs/bullmq | ⚠️ Khác ecosystem | ⚠️ Celery (khác stack) |
| **PostgreSQL ORM** | Sequelize / Prisma | TypeORM / Prisma | GORM | SQLAlchemy |
| **Ecosystem cho project** | ⭐⭐⭐⭐⭐ | ⭐⭐⭐⭐ | ⭐⭐⭐ | ⭐⭐⭐⭐ |

### Phân tích

- **Express**: Minimal, linh hoạt, middleware ecosystem khổng lồ. Không có structure bắt buộc → team tự organize (Modular Monolith). Phù hợp đồ án vì đơn giản, nhanh prototype.
- **NestJS**: Enterprise-grade, TypeScript-first, built-in modules cho WebSocket/Queue/Auth. Nhưng learning curve cao (decorators, DI, modules) và boilerplate nhiều.
- **Go + Gin**: Performance vượt trội nhưng ecosystem cho real-time (Socket.IO), job queue không mạnh bằng Node.js. Khác language = thêm risk cho đồ án.
- **FastAPI**: Async tốt, type hints, auto docs. Nhưng ecosystem cho BullMQ không có (phải dùng Celery + Redis riêng), Socket.IO support yếu hơn.

> **Khuyến nghị: Node.js + Express** — Full-stack JavaScript, ecosystem tốt nhất cho Socket.IO + BullMQ + Redis. NestJS là upgrade path nếu cần structure chặt hơn.

---

## 4. Database

### Ứng viên

| Tiêu chí | PostgreSQL 16 | MySQL 8 | MongoDB 7 |
|:--|:--|:--|:--|
| **ACID Transactions** | ✅ Full support | ✅ Full (InnoDB) | ⚠️ Multi-doc transactions (slower) |
| **Row-level Locking** | ✅ `SELECT FOR UPDATE` | ✅ `SELECT FOR UPDATE` | ❌ Document-level lock |
| **JSON support** | ✅ JSONB (indexed) | ⚠️ JSON (limited indexing) | ✅ Native |
| **Constraints** | ✅ CHECK, UNIQUE, FK | ✅ Tương tự | ❌ Không có FK constraints |
| **Performance (writes)** | ⭐⭐⭐⭐ MVCC | ⭐⭐⭐⭐ Tương đương | ⭐⭐⭐⭐⭐ Write-heavy tốt |
| **Concurrency handling** | ⭐⭐⭐⭐⭐ MVCC xuất sắc | ⭐⭐⭐⭐ Tốt | ⭐⭐⭐ WiredTiger |
| **Scaling** | Vertical + read replicas | Vertical + replication | ⭐⭐⭐⭐⭐ Horizontal sharding |

### Phân tích

- **PostgreSQL**: Lựa chọn tốt nhất cho TicketBox. ACID bắt buộc cho giao dịch tài chính (mua vé = trừ tiền + giảm inventory). `SELECT FOR UPDATE` giải quyết ticket contention. JSONB cho metadata linh hoạt. MVCC xử lý concurrent reads/writes tốt.
- **MySQL**: Tương đương PostgreSQL cho use case này, nhưng JSONB support yếu hơn, và community đang shift sang PostgreSQL.
- **MongoDB**: **Không phù hợp**. Data có quan hệ rõ ràng (User → Order → Ticket → Concert). Thiếu FK constraints = risk data integrity. Multi-document transactions chậm hơn SQL.

> **Khuyến nghị: PostgreSQL 16** — ACID + Row Locking + JSONB. Lựa chọn duy nhất hợp lý cho bài toán ticketing có tranh chấp tài nguyên.

---

## 5. Cache & Rate Limiting

### Ứng viên

| Tiêu chí | Redis 7 | Memcached | KeyDB |
|:--|:--|:--|:--|
| **Data structures** | ⭐⭐⭐⭐⭐ Hash, Set, List, Sorted Set, Stream | ⭐⭐ Key-Value only | ⭐⭐⭐⭐⭐ Redis-compatible |
| **Lua scripting** | ✅ Atomic operations | ❌ | ✅ |
| **Pub/Sub** | ✅ | ❌ | ✅ |
| **Persistence** | ✅ AOF + RDB | ❌ Memory only | ✅ |
| **Rate limiting** | ✅ Native (Lua + atomic) | ❌ Cần code riêng | ✅ |
| **Job Queue (BullMQ)** | ✅ BullMQ built on Redis | ❌ | ✅ Compatible |
| **Multi-threading** | ⚠️ Single-threaded (I/O threads in 7) | ✅ Multi-threaded | ✅ Multi-threaded |

### Phân tích

- **Redis**: Standard choice. Lua scripting cho atomic rate limiting (Token Bucket). BullMQ chạy trực tiếp trên Redis = không cần thêm infrastructure. Pub/Sub cho real-time ticket count broadcast.
- **Memcached**: Chỉ là cache đơn thuần. Không có data structures cho rate limiting, không support job queue.
- **KeyDB**: Redis-compatible + multi-threaded, nhưng community nhỏ hơn nhiều, ít tài liệu.

> **Khuyến nghị: Redis 7** — All-in-one: cache + rate limiter + job queue backend + pub/sub. Giảm infrastructure complexity.

---

## 6. Message Queue / Background Jobs

### Ứng viên

| Tiêu chí | BullMQ (Redis) | RabbitMQ | Apache Kafka | Agenda (MongoDB) |
|:--|:--|:--|:--|:--|
| **Infrastructure** | Dùng chung Redis | Cần server riêng | Cần cluster (ZooKeeper) | Dùng chung MongoDB |
| **Setup complexity** | ⭐⭐⭐⭐⭐ npm install | ⭐⭐⭐ Docker image riêng | ⭐⭐ Complex cluster | ⭐⭐⭐⭐ npm install |
| **Retry/DLQ** | ✅ Built-in | ✅ Built-in | ⚠️ Manual | ⚠️ Basic |
| **Dashboard** | ✅ Bull Board | ✅ Management UI | ⚠️ Kafka UI riêng | ❌ |
| **Throughput** | ⭐⭐⭐ Đủ cho đồ án | ⭐⭐⭐⭐ Cao | ⭐⭐⭐⭐⭐ Extreme | ⭐⭐ Thấp |
| **Use cases** | Job queue, delayed jobs | Message routing, pub/sub | Event streaming, log | Scheduled jobs |
| **Node.js support** | ⭐⭐⭐⭐⭐ First-class | ⭐⭐⭐⭐ amqplib | ⭐⭐⭐ kafkajs | ⭐⭐⭐⭐ Native |

### Phân tích

- **BullMQ**: Dùng Redis đã có → zero thêm infrastructure. API đơn giản, retry/delay/cron built-in. Đủ cho email, AI bio, CSV import, reminder jobs.
- **RabbitMQ**: Mạnh hơn cho message routing phức tạp, nhưng cần server riêng = thêm Docker container + config.
- **Kafka**: Overkill. Thiết kế cho event streaming hàng triệu msg/s. Setup phức tạp (ZooKeeper/KRaft). Không cần cho đồ án.
- **Agenda**: Chỉ phù hợp nếu dùng MongoDB. Tính năng hạn chế.

> **Khuyến nghị: BullMQ** — Zero thêm infra (dùng chung Redis), API tuyệt vời cho Node.js, đủ mạnh cho mọi background job của TicketBox.

---

## 7. Real-time Communication

### Ứng viên

| Tiêu chí | Socket.IO | Server-Sent Events (SSE) | WebSocket (raw ws) |
|:--|:--|:--|:--|
| **Bidirectional** | ✅ Full duplex | ❌ Server → Client only | ✅ Full duplex |
| **Auto reconnect** | ✅ Built-in | ✅ Browser built-in | ❌ Manual |
| **Fallback** | ✅ Long polling fallback | N/A | ❌ |
| **Rooms/namespaces** | ✅ Built-in | ❌ Manual | ❌ Manual |
| **Redis adapter** | ✅ @socket.io/redis-adapter | N/A | ❌ Manual |
| **React integration** | ⭐⭐⭐⭐⭐ socket.io-client | ⭐⭐⭐⭐ EventSource API | ⭐⭐⭐ Manual |

### Phân tích

- **Socket.IO**: Rooms cho phép broadcast ticket updates chỉ đến users đang xem concert cụ thể. Auto reconnect + fallback = reliable. Redis adapter sẵn sàng cho horizontal scaling.
- **SSE**: Đủ cho use case "push ticket count" (one-way). Đơn giản hơn Socket.IO. Nhưng không có rooms, không bidirectional nếu cần thêm features sau.
- **Raw WebSocket**: Phải tự implement reconnect, heartbeat, rooms. Không có lý do khi Socket.IO wrap sẵn.

> **Khuyến nghị: Socket.IO** — Rooms + auto reconnect + Redis adapter. Phù hợp nhất cho broadcast ticket count theo concert.

---

## 8. AI Service (Artist Bio Generation)

### Ứng viên

| Tiêu chí | Google Gemini API | OpenAI GPT-4 | Local Ollama | Anthropic Claude |
|:--|:--|:--|:--|:--|
| **Cost** | Free tier generous | Paid (expensive) | Free (local GPU) | Paid |
| **PDF parsing** | ✅ Multimodal (native) | ⚠️ Cần pdf-parse trước | ⚠️ Cần pdf-parse | ⚠️ Cần pdf-parse |
| **Vietnamese** | ⭐⭐⭐⭐ Tốt | ⭐⭐⭐⭐⭐ Tốt nhất | ⭐⭐⭐ Tùy model | ⭐⭐⭐⭐⭐ Tốt |
| **Latency** | ⭐⭐⭐⭐ ~2-5s | ⭐⭐⭐ ~3-8s | ⭐⭐ ~10-30s (tùy GPU) | ⭐⭐⭐ ~3-8s |
| **Rate limit** | 15 RPM (free) | Pay per token | Unlimited (local) | Pay per token |
| **Setup** | ⭐⭐⭐⭐⭐ API key only | ⭐⭐⭐⭐⭐ API key | ⭐⭐ Docker + model download | ⭐⭐⭐⭐⭐ API key |

### Phân tích

- **Gemini**: Free tier đủ cho đồ án. Multimodal = có thể gửi PDF trực tiếp. Vietnamese support tốt.
- **OpenAI**: Chất lượng output tốt nhất nhưng tốn tiền. Cần pdf-parse lib để extract text trước.
- **Ollama**: Chạy local = no cost, no rate limit. Nhưng cần GPU mạnh, download model lớn, latency cao.
- **Claude**: Output chất lượng cao nhưng tốn tiền, không có free tier đủ dùng.

> **Khuyến nghị: Google Gemini API** (primary) + **Mock fallback** khi không có API key. Free tier phù hợp đồ án, multimodal native.

---

## 9. Authentication

### Ứng viên

| Tiêu chí | JWT (jsonwebtoken) | Express Session + Redis | Passport.js | Firebase Auth |
|:--|:--|:--|:--|:--|
| **Stateless** | ✅ | ❌ Server-side session | Tùy strategy | ✅ |
| **Offline support (PWA)** | ✅ Token stored locally | ❌ Cần server | Tùy strategy | ⚠️ Cần Firebase SDK |
| **Scalability** | ⭐⭐⭐⭐⭐ No shared state | ⭐⭐⭐ Redis session store | Tùy backend | ⭐⭐⭐⭐⭐ |
| **Revocation** | ❌ Phải chờ expire | ✅ Delete session | Tùy strategy | ✅ |
| **Complexity** | ⭐⭐⭐⭐⭐ Đơn giản | ⭐⭐⭐⭐ Cần Redis | ⭐⭐⭐ Middleware nhiều | ⭐⭐⭐ External dependency |

### Phân tích

- **JWT**: Stateless = PWA offline vẫn có auth info. Đơn giản implement. Nhược điểm: không revoke được (mitigation: short TTL 24h + refresh).
- **Session**: Revocable nhưng stateful → PWA offline không xác thực được. Cần Redis store = thêm dependency.
- **Firebase Auth**: Powerful nhưng external dependency + vendor lock-in. Overkill cho đồ án.

> **Khuyến nghị: JWT** — Stateless phù hợp SPA + PWA offline. Đơn giản, đủ cho RBAC.

---

## 10. DevOps & Deployment

### Ứng viên

| Tiêu chí | Docker Compose | Kubernetes | Manual setup |
|:--|:--|:--|:--|
| **Setup complexity** | ⭐⭐⭐⭐ 1 file YAML | ⭐ Rất phức tạp | ⭐⭐⭐ Install từng service |
| **Reproducibility** | ✅ `docker-compose up` | ✅ | ❌ "Works on my machine" |
| **Phù hợp đồ án** | ✅ Chạy local dễ dàng | ❌ Overkill | ⚠️ Khó cho người chấm |
| **Multi-service** | ✅ API + DB + Redis + Worker | ✅ | ⚠️ Manual start each |

> **Khuyến nghị: Docker Compose** — Một lệnh chạy tất cả. Người chấm clone + `docker-compose up` = done.

---

## 11. ORM / Database Client

### Ứng viên

| Tiêu chí | Sequelize | Prisma | Knex.js (Query Builder) |
|:--|:--|:--|:--|
| **Type safety** | ⚠️ Runtime only | ✅ Generated types | ❌ |
| **Migration** | ✅ Built-in | ✅ Built-in | ✅ Built-in |
| **Raw SQL** | ✅ `sequelize.query()` | ✅ `$queryRaw` | ✅ Native |
| **Locking support** | ✅ `lock: 'UPDATE'` | ⚠️ Raw query needed | ✅ `.forUpdate()` |
| **Learning curve** | ⭐⭐⭐⭐ Quen thuộc | ⭐⭐⭐⭐ Schema-first | ⭐⭐⭐ SQL knowledge needed |
| **Transaction API** | ✅ `sequelize.transaction()` | ✅ `$transaction()` | ✅ `knex.transaction()` |

> **Khuyến nghị: Sequelize** — Mature, transaction + locking support tốt, migration built-in. Prisma là alternative nếu team muốn type safety.

---

## Tổng hợp khuyến nghị

| Thành phần | Khuyến nghị | Lý do chính |
|:--|:--|:--|
| **Frontend Web** | React 18 + Vite | Ecosystem lớn nhất, SVG interactive tốt, cùng stack |
| **Check-in PWA** | React PWA + IndexedDB | Code reuse với main app, offline-first |
| **Backend API** | Node.js + Express | Full-stack JS, Socket.IO + BullMQ native |
| **Database** | PostgreSQL 16 | ACID + Row Locking cho ticket contention |
| **Cache** | Redis 7 | All-in-one: cache + rate limit + queue backend |
| **Message Queue** | BullMQ | Zero thêm infra, dùng chung Redis |
| **Real-time** | Socket.IO | Rooms + auto reconnect + Redis adapter |
| **AI Service** | Google Gemini API | Free tier, multimodal PDF support |
| **Auth** | JWT (jsonwebtoken) | Stateless cho SPA + PWA offline |
| **ORM** | Sequelize | Transaction + locking API tốt |
| **DevOps** | Docker Compose | 1 lệnh chạy tất cả services |
