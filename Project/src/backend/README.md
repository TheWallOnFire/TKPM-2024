# Backend API Server & Background Workers

Thành phần Backend của hệ thống TicketBox xử lý toàn bộ logic nghiệp vụ, quản trị cơ sở dữ liệu, quản lý hàng đợi tác vụ nền (BullMQ), và giao tiếp thời gian thực (Socket.IO).

---

## 🚀 Nhiệm vụ & Chức năng Cốt lõi

1. **Authentication & RBAC**: Xác thực JWT và phân quyền người dùng (`AUDIENCE`, `ORGANIZER`, `CHECKER`).
2. **Concert Management**: CRUD Concert, cấu hình loại vé, giá, sơ đồ ghế SVG.
3. **Order & Ticket Booking**:
   - Trừ kho vé nguyên tử bằng Redis Lua Script.
   - Kiểm tra giới hạn mua của từng user (per-user limit).
   - Tích hợp cổng thanh toán giả lập với Circuit Breaker.
   - Chống trùng lặp thanh toán bằng Idempotency Key.
4. **Offline Check-in Synchronization**: Tiếp nhận dữ liệu soát vé offline và thực hiện giải quyết xung đột (conflict resolution).
5. **AI Artist Bio**: Trích xuất text từ PDF nghệ sĩ và dùng Google Gemini để tóm tắt thông tin.
6. **CSV Guest List Import**: Import danh sách khách mời VIP ngầm qua hàng đợi BullMQ.

---

## 📁 Thư mục Tài liệu & Công cụ hỗ trợ

- **[Tài liệu chi tiết các đầu việc Backend](docs/tasks.md)**
- **[Tài liệu thiết kế database và API](docs/api.md)**
- **API Documentation (Swagger UI)**: [http://localhost:5000/api-docs](http://localhost:5000/api-docs) (Tự động cập nhật khi start server)

---

## 📋 Danh sách tất cả NPM Scripts

| Lệnh | Mô tả |
|---|---|
| `npm start` | Khởi chạy API Server ở chế độ Production |
| `npm run dev` | Khởi chạy API Server ở chế độ Development (tự restart khi sửa code) |
| `npm run worker` | Khởi chạy Background Worker xử lý hàng đợi BullMQ |
| `npm run lint` | Kiểm tra lỗi code bằng ESLint |
| `npm run test` | Chạy toàn bộ Unit Test bằng Jest |
| `npm run test:env:up` | Khởi động cụm Test Server cách ly qua Docker |
| `npm run test:env:down` | Tắt và xóa sạch cụm Test Server |
| `npm run loadtest` | Chạy Load Testing với k6 (cần `test:env:up` trước) |

---

## 🛠️ Cách 1: Chạy Local (Không qua Docker)

> **Yêu cầu:** Node.js >= 22, PostgreSQL >= 16, Redis >= 7 đã được cài sẵn trên máy.

**Bước 1.** Cài đặt dependencies:
```bash
npm install
```

**Bước 2.** Tạo file `.env` từ mẫu:
```bash
cp .env.example .env
```
Mở file `.env` và điền các giá trị thật:
```env
PROJECT_ENV=DEVELOPMENT          # DEVELOPMENT hoặc RELEASE
PORT=5000
NODE_ENV=development
DB_HOST=localhost
DB_PORT=5432
DB_NAME=ticketbox_db
DB_USER=ticketbox_user
DB_PASSWORD=your_database_password_here
REDIS_HOST=127.0.0.1
REDIS_PORT=6379
JWT_SECRET=your_jwt_secret_key_here
GEMINI_API_KEY=your_gemini_api_key
GEMINI_MODEL=gemini-2.5-flash
```

**Bước 3.** Khởi tạo Database với Prisma:
```bash
npx prisma generate
npx prisma migrate dev
npx prisma db seed
```

**Bước 4.** Khởi chạy API Server (chế độ dev, tự restart khi sửa code):
```bash
npm run dev
```

**Bước 5.** Mở terminal thứ hai, khởi chạy Background Worker:
```bash
npm run worker
```

Sau khi chạy, truy cập:
- API Server: http://localhost:5000
- Swagger Docs: http://localhost:5000/api-docs
- Health Check: http://localhost:5000/health

---

## 🐳 Cách 2: Chạy qua Docker Compose (Khuyến nghị)

> **Yêu cầu:** Docker Desktop đã được cài và đang chạy.

Đứng tại **thư mục gốc của Project** (nơi chứa file `docker-compose.yml`):

```bash
# Khởi động toàn bộ hệ thống (DB, Redis, Backend, Worker, Frontend, PWA)
docker-compose up -d

# Xem logs của backend
docker logs -f ticketbox-backend

# Tắt toàn bộ hệ thống
docker-compose down
```

### Biến môi trường `PROJECT_ENV`

Dockerfile hỗ trợ 2 chế độ build thông qua biến `PROJECT_ENV`:

| Giá trị | Hành vi khi Build Docker Image |
|---|---|
| `DEVELOPMENT` (mặc định) | Tự động chạy `npm run lint` + `npm run test` trước khi đóng gói. Nếu test vỡ, Docker sẽ **dừng build** ngay lập tức. |
| `RELEASE` | Bỏ qua lint và test để tăng tốc độ build cho môi trường Production. |

Cách đổi chế độ: chỉnh biến `PROJECT_ENV` trong file `.env` hoặc `docker-compose.yml`, rồi build lại:
```bash
docker-compose up -d --build
```

---

## 🧪 Unit Test (Jest)

Dự án sử dụng **Jest** với toàn bộ dữ liệu (Redis, DB, BullMQ) được **Mock hoàn toàn** — bạn không cần cài Database thật để chạy test.

```bash
# Chạy toàn bộ 83 bài test (11 suites)
npm run test

# Chạy test kèm báo cáo Coverage (phủ code)
npm run test -- --coverage

# Chạy test ở chế độ im lặng (ẩn console.error giả lập)
npm run test -- --silent

# Chạy test cho 1 module cụ thể
npm run test -- tests/auth.test.js
npm run test -- tests/order.test.js
```

### Kiểm tra code style (Linting)

```bash
# Kiểm tra lỗi ESLint
npm run lint

# Tự động sửa lỗi ESLint (line endings, spacing...)
npm run lint -- --fix
```

---

## 🌪️ Load Testing (k6 + Docker)

Dự án sử dụng công cụ **[Grafana k6](https://k6.io/)** để giả lập nhiều khán giả mua vé đồng thời, kiểm tra khả năng chịu tải của hệ thống.

### Quy trình 3 bước

**Bước 1.** Khởi động cụm Test Server cách ly (tách biệt hoàn toàn khỏi DB/Redis của môi trường Dev):
```bash
npm run test:env:up
```
Lệnh này sẽ dựng lên:
- `postgres-test` trên Port **5433**
- `redis-test` trên Port **6380**
- `backend-test` trên Port **5001**

**Bước 2.** Đợi khoảng 15-20 giây cho Backend Test khởi động xong, rồi bắn k6:
```bash
npm run loadtest
```
> **Lưu ý (Windows PowerShell):** Nếu lệnh `npm run loadtest` báo lỗi toán tử `<`, hãy chạy trực tiếp:
> ```powershell
> Get-Content tests\load\order.load.js | docker run --rm --network ticketbox_test_network -i grafana/k6 run -
> ```

**Bước 3.** Sau khi xem kết quả xong, dọn dẹp tài nguyên:
```bash
npm run test:env:down
```

### Cấu hình kịch bản k6

File kịch bản nằm tại `tests/load/order.load.js`. Các thông số mặc định:

| Thông số | Giá trị | Ý nghĩa |
|---|---|---|
| Virtual Users (VUs) | 10 | Số người dùng đồng thời |
| Thời gian chạy | 20 giây | Tổng thời gian test |
| Endpoint mục tiêu | `POST /api/orders` | API đặt vé |
| Ngưỡng p(95) | < 500ms | 95% request phải phản hồi dưới 500ms |
| Ngưỡng Server Error | < 1% | Tỷ lệ lỗi 500 phải dưới 1% |

Để tăng/giảm số VU, mở file `tests/load/order.load.js` và chỉnh block `stages`.
