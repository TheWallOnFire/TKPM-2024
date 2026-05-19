# Đặc tả các API Endpoints thiết yếu

Tài liệu này định nghĩa danh sách các API endpoints cốt lõi mà backend cần cung cấp.

---

## 1. Authentication
- `POST /api/auth/register` (Public) - Đăng ký khán giả.
- `POST /api/auth/login` (Public) - Đăng nhập, nhận JWT token.
- `POST /api/auth/logout` (Authenticated) - Đăng xuất (xóa token/session).

---

## 2. Concerts
- `GET /api/concerts` (Public) - Lấy danh sách concert (có phân trang, tìm kiếm, hỗ trợ caching).
- `GET /api/concerts/:id` (Public) - Xem chi tiết một concert (gồm thông tin, số vé còn lại, artist bio).
- `POST /api/concerts` (Role: ORGANIZER) - Tạo concert mới.
- `PUT /api/concerts/:id` (Role: ORGANIZER) - Sửa đổi thông tin concert (sẽ xóa cache Redis tương ứng).
- `DELETE /api/concerts/:id` (Role: ORGANIZER) - Hủy/Xóa concert.
- `POST /api/concerts/:id/upload-pdf` (Role: ORGANIZER) - Upload press kit PDF của nghệ sĩ để AI xử lý.

---

## 3. Orders & Booking
- `POST /api/orders` (Role: AUDIENCE) - Tạo đơn đặt vé.
  - *Header bắt buộc*: `Idempotency-Key` (UUIDv4) để chống trùng tiền.
  - *Body*: `{ ticket_type_id, quantity }`
  - *Response*: `{ order_id, status: 'PENDING', payment_url }`
- `GET /api/orders/:id` (Authenticated) - Xem trạng thái đơn hàng.

---

## 4. Payments
- `POST /api/payments/webhook` (Public) - Webhook nhận kết quả từ VNPAY/MoMo.
  - Nhận và verify chữ ký số của VNPAY/MoMo.
  - Chuyển đơn hàng sang `PAID`, sinh QR code vé, phát event Socket.IO.

---

## 5. Check-in & Sync
- `GET /api/checkin/tickets` (Role: CHECKER) - Tải toàn bộ danh sách vé hợp lệ về thiết bị (cho offline check-in).
- `POST /api/checkin/sync` (Role: CHECKER) - Đồng bộ danh sách soát vé offline đã thu thập trên thiết bị.
