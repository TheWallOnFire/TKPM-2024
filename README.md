# TicketBox 🎟️

**TicketBox** là một nền tảng quản lý và phân phối vé sự kiện/concert trực tuyến, được thiết kế đặc biệt để chịu tải cao (High Concurrency) với khả năng xử lý lên đến 80.000 người dùng truy cập đồng thời.

Đây là đồ án môn học **Thiết Kế Phần Mềm (TKPM-2024)**. Hệ thống được chia thành nhiều micro-frontends và một backend nguyên khối (Modular Monolith) với đầy đủ chức năng: Web bán vé, Portal quản trị Admin, PWA Soát vé Offline, và Background Workers xử lý luồng phụ.

---

## 📑 Tài liệu Kiến trúc & Đặc tả (Blueprint)

Toàn bộ tài liệu thiết kế hệ thống, phân tích công nghệ và đặc tả chi tiết (System Blueprint) được lưu trữ trong thư mục [`Project/blueprint/`](Project/blueprint/). Xin vui lòng xem các file này để hiểu rõ kiến trúc trước khi chấm:

- **[1. Đề xuất & Mục tiêu (Proposal)](Project/blueprint/proposal.md)**
- **[2. Thiết kế Kiến trúc (Design & Architecture)](Project/blueprint/design.md)**: C4 Diagrams, DB Schema, Rate Limiter, Circuit Breaker, Redis Lua.
- **[3. Phân tích Tech Stack](Project/blueprint/tech_stack.md)**: Lý do chọn công nghệ (Node.js, PostgreSQL, Redis, BullMQ).
- **[4. Tài liệu API](Project/blueprint/API_DOCUMENTATION.md)**

**Đặc tả chi tiết (Specs):**
- [Xác thực & Phân quyền (RBAC)](Project/blueprint/specs/auth.md)
- [Đặt vé, Thanh toán & Tranh chấp vé (Payment)](Project/blueprint/specs/payment.md)
- [Soát vé Offline & Đồng bộ (Check-in PWA)](Project/blueprint/specs/checkin.md)
- [Import CSV Khách mời bất đồng bộ](Project/blueprint/specs/csv-import.md)

---

## 🚀 Hướng dẫn Cài đặt & Chạy dự án (Dành cho Người chấm)

Dự án đã được Dockerize hoàn toàn để đảm bảo tính nhất quán trên mọi môi trường. Bạn chỉ cần chạy **một lệnh duy nhất** để khởi động toàn bộ 8 services (Backend, Frontend, Admin, PWA, Mock Gateway, Worker, Redis, PostgreSQL).

### Yêu cầu tiên quyết
- Đã cài đặt **Docker** và **Docker Compose**.
- Đảm bảo các port `3000`, `3001`, `3002`, `4000`, `5000`, `5432`, `6379` trên máy của bạn đang trống.

### Bước 1: Clone Repository
```bash
git clone https://github.com/TheWallOnFire/TKPM-2024.git
cd TKPM-2024/Project
```

### Bước 2: Khởi động hệ thống
```bash
# Đảm bảo bạn đang ở thư mục Project/ (chứa file docker-compose.yml)
docker-compose up -d --build
```

Quá trình build có thể mất khoảng 2-5 phút trong lần đầu tiên. Khi hoàn tất, kiểm tra trạng thái các container:
```bash
docker-compose ps
```

---

## 🌍 Các cổng truy cập (Ports)

Sau khi hệ thống khởi động thành công, bạn có thể truy cập các thành phần tại:

| Thành phần | URL Truy cập | Vai trò |
|---|---|---|
| **Web Khán giả (Audience)** | `http://localhost:3000` | Trang web chính cho khách hàng xem và mua vé |
| **Admin & Organizer Portal** | `http://localhost:3002` | Trang quản trị tạo concert, xem thống kê (chỉ chạy local) |
| **Checker PWA (Soát vé)** | `http://localhost:3001` | Ứng dụng soát vé offline qua mã QR dành cho nhân viên |
| **Backend API** | `http://localhost:5000` | API Server chính |
| **Swagger API Docs** | `http://localhost:5000/api-docs` | Tài liệu API tương tác |
| **Mock Payment Gateway** | `http://localhost:4000` | Giả lập cổng thanh toán (VNPAY/MoMo) |

---

## 🔑 Tài khoản Demo

Hệ thống cung cấp sẵn các tài khoản với đầy đủ các role để bạn trải nghiệm:

**1. Role: ADMIN / ORGANIZER** (Đăng nhập tại: `http://localhost:3002`)
- Email: `admin@ticketbox.vn`
- Mật khẩu: `Password123!`

**2. Role: CHECKER** (Đăng nhập tại: `http://localhost:3001`)
- Email: `checker@ticketbox.vn`
- Mật khẩu: `Password123!`

**3. Role: AUDIENCE** (Đăng nhập tại: `http://localhost:3000`)
- Email: `user@ticketbox.vn`
- Mật khẩu: `Password123!`

*(Bạn cũng có thể tự đăng ký một tài khoản Khán giả mới trên trang Web Khán giả).*

---

## 🛠️ Chạy dự án thủ công (Không dùng Docker)

Nếu bạn không muốn dùng Docker, bạn cần tự cài đặt PostgreSQL và Redis, sau đó chạy từng module:

1. **Cài đặt dependencies**: Trong mỗi thư mục `Project/src/backend`, `Project/src/frontend`, `Project/src/admin`, `Project/src/pwa`, `Project/src/mock-gateway` chạy lệnh `npm install`.
2. **Cấu hình biến môi trường**: Copy file `.env.example` thành `.env` trong thư mục `Project/src/backend` và sửa cấu hình kết nối DB/Redis cho phù hợp.
3. **Khởi động**:
   - Backend: `npm run dev`
   - Frontend/Admin/PWA: `npm run dev` tại từng thư mục tương ứng.

> **Lưu ý**: Khuyến nghị sử dụng Docker Compose để tránh các vấn đề về phiên bản Node.js và thiết lập Cơ sở dữ liệu.

---

## 🛑 Dừng hệ thống
Để dừng và xóa các container (nhưng vẫn giữ lại dữ liệu trong volume):
```bash
docker-compose down
```
Để xóa sạch cả dữ liệu database (reset fresh):
```bash
docker-compose down -v
```

---
*Đồ án Môn học Thiết Kế Phần Mềm 2024*