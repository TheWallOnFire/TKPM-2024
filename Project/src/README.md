# TicketBox — Hệ thống Bán Vé Concert Trực Tuyến

TicketBox là đồ án môn học thiết kế và phát triển phần mềm, tập trung giải quyết các bài toán về:
1. **Tranh chấp vé & Giới hạn mua per-user** dưới tải trọng cực cao (80.000 users).
2. **Soát vé offline** tại địa điểm tổ chức thông qua Check-in PWA & IndexedDB.
3. **Chống trừ tiền hai lần** (Idempotency) và **phục hồi lỗi cổng thanh toán** (Circuit Breaker).
4. **Tự động hóa xử lý thông tin** bằng AI (Google Gemini) và nhập danh sách VIP Guest qua CSV.

---

## 📁 Cấu Trúc Thư Mục Dự Án

```text
Project/
├── docs/                      # Tài liệu thiết kế chi tiết (Blueprints, Specs, Deepdives)
│   ├── proposal.md            # Bối cảnh, mục tiêu và phạm vi
│   ├── design.md              # Thiết kế kiến trúc, database schema, cơ chế bảo vệ
│   ├── tech_stack.md          # Phân tích và lựa chọn tech stack
│   └── solutions_deepdive.md  # Giải pháp chi tiết cho các bài toán kỹ thuật nâng cao
│
├── data/                      # Dữ liệu seed, cấu hình, công cụ test
│   ├── seed/                  # Các file seed dữ liệu Prisma
│   ├── guests_sample.csv      # File CSV mẫu cho danh sách khách mời VIP
│   └── TicketBox.postman_collection.json # Bộ Postman API Collection dùng để test API nhanh
│
├── src/                       # Mã nguồn hệ thống
│   ├── backend/               # Backend API Server & Background Workers (Node.js + Express)
│   │   ├── src/
│   │   │   ├── config/        # Cấu hình Database, Redis, Queue
│   │   │   ├── middlewares/   # JWT Auth, RBAC, Rate Limiting, Circuit Breaker
│   │   │   ├── modules/       # Các module nghiệp vụ (auth, concert, order, payment, checkin)
│   │   │   ├── workers/       # BullMQ Background Job Processors (Email, AI, CSV Import)
│   │   │   └── app.js         # Điểm khởi chạy API Server
│   │   ├── Dockerfile         # Dockerfile cho API Server
│   │   └── Dockerfile.worker  # Dockerfile cho Background Jobs Worker
│   │
│   ├── frontend/              # Web App dành cho khán giả (React + Vite)
│   │   ├── src/
│   │   │   ├── components/    # Components dùng chung (Header, SeatMap, TicketCard)
│   │   │   ├── pages/         # Các trang (Home, Detail, Checkout, AdminDashboard)
│   │   │   └── services/      # Các hàm gọi API
│   │   └── Dockerfile         # Dockerfile build và chạy Web App với Nginx
│   │
│   ├── admin/                 # Web App quản trị riêng, localhost-only (React + Vite)
│   │   ├── src/
│   │   └── Dockerfile         # Dockerfile build và chạy Admin App với Nginx
│   │
│   └── pwa/                   # PWA Soát vé dành cho Checker (React + IndexedDB)
│       ├── src/
│       │   ├── db/            # Quản lý IndexedDB offline
│       │   ├── pages/         # Trang Quét QR Code, Danh sách đã quét, Trạng thái đồng bộ
│       │   └── serviceWorker.js # Quản lý caching offline và background sync
│       └── Dockerfile         # Dockerfile build và chạy PWA với Nginx
│
├── docker-compose.yml         # File Docker Compose khởi chạy toàn bộ hệ thống
└── README.md                  # Hướng dẫn chạy và thông tin dự án
```

---

## 🚀 Hướng Dẫn Khởi Chạy Nhanh (Local Development)

### Yêu cầu hệ thống
- Đã cài đặt **Docker** và **Docker Compose**.
- (Tùy chọn) **Node.js v22+** nếu muốn chạy trực tiếp không qua Docker.

### Các bước khởi chạy bằng Docker Compose
1. **Clone repository và di chuyển vào thư mục dự án:**
   ```bash
   git clone <repo-url>
   cd Project/src
   ```

2. **Cấu hình môi trường (nếu cần):**
   Mở file `docker-compose.yml` và cấu hình khóa `GEMINI_API_KEY` nếu muốn test tính năng AI Artist Bio thật, hoặc để trống để sử dụng Mock Service. Có thể đổi `GEMINI_MODEL` nếu cần dùng model Gemini khác.

3. **Khởi chạy toàn bộ hệ thống:**
   ```bash
   docker compose up -d --build
   ```

4. **Kiểm tra các cổng dịch vụ:**
   - **Main Web App**: [http://localhost:3000](http://localhost:3000) (Trang chủ khán giả mua vé)
   - **Check-in PWA**: [http://localhost:3001](http://localhost:3001) (Web App nhân sự soát vé)
   - **Admin Web App**: [http://localhost:3002/admin](http://localhost:3002/admin) (Trang quản trị, chỉ dùng localhost)
   - **Backend API (Swagger Docs)**: [http://localhost:5000/api-docs](http://localhost:5000/api-docs) (Tài liệu API tương tác)
   - **Backend Health Check**: [http://localhost:5000/health](http://localhost:5000/health)

---

## 🐳 Một số lệnh Docker thường dùng

Sau khi hệ thống đã chạy, bạn có thể cần một số lệnh sau để quản lý các container:

- **Dừng và xóa toàn bộ container (Reset hệ thống):**
  ```bash
  docker compose down -v
  ```
- **Xem log của backend API để debug:**
  ```bash
  docker compose logs -f backend
  ```
- **Xem log của BullMQ Worker:**
  ```bash
  docker compose logs -f worker
  ```
- **Xem log kiểm tra sức khỏe hệ thống (Healthcheck):**
  ```bash
  docker compose logs -f health
  ```
- **Khởi động lại một dịch vụ cụ thể (VD: PWA):**
  ```bash
  docker compose restart pwa
  ```
- **Mở terminal (bash) bên trong container backend:**
  ```bash
  docker compose exec backend sh
  ```

---
## 👥 Tài khoản thử nghiệm mặc định (Seed Data)
Dữ liệu mẫu khởi tạo sẵn trong `data/seed.sql` bao gồm các concert nổi tiếng: *Anh Trai Say Hi*, *Anh Trai Vượt Ngàn Chông Gai*, *Em Xinh Say Hi*, *Chị Đẹp Đạp Gió Rẽ Sóng*.

### Danh sách tài khoản mẫu:
- **Admin/Ban tổ chức**: `admin@ticketbox.com` (Mật khẩu: `Admin@2024`)
- **Nhân sự soát vé**: `checker@ticketbox.com` (Mật khẩu: `Checker@2024`)
- **Khán giả**: `audience@ticketbox.com` (Mật khẩu: `Audience@2024`)

---

## 🛠️ Công Cụ Kiểm Tra Chất Lượng Code (ESLint)
ESLint hiện được cấu hình cho backend và PWA. Frontend hiện có các script `dev`, `build`, `preview`; chưa có script `lint` trong `src/frontend/package.json`.

Các lệnh kiểm tra/build hiện có:
- **Backend**:
  ```bash
  cd backend
  npm run lint
  ```
  Để chạy Unit Tests, bạn cần khởi động riêng file `docker-compose.test.yml` để tạo môi trường database test, sau đó chạy test:
  ```bash
  # Chạy ở thư mục src
  docker compose -f docker-compose.test.yml up -d
  cd backend
  npm run test # Chạy bộ Unit Tests cho toàn bộ API & Workers
  ```
- **Frontend**:
  ```bash
  cd frontend
  npm run build
  ```
- **Admin Web App**:
  ```bash
  cd admin
  npm run build
  ```
- **PWA Soát vé**:
  ```bash
  cd pwa
  npm run lint
  ```

---

## 📮 API Testing với Postman
Một bộ tài liệu thử nghiệm API dạng file JSON Postman Collection đã được tạo sẵn tại **[data/TicketBox.postman_collection.json](file:///d:/VScode/Js/TKPM-2024/Project/data/TicketBox.postman_collection.json)**.

### Hướng dẫn import và chạy thử:
1. Mở phần mềm **Postman**.
2. Nhấn nút **Import** ở góc trái phía trên, chọn file `data/TicketBox.postman_collection.json` từ thư mục dự án của bạn.
3. Bộ collection chứa đầy đủ các folder:
   - **Auth**: Chứa request đăng ký, đăng nhập cho Organizer và Audience. Script tự động lấy và lưu JWT Token vào biến môi trường cục bộ để tự động điền vào các request tiếp theo.
   - **Concerts**: Lấy danh sách concert, chi tiết concert, test upload PDF.
   - **Orders**: Đặt vé (bao gồm header mẫu `Idempotency-Key` để test tính năng chống trừ tiền trùng lặp).
   - **Check-in**: Sync dữ liệu offline soát vé.
4. Giá trị mặc định biến môi trường `baseUrl` là `http://localhost:5000` (Khớp cấu hình backend mặc định).


Tài khoản Admin: localhost:3002/admin
Email: admin@ticketbox.com
Password: Admin@2024

Tài khoản Checker: localhost:3001
Email: checker@ticketbox.com
Password: Checker@2024

Tài khoản Audience (Người dùng): localhost:3000
Email: audience@ticketbox.com
Password: Audience@2024