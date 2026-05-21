# Backend Technology Stack

Tài liệu này liệt kê các công nghệ, thư viện và công cụ được sử dụng để xây dựng Backend API cho dự án TicketBox.

## 1. Core Framework & Runtime
- **Node.js (v18)**: Môi trường thực thi JavaScript ở phía server.
- **Express.js (v4.19)**: Framework web tối giản để xây dựng RESTful API, quản lý routing và middleware.

## 2. Database & ORM
- **PostgreSQL (v16)**: Hệ quản trị cơ sở dữ liệu quan hệ mạnh mẽ, lưu trữ thông tin User, Concert, Order, Ticket.
- **Sequelize (v6.37)**: ORM (Object-Relational Mapping) giúp thao tác với PostgreSQL thông qua các Model thay vì viết raw SQL, hỗ trợ migrations và transactions.
- **pg & pg-hstore**: Driver kết nối PostgreSQL dành cho Node.js.

## 3. Caching & Background Processing
- **Redis (v7)**: In-memory data store dùng để:
  - Cache API responses (danh sách và chi tiết Concert).
  - Quản lý số lượng vé tồn kho một cách nguyên tử (atomic decrement) để chống cháy vé (race condition).
- **ioredis**: Thư viện client Node.js mạnh mẽ kết nối với Redis.
- **BullMQ**: Hệ thống Message Queue dựa trên Redis dùng để chạy các tác vụ nền (Background Jobs):
  - Hủy đơn hàng tự động sau 10 phút.
  - Gửi email/thông báo.
  - Xử lý file CSV khách mời.
  - Tích hợp AI tạo tiểu sử ca sĩ.

## 4. Security & Authentication
- **JSON Web Token (JWT)**: Quản lý phiên đăng nhập và xác thực API stateless.
- **Bcrypt (v5.1)**: Hash mật khẩu an toàn trước khi lưu vào database.
- **CORS**: Middleware xử lý Cross-Origin Resource Sharing.
- **Express Rate Limit**: Chống spam, DDoS và bruteforce bằng cách giới hạn số lượng request.

## 5. Architecture & Patterns
- **Opossum**: Triển khai mẫu thiết kế **Circuit Breaker** khi gọi sang Cổng thanh toán (Payment Gateway). Giúp hệ thống tránh sụp đổ dây chuyền khi dịch vụ thanh toán ngoại vi bị lỗi.
- **Idempotency Key**: Cơ chế chống tạo trùng đơn hàng khi client gọi lại API mua vé do mạng chập chờn.
- **Role-Based Access Control (RBAC)**: Phân quyền truy cập tài nguyên theo nhóm quyền (ADMIN, CHECKER, AUDIENCE).

## 6. Real-time Communication
- **Socket.IO (v4.7)**: Cung cấp WebSockets để phát sự kiện realtime (cập nhật số vé còn lại, trạng thái check-in) tới các client (Frontend, PWA).

## 7. Tooling & Development
- **Docker & Docker Compose**: Đóng gói ứng dụng (containerization) giúp backend, db, redis và workers chạy thống nhất trên mọi môi trường.
- **Swagger UI Express & swagger-jsdoc**: Tự động sinh giao diện tài liệu API (Swagger) trực tiếp từ code/comment.
- **Jest**: Testing framework để viết và chạy Unit Tests.
- **ESLint**: Công cụ phân tích mã tĩnh (linter) giữ code theo quy chuẩn, tránh lỗi vặt.
- **Nodemon**: Tự động restart server khi có thay đổi code trong quá trình dev.

## 8. Utilities
- **Multer**: Middleware xử lý tải tệp tin upload (PDF, CSV).
- **PDF-Parse**: Trích xuất text từ tệp PDF tiểu sử được tải lên.
- **Dotenv**: Quản lý và nạp các biến môi trường cấu hình (environment variables) từ file `.env`.
