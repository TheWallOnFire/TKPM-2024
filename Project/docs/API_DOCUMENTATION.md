# TicketBox API Documentation

Tài liệu này mô tả chi tiết các endpoints của TicketBox API Server, bao gồm phương thức, cấu trúc dữ liệu yêu cầu và trả về. Hệ thống yêu cầu xác thực JWT (Bearer Token) cho các endpoint nội bộ.

---

## 1. Auth Module

### Đăng ký tài khoản (Khán giả)
- **Endpoint**: `POST /api/auth/register`
- **Access**: Public
- **Request Body**:
  ```json
  {
    "email": "user@ticketbox.vn",
    "password": "Password123",
    "fullName": "Nguyễn Văn A",
    "phone": "0912345678"
  }
  ```
- **Response** (201 Created): Trả về `token` và thông tin `user`.

### Đăng nhập
- **Endpoint**: `POST /api/auth/login`
- **Access**: Public
- **Request Body**:
  ```json
  {
    "email": "user@ticketbox.vn",
    "password": "Password123"
  }
  ```
- **Response** (200 OK): Trả về `token` JWT.

### Thông tin cá nhân
- **Endpoint**: `GET /api/auth/me`
- **Access**: Cần Token
- **Response** (200 OK): Trả về chi tiết `user` hiện tại.

### Cập nhật Thông tin cá nhân
- **Endpoint**: `PUT /api/auth/me`
- **Access**: Cần Token
- **Request Body**: `{ "fullName": "Nguyễn Văn B", "phone": "0988888888" }`
- **Response** (200 OK): Cập nhật thành công.

### Đổi mật khẩu
- **Endpoint**: `PUT /api/auth/change-password`
- **Access**: Cần Token
- **Request Body**:
  ```json
  {
    "currentPassword": "OldPassword1",
    "newPassword": "NewPassword2"
  }
  ```

---

## 2. Concert Module

### Danh sách Concert
- **Endpoint**: `GET /api/concerts?page=1&limit=10&search=`
- **Access**: Public (Có Cache Redis)
- **Response** (200 OK): Danh sách concert trạng thái PUBLISHED kèm phân trang.

### Chi tiết Concert
- **Endpoint**: `GET /api/concerts/:id`
- **Access**: Public (Có Cache Redis)
- **Response** (200 OK): Trả về thông tin chi tiết concert và danh sách hạng vé (`ticketTypes`).

### Tạo mới Concert (Admin)
- **Endpoint**: `POST /api/concerts`
- **Access**: ADMIN
- **Request Body**: Thông tin concert kèm mảng `ticketTypes` (name, price, totalQuantity, maxPerUser, zoneId).

### Quản lý Concert (Admin)
- **Cập nhật**: `PUT /api/concerts/:id` (ADMIN)
- **Hủy (Soft Delete)**: `DELETE /api/concerts/:id` (ADMIN)
- **Danh sách khách mời VIP**: `GET /api/concerts/:id/guests` (ADMIN, CHECKER)
- **Upload PDF Tiểu sử**: `POST /api/concerts/:id/upload-pdf` (ADMIN - form-data `pdf`)
- **Import CSV Khách mời**: `POST /api/concerts/:id/import-guests` (ADMIN - form-data `csv`)

---

## 3. Order Module

### Tạo Đơn Hàng Mua Vé
- **Endpoint**: `POST /api/orders`
- **Access**: Cần Token
- **Đặc tả**: Giảm số lượng vé nguyên tử qua Redis (`DECRBY`), tự động hủy sau 10 phút nếu không thanh toán (BullMQ). Yêu cầu Idempotency Key.
- **Request Body**:
  ```json
  {
    "concertId": "uuid-concert",
    "idempotencyKey": "unique-client-key-123",
    "items": [
      { "ticketTypeId": "uuid-ticket-type", "quantity": 2 }
    ]
  }
  ```
- **Response** (201 Created): Đơn hàng trạng thái `PENDING`.

### Lịch sử Đơn Hàng
- **Endpoint**: `GET /api/orders`
- **Access**: Cần Token

### Hủy Đơn Hàng (Chủ động)
- **Endpoint**: `POST /api/orders/:id/cancel`
- **Access**: Cần Token
- **Đặc tả**: Hủy đơn hàng đang ở trạng thái `PENDING` và nhả lại vé lập tức (Restore Redis Stock & User Limit).

### Kích hoạt Thanh Toán
- **Endpoint**: `POST /api/orders/:id/pay`
- **Access**: Cần Token
- **Đặc tả**: Gọi cổng thanh toán (Circuit Breaker). Trả về URL thanh toán.

### Webhook Cổng Thanh Toán (IPN)
- **Endpoint**: `POST /api/payments/webhook`
- **Access**: Public (Server-to-Server từ Cổng thanh toán)
- **Đặc tả**: Nhận IPN từ VNPAY/MoMo. Cập nhật trạng thái đơn hàng `PAID` hoặc `FAILED`. Nếu `FAILED`, hoàn lại kho vé và User Limit.

---

## 4. Ticket Module

### Lịch sử Vé
- **Endpoint**: `GET /api/tickets`
- **Access**: Cần Token

### Chi tiết Vé & QR Code
- **Endpoint**: `GET /api/tickets/:id`
- **Access**: Cần Token

---

## 5. Check-in Module

### Quét QR Xác Thực
- **Endpoint**: `POST /api/checkin/verify`
- **Access**: CHECKER, ADMIN
- **Request Body**: `{ "qrCode": "string", "guestId": "string", "deviceId": "string" }`
- **Response** (200 OK): Check-in thành công. Đổi trạng thái vé thành `USED`. Phát sự kiện real-time qua Socket.IO.
- **Response** (409 Conflict): Vé đã được sử dụng.

### Đồng bộ Check-in Offline (Sync)
- **Endpoint**: `POST /api/checkin/sync`
- **Access**: CHECKER, ADMIN
- **Request Body**: Nhận mảng `records` chứa lịch sử check-in offline từ PWA.

### Thống kê Check-in
- **Endpoint**: `GET /api/checkin/stats/:concertId`
- **Access**: CHECKER, ADMIN
- **Response** (200 OK): Thống kê tổng vé, lượng đã vào cửa, lượng vé theo từng Zone (khu vực).

---

## 6. Notification Module

- **Danh sách**: `GET /api/notifications` (kèm số lượng chưa đọc).
- **Đánh dấu đã đọc**: `PUT /api/notifications/:id/read`.

---

## 7. Admin Dashboard Module

- **Tổng quan**: `GET /api/admin/dashboard` (Doanh thu tổng, vé bán, thống kê users).
- **Doanh thu Concert**: `GET /api/admin/concerts/:id/revenue` (Doanh thu bóc tách theo hạng vé).
- **Quản lý User**: `GET /api/admin/users?role=AUDIENCE`
