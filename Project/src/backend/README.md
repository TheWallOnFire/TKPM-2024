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
Chi tiết danh sách công việc cần làm, danh sách API cần dựng và hướng giải quyết cụ thể được mô tả tại:
- **[Tài liệu chi tiết các đầu việc Backend](docs/tasks.md)**
- **[Tài liệu thiết kế database và API](docs/api.md)**
- **API Documentation (Swagger UI)**: [http://localhost:5000/api-docs](http://localhost:5000/api-docs) (Tự động cập nhật khi start server)

---

## 🛠️ Cách Chạy Local (Không qua Docker)

1. Cài đặt các dependencies:
   ```bash
   npm install
   ```

2. Cấu hình file `.env` (copy từ `.env.example` nếu có):
   ```env
   PORT=5000
   DB_HOST=localhost
   DB_PORT=5432
   DB_NAME=ticketbox_db
   DB_USER=postgres
   DB_PASSWORD=yourpassword
   REDIS_HOST=127.0.0.1
   REDIS_PORT=6379
   JWT_SECRET=your_jwt_secret
   GEMINI_API_KEY=your_gemini_api_key
   ```

3. Chạy API Server ở chế độ dev:
   ```bash
   npm run dev
   ```

4. Chạy Background Worker xử lý queue:
   ```bash
   npm run worker
   ```
