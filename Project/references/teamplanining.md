# Kế hoạch Phân công Công việc Nhóm (Team Planning) — Dự án TicketBox

Tài liệu này phân chia vai trò, nhiệm vụ và tiến độ thực hiện dự án cho **4 thành viên** tương ứng với 4 vị trí chuyên môn, được gom cụm thành 2 nhóm chính (Backend/DevOps và Frontend/PWA) để hỗ trợ lẫn nhau.

---

## 👥 Vai trò & Phân chia Vị trí

```mermaid
graph TD
    subgraph "Nhóm Backend & DevOps"
        D1["Dev 1: Backend & DB Lead"]
        D2["Dev 2: Backend Worker & Integration"]
    end
    subgraph "Nhóm Frontend & Client"
        D3["Dev 3: Frontend Web Lead"]
        D4["Dev 4: PWA & Offline Sync Dev"]
    end
    D1 <--> D2
    D3 <--> D4
    D1 -- API Spec --> D3
    D1 -- Sync API --> D4
```

---

## 🛠️ Phân chia Công việc Chi tiết (Task Allocation)

### 🧑‍💻 DEV 1: Backend & Database Lead (Core Backend)
*   **Trọng tâm**: Cơ sở dữ liệu, Kiến trúc API, Đăng ký/Đăng nhập (Auth & RBAC), và Luồng bán vé cốt lõi chống tranh chấp (Redis Lock/Lua Script).
*   **Nhiệm vụ cụ thể**:
    1.  **Thiết lập ban đầu**: Migrate schema database PostgreSQL từ file `seed.sql`, cấu hình Sequelize ORM kết nối DB & Redis. Khởi tạo tài khoản admin duy nhất.
    2.  **Module Auth**: Xây dựng API Đăng ký, Đăng nhập, phân quyền JWT Middleware (`AUDIENCE`, `ORGANIZER`, `CHECKER`) và Rate Limiting. Tích hợp xác thực mật khẩu mạnh qua Regex (chữ hoa, chữ thường, số, độ dài >= 8). Đảm bảo chỉ đăng ký được tài khoản khán giả.
    3.  **Module Concert**: API CRUD Concerts, Loại vé, Sơ đồ ghế.
    4.  **Luồng Đặt vé**: Viết Redis Lua Script thực hiện trừ kho vé nguyên tử (Atomic Ticket Reservation) và kiểm tra giới hạn per-user dưới tải cao.
    5.  **DevOps & Testing**: Viết và tối ưu hóa cấu hình Docker Compose. Sửa lỗi môi trường Unit Test, xuất log báo cáo kiểm thử và đảm bảo test suite Backend hoạt động chính xác.

---

### 🧑‍💻 DEV 2: Backend Worker & System Integration (Integrator)
*   **Trọng tâm**: Xử lý tác vụ ngầm (BullMQ), tích hợp bên thứ ba (Cổng thanh toán, AI Model), xử lý tệp CSV/PDF.
*   **Nhiệm vụ cụ thể**:
    1.  **Hàng đợi BullMQ**: Setup cấu hình BullMQ, viết các Worker xử lý hàng đợi ngầm.
    2.  **Tích hợp cổng thanh toán**: Viết API tạo link thanh toán (VNPAY/MoMo giả lập), thiết lập **Circuit Breaker** (sử dụng thư viện `opossum`) và tiếp nhận IPN Webhook để hoàn tất đơn hàng.
    3.  **Hệ thống thông báo**: Viết logic gửi email e-ticket đính kèm QR code và thông báo nhắc nhở trước 24h.
    4.  **AI Artist Bio Worker**: Viết worker parse PDF thông tin nghệ sĩ và kết nối API Google Gemini để sinh Bio.
    5.  **CSV Guest List Import**: Viết worker parse CSV, tối ưu bulk insert khách mời VIP.

---

### 🧑‍💻 DEV 3: Frontend Web Lead (Main Web App)
*   **Trọng tâm**: Phát triển giao diện React Web App cho Khán giả mua vé và Ban tổ chức (Dashboard Admin).
*   **Nhiệm vụ cụ thể**:
    1.  **Khung dự án**: Cấu hình Router, Route Guards (chặn trang admin nếu sai role), quản lý State đăng nhập toàn cục (`useAuth`). Vô hiệu hóa Mock Mode để kết nối trực tiếp với DB thực tế. Khắc phục lỗi mất phiên đăng nhập khi tải lại trang (`/auth/me`).
    2.  **Trang chủ & Chi tiết**: Thiết kế giao diện danh sách concert, trang chi tiết concert đọc thông tin từ Cache/DB. Loại bỏ hoàn toàn các tài khoản đăng nhập demo.
    3.  **Sơ đồ ghế tương tác (SVG)**: Nhúng sơ đồ ghế SVG, viết logic click chọn phân khu (GA, VIP, SVIP...) để mua vé.
    4.  **Real-time Ticket Updates**: Kết nối Socket.IO client lắng nghe sự kiện từ backend để hiển thị số vé còn lại theo thời gian thực.
    5.  **Dashboard Admin**: Form tạo concert, upload PDF nghệ sĩ, upload CSV khách mời, và màn hình thống kê doanh thu.

---

### 🧑‍💻 DEV 4: PWA & Offline Sync Developer (Mobile Check-in)
*   **Trọng tâm**: Phát triển ứng dụng Web tiến tiến (PWA) soát vé cho Checker, lưu trữ ngoại tuyến IndexedDB, và đồng bộ khi có mạng.
*   **Nhiệm vụ cụ thể**:
    1.  **Cấu hình PWA**: Viết Service Worker xử lý lưu cache app shell (HTML, CSS, JS) để mở app offline.
    2.  **Cơ sở dữ liệu cục bộ**: Hiện thực hóa các hàm IndexedDB (tải danh sách vé hợp lệ về lưu trên máy, lưu lịch sử soát vé vào Outbox).
    3.  **Camera QR Scan**: Tích hợp camera điện thoại soát vé (sử dụng thư viện `html5-qrcode`), xử lý âm thanh/rung khi quét.
    4.  **Đồng bộ dữ liệu ngầm (Offline Sync)**: Viết cơ chế tự động gửi dữ liệu Outbox lên API `/api/checkin/sync` của Server khi có mạng trở lại.
    5.  **Giao diện PWA**: Trang quét QR, trang danh sách vé đã quét cục bộ, thông báo trạng thái mạng (Online/Offline).

---

## 📅 Tiến độ Thực hiện Đề xuất (4 Tuần)

### Tuần 1: Khởi động & Nền tảng (Foundation)
*   **DEV 1**: Migrate database, cấu hình ORM và hoàn tất module Auth & Authorization.
*   **DEV 2**: Setup BullMQ, dựng khung worker và kết nối email client.
*   **DEV 3**: Setup dự án React, cấu hình Router, viết giao diện Đăng nhập/Đăng ký.
*   **DEV 4**: Cấu hình Service Worker PWA, khởi tạo cấu trúc IndexedDB.

### Tuần 2: Tính năng Core & Giao diện Chính (Core Features)
*   **DEV 1**: Viết API Concert và viết Lua script kiểm soát kho vé/rate-limiting trên Redis.
*   **DEV 2**: Xây dựng luồng tạo Đơn hàng (Order), chống trừ tiền 2 lần (Idempotency Key), và webhook cổng thanh toán.
*   **DEV 3**: Thiết kế trang chủ, trang chi tiết concert, dựng thành công sơ đồ ghế SVG tương tác.
*   **DEV 4**: Hoàn thiện tính năng quét QR qua camera và kiểm tra vé offline đối chiếu IndexedDB.

### Tuần 3: Xử lý Bất đồng bộ & Real-time (Integration & Real-time)
*   **DEV 1**: Viết các API Check-in Sync, giải quyết xung đột dữ liệu trên database.
*   **DEV 2**: Hoàn thành worker tóm tắt PDF nghệ sĩ bằng AI và import CSV VIP Guest List.
*   **DEV 3**: Tích hợp Socket.IO client nhận cập nhật lượng vé thực tế, làm trang thanh toán & hiển thị e-ticket.
*   **DEV 4**: Hiện thực hóa cơ chế Background Sync đồng bộ outbox soát vé lên API Server.

### Tuần 4: Kiểm thử, Tối ưu & Đóng gói (Testing & Optimize)
*   **Cả nhóm**: Chạy hệ thống trên Docker Compose để kiểm tra lỗi tích hợp.
*   **DEV 1 & DEV 2**: Sử dụng công cụ **k6** hoặc **autocannon** giả lập tải 80K users để test hiệu năng Redis & DB lock.
*   **DEV 3 & DEV 4**: Test chéo giao diện mua vé và luồng quét vé offline (tắt mạng thiết bị để quét thử rồi bật mạng lại).
*   **Cả nhóm**: Quay video clip trình bày và demo theo quy định nộp bài.
