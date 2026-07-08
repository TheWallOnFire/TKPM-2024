# Hướng Dẫn Khởi Chạy Dự Án (Setup Guide)

Chào mừng bạn đến với **TicketBox**. Sau khi clone project về máy, bạn làm theo các bước dưới đây để thiết lập và chạy hệ thống nhé.

## 1. Yêu Cầu Hệ Thống (Prerequisites)
- Đã cài đặt **Docker** và **Docker Compose** (Khuyến nghị dùng Docker Desktop trên Windows/Mac).
- Tùy chọn: **Node.js v20+** nếu muốn chạy trực tiếp không qua Docker.

---

## 2. Các Bước Khởi Chạy Nhanh Bằng Docker (Khuyến nghị)

Bước 1: Mở terminal (ví dụ: Git Bash, PowerShell, VSCode Terminal).
Bước 2: Di chuyển vào thư mục `src` của dự án:
```bash
cd Project/src
```

Bước 3: Khởi chạy toàn bộ hệ thống bằng lệnh Docker Compose:
```bash
docker compose up -d --build
```
*Lệnh này sẽ tự động tải các image cần thiết, build code Backend, Frontend, Admin, PWA và khởi động cơ sở dữ liệu PostgreSQL, Redis.*

---

## 3. Các Cổng Dịch Vụ (Services)
Sau khi Docker báo `Started` cho tất cả các container, bạn có thể truy cập các dịch vụ qua trình duyệt:

| Dịch vụ | URL Truy cập | Chức năng |
|---------|-------------|-----------|
| **Trang chủ Khán giả (Frontend)** | [http://localhost:3000](http://localhost:3000) | Web App chính cho người mua vé |
| **Trang Soát Vé (PWA)** | [http://localhost:3001](http://localhost:3001) | Dành cho nhân viên quét mã QR tại sự kiện |
| **Trang Quản Trị (Admin)** | [http://localhost:3002/admin](http://localhost:3002/admin) | Dashboard quản lý Concert, User, Đơn hàng |
| **Tài liệu API (Swagger)** | [http://localhost:5000/api-docs](http://localhost:5000/api-docs) | Xem toàn bộ API Backend |

---

## 4. Tài Khoản Thử Nghiệm Mặc Định (Seed Data)
Cơ sở dữ liệu đã được tự động tiêm sẵn dữ liệu các sự kiện (Concert) và tài khoản mẫu. Bạn có thể dùng các tài khoản sau để đăng nhập:

* **Tài khoản Admin / Ban Tổ Chức (Dùng tại localhost:3002/admin):**
  - Email: `admin@ticketbox.com`
  - Mật khẩu: `Admin@2024`

* **Tài khoản Nhân Viên Soát Vé (Dùng tại localhost:3001):**
  - Email: `checker@ticketbox.com`
  - Mật khẩu: `Checker@2024`

* **Tài khoản Khán Giả Người Dùng (Dùng tại localhost:3000):**
  - Email: `audience@ticketbox.com`
  - Mật khẩu: `Audience@2024`

---

## 5. (Nâng cao) Reset và Khởi tạo lại Database
Nếu bạn muốn xóa sạch toàn bộ dữ liệu (để làm mới Database hoặc chạy file seed mới nhất), hãy làm như sau:

```bash
# 1. Dừng và xóa toàn bộ container & volume dữ liệu cũ
docker compose down -v

# 2. Chạy lại dự án
docker compose up -d --build
```

Để chạy file seed dữ liệu thủ công (trong trường hợp DB chưa có dữ liệu):
```bash
cd Project/src/backend
npm install
npm run seed
```

---
**Chúc bạn setup thành công! 🎉**
