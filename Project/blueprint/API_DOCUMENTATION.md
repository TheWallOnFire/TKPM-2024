# TicketBox API Documentation

> **Base URL**: `http://localhost:5000`
> **Swagger UI tương tác**: `http://localhost:5000/api-docs`
> **Xác thực**: Bearer JWT Token qua header `Authorization: Bearer <token>`

---

## Tổng quan các nhóm API

![API Tổng quan](specs/image/api_1.png)

```mermaid
graph LR
    subgraph "🔓 Public (Không cần Token)"
        A1["GET /health"]
        A2["POST /api/auth/register"]
        A3["POST /api/auth/login"]
        A4["POST /api/auth/login/admin"]
        A5["POST /api/auth/login/checker"]
        A6["GET /api/concerts"]
        A7["GET /api/concerts/:id"]
        A8["GET /api/concerts/:id/ticket-types"]
        A9["GET /api/artists"]
        A10["GET /api/artists/:id"]
    end

    subgraph "🔑 Cần Token (AUDIENCE+)"
        B1["GET /api/auth/me"]
        B2["PUT /api/auth/me"]
        B3["PUT /api/auth/change-password"]
        B4["POST /api/auth/logout"]
        B5["POST /api/orders"]
        B6["GET /api/orders"]
        B7["GET /api/orders/:id"]
        B8["POST /api/orders/:id/pay"]
        B9["POST /api/orders/:id/cancel"]
        B10["GET /api/tickets"]
        B11["GET /api/tickets/:id"]
    end

    subgraph "🛡️ ADMIN / ORGANIZER"
        C1["POST /api/concerts"]
        C2["PUT /api/concerts/:id"]
        C3["DELETE /api/concerts/:id"]
        C4["POST /api/concerts/:id/guests/import"]
        C5["POST /api/artists/:id/upload-pdf"]
        C6["GET /api/admin/dashboard"]
        C7["GET /api/admin/users"]
        C8["GET /api/admin/orders"]
    end

    subgraph "🔍 CHECKER / ADMIN"
        D1["GET /api/checkin/events"]
        D2["GET /api/checkin/offline-bundle/:concertId"]
        D3["POST /api/checkin/verify"]
        D4["POST /api/checkin/sync"]
        D5["GET /api/checkin/stats/:concertId"]
    end
```

---

## 1. Health Check

### `GET /health`
- **Access**: Public
- **Mô tả**: Kiểm tra trạng thái server. Được dùng trong Docker Compose healthcheck.
- **Response 200**:
```json
{
  "status": "UP",
  "timestamp": "2026-07-12T07:00:00.000Z",
  "uptime": 123.45
}
```

---

## 2. Auth Module — `/api/auth`

> **Rate Limit Login**: 5 lần/15 phút/IP (chặn brute-force).

### `POST /api/auth/register`
- **Access**: Public
- **Mô tả**: Đăng ký tài khoản khán giả. Mặc định role = `AUDIENCE`.
- **Request Body**:
```json
{
  "email": "user@ticketbox.vn",
  "password": "Password@123",
  "fullName": "Nguyễn Văn A",
  "phone": "0912345678"
}
```
- **Response 201**: `{ token, user: { id, email, role, fullName } }`
- **Error**: `400` nếu email đã tồn tại hoặc thiếu field.

---

### `POST /api/auth/login`
- **Access**: Public
- **Mô tả**: Đăng nhập cho Audience.
- **Request Body**: `{ email, password }`
- **Response 200**: `{ token, user: { id, email, role, fullName } }`
- **Error**: `401` sai mật khẩu, `429` quá nhiều lần thử.

---

### `POST /api/auth/login/admin`
- **Access**: Public (Login riêng cho Admin Portal `localhost:3002`)
- **Mô tả**: Đăng nhập dành cho role `ADMIN` hoặc `ORGANIZER`.
- **Request Body**: `{ email, password }`
- **Response 200**: `{ token, user }` — Token sẽ có role `ADMIN`/`ORGANIZER`.

---

### `POST /api/auth/login/checker`
- **Access**: Public (Login riêng cho Checker PWA `localhost:3001`)
- **Mô tả**: Đăng nhập dành cho role `CHECKER`.
- **Request Body**: `{ email, password }`
- **Response 200**: `{ token, user }` — Token sẽ có role `CHECKER`.

---

### `GET /api/auth/me`
- **Access**: Cần Token (mọi role)
- **Mô tả**: Lấy thông tin tài khoản hiện tại (bao gồm profile, địa chỉ).
- **Response 200**: `{ user: { id, email, role, status, profile: { fullName, phone }, addresses: [...] } }`

---

### `PUT /api/auth/me`
- **Access**: Cần Token (mọi role)
- **Mô tả**: Cập nhật thông tin cá nhân (fullName, phone, dateOfBirth).
- **Request Body**: `{ fullName, phone, dateOfBirth }`
- **Response 200**: `{ user }` đã cập nhật.

---

### `PUT /api/auth/change-password`
- **Access**: Cần Token
- **Request Body**: `{ currentPassword, newPassword }`
- **Response 200**: `{ message: "Đổi mật khẩu thành công." }`
- **Error**: `400` sai mật khẩu cũ.

---

### `POST /api/auth/logout`
- **Access**: Cần Token
- **Mô tả**: Vô hiệu hóa token ngay lập tức bằng cách thêm vào Redis blacklist (TTL = thời gian còn lại của token).
- **Response 200**: `{ message: "Đăng xuất thành công." }`

---

### `POST /api/auth/forgot-password`
- **Access**: Public
- **Mô tả**: Gửi email reset mật khẩu.
- **Request Body**: `{ email }`
- **Response 200**: `{ message: "Email đặt lại mật khẩu đã được gửi." }`

---

### `POST /api/auth/reset-password`
- **Access**: Public
- **Mô tả**: Đặt lại mật khẩu bằng token nhận từ email.
- **Request Body**: `{ token, newPassword }`
- **Response 200**: `{ message: "Mật khẩu đã được đặt lại thành công." }`

---

## 3. Concert Module — `/api/concerts`

### `GET /api/concerts`
- **Access**: Public (Cache Redis)
- **Mô tả**: Danh sách concert đang PUBLISHED, hỗ trợ tìm kiếm và phân trang.
- **Query Params**: `?page=1&limit=10&search=&genre=&status=`
- **Response 200**:
```json
{
  "concerts": [...],
  "pagination": { "total": 50, "page": 1, "limit": 10, "totalPages": 5 }
}
```

---

### `GET /api/concerts/:id`
- **Access**: Public (Cache Redis)
- **Mô tả**: Chi tiết 1 concert (thông tin, venue, artists, ticket types, zones).
- **Response 200**: `{ concert: { id, title, description, eventDate, venue, ticketTypes, artists, ... } }`

---

### `GET /api/concerts/:id/ticket-types`
- **Access**: Public
- **Mô tả**: Danh sách hạng vé của concert (tên, giá, số lượng còn lại, maxPerUser).
- **Response 200**: `{ ticketTypes: [{ id, name, price, totalQuantity, maxPerUser, zoneId }] }`

---

### `POST /api/concerts` 🛡️ ADMIN/ORGANIZER
- **Access**: Token + role `ADMIN` hoặc `ORGANIZER`
- **Mô tả**: Tạo concert mới. Mặc định `status = DRAFT`.
- **Request Body**:
```json
{
  "title": "Anh Trai Say Hi 2025",
  "description": "...",
  "venueId": "uuid-venue",
  "eventDate": "2025-12-31T19:00:00Z",
  "saleStartDate": "2025-11-01T10:00:00Z",
  "saleEndDate": "2025-12-31T18:00:00Z",
  "ticketTypes": [
    { "name": "SVIP", "price": 3000000, "totalQuantity": 200, "maxPerUser": 2, "zoneId": "Z1" },
    { "name": "VIP", "price": 1500000, "totalQuantity": 500, "maxPerUser": 4, "zoneId": "Z2" }
  ],
  "artistIds": ["uuid-artist1", "uuid-artist2"]
}
```
- **Response 201**: `{ concert }` với status `DRAFT`.
- **Side effect**: Invalidate Redis cache `concerts:list:*`.

---

### `PUT /api/concerts/:id` 🛡️ ADMIN/ORGANIZER
- **Access**: Token + ADMIN/ORGANIZER (chỉ concert do mình tạo)
- **Mô tả**: Cập nhật thông tin concert. Để đổi sang `PUBLISHED`, cập nhật `status`.
- **Request Body**: Các field cần update (partial update).
- **Side effect**: Invalidate Redis cache `concerts:detail:{id}` và `concerts:list:*`.

---

### `DELETE /api/concerts/:id` 🛡️ ADMIN/ORGANIZER
- **Access**: Token + ADMIN/ORGANIZER
- **Mô tả**: Hủy concert (Soft delete — cập nhật `status = CANCELLED`).

---

### `GET /api/concerts/:id/guests` 🛡️ ADMIN/ORGANIZER/CHECKER
- **Access**: Token + ADMIN/ORGANIZER/CHECKER
- **Mô tả**: Danh sách khách mời VIP của concert.
- **Response 200**: `{ guests: [{ id, name, isConfirmed, createdAt }] }`

---

### `POST /api/concerts/:id/guests/import` 🛡️ ADMIN/ORGANIZER
- **Access**: Token + ADMIN/ORGANIZER
- **Mô tả**: Upload file CSV danh sách khách mời VIP. Xử lý bất đồng bộ bằng BullMQ Worker.
- **Content-Type**: `multipart/form-data`
- **Form field**: `file` (file CSV)
- **Response 202**: `{ message: "File đang được xử lý trong nền." }`
- **CSV format**: Cột bắt buộc: `name`. Cột tùy chọn: `email`, `note`.

---

### `PUT /api/concerts/:id/guests/:guestId` 🛡️ ADMIN/ORGANIZER/CHECKER
- **Mô tả**: Toggle trạng thái xác nhận khách mời (`isConfirmed`).
- **Response 200**: `{ guest }` đã cập nhật.

---

### `DELETE /api/concerts/:id/guests/:guestId` 🛡️ ADMIN/ORGANIZER
- **Mô tả**: Xóa 1 khách mời khỏi danh sách.

---

## 4. Artist Module — `/api/artists`

### `GET /api/artists`
- **Access**: Public
- **Response 200**: `{ artists: [{ id, name, bio, genres }] }`

---

### `GET /api/artists/:id`
- **Access**: Public
- **Response 200**: `{ artist: { id, name, bio, genres, concerts } }`

---

### `POST /api/artists` 🛡️ ADMIN/ORGANIZER
- **Access**: Token + ADMIN/ORGANIZER
- **Request Body**: `{ name, genres }`
- **Response 201**: `{ artist }`

---

### `PUT /api/artists/:id` 🛡️ ADMIN/ORGANIZER
- **Mô tả**: Cập nhật thông tin nghệ sĩ.

---

### `POST /api/artists/:id/upload-pdf` 🛡️ ADMIN/ORGANIZER
- **Access**: Token + ADMIN/ORGANIZER
- **Mô tả**: Upload Press Kit PDF của nghệ sĩ. Worker sẽ dùng Google Gemini AI để tự động trích xuất và sinh Artist Bio.
- **Content-Type**: `multipart/form-data`
- **Form field**: `pdf` (file PDF)
- **Response 202**: `{ message: "PDF đang được xử lý bởi AI." }`
- **Luồng bất đồng bộ**:
  1. Lưu file vào `uploads/`
  2. Push job `ai-bio-queue` → BullMQ Worker
  3. Worker: `pdf-parse` → Gemini API → `UPDATE artists.bio` → `DELETE` file

---

## 5. Order Module — `/api/orders`

> ⚠️ **Đặc biệt**: `POST /api/orders` yêu cầu thêm middleware `strictOrderRateLimiter` (50 req/s IP, 5 req/10s User).

### `POST /api/orders/validate-cart`
- **Access**: Cần Token
- **Mô tả**: Kiểm tra giỏ hàng trước khi checkout (stock, user limit) — không ghi dữ liệu.
- **Request Body**: `{ concertId, items: [{ ticketTypeId, quantity }] }`
- **Response 200**: `{ valid: true, errors: [] }` hoặc `{ valid: false, errors: ["..."] }`

---

### `POST /api/orders`
- **Access**: Cần Token (+ strictOrderRateLimiter)
- **Mô tả**: Tạo đơn hàng mua vé. Sử dụng Redis Lua Script atomic để giảm tồn kho. Ghi DB qua BullMQ Worker bất đồng bộ.
- **Request Body**:
```json
{
  "concertId": "uuid-concert",
  "idempotencyKey": "550e8400-e29b-41d4-a716-446655440000",
  "items": [
    { "ticketTypeId": "uuid-ticket-type", "quantity": 2 }
  ]
}
```
- **Response 201**: `{ order: { id, status: "PENDING", totalAmount, items } }`
- **Response 200**: Nếu idempotencyKey đã tồn tại → trả về đơn cũ.
- **Errors**:

| Code | Nguyên nhân |
|---|---|
| 400 | Thiếu idempotencyKey |
| 400 | Concert chưa PUBLISHED hoặc chưa đến giờ mở bán |
| 400 | Đang có đơn PENDING chưa thanh toán |
| 400 | Hết vé (Lua -1) |
| 400 | Vượt giới hạn cá nhân (Lua -2) |
| 403 | IP bị ban |
| 429 | Rate limit user |

---

### `GET /api/orders`
- **Access**: Cần Token
- **Mô tả**: Lịch sử đơn hàng của user hiện tại (phân trang, lọc).
- **Query Params**: `?page=1&limit=10&status=PAID&fromDate=&toDate=&search=`
- **Response 200**: `{ orders: [...], pagination: { total, page, totalPages } }`

---

### `GET /api/orders/:id`
- **Access**: Cần Token (chỉ xem đơn của mình)
- **Response 200**: `{ order: { id, status, totalAmount, items, Concert, tickets } }`

---

### `POST /api/orders/:id/pay`
- **Access**: Cần Token (chủ đơn hàng)
- **Mô tả**: Kích hoạt thanh toán thông qua Circuit Breaker → Payment Gateway.
- **Request Body**: `{ paymentMethod: "MOCK" }`
- **Response 200**:
```json
{
  "payment": {
    "status": "OK",
    "provider": "MOCK",
    "paymentUrl": "http://localhost:4000/pay?orderId=..."
  }
}
```
- **Response 200 (khi Circuit OPEN)**:
```json
{
  "payment": {
    "status": "UNAVAILABLE",
    "paymentUrl": null,
    "message": "Payment gateway is unavailable..."
  }
}
```

---

### `POST /api/orders/:id/cancel`
- **Access**: Cần Token (chủ đơn hàng)
- **Mô tả**: Hủy đơn hàng đang PENDING. Khôi phục Redis stock và user limit ngay lập tức.
- **Response 200**: `{ message: "Đơn hàng đã được hủy. Giới hạn mua vé đã được hoàn lại." }`
- **Side effect**: `Redis INCRBY stock`, `DECRBY user_limit`, `deleteCache(concert:detail:{id})`.

---

## 6. Ticket Module — `/api/tickets`

### `GET /api/tickets`
- **Access**: Cần Token
- **Mô tả**: Danh sách vé của user hiện tại.
- **Response 200**: `{ tickets: [{ id, qrCode, status, ticketType, concert }] }`

---

### `GET /api/tickets/grouped`
- **Access**: Cần Token
- **Mô tả**: Danh sách vé nhóm theo concert (tiện cho trang "Vé của tôi").
- **Response 200**: `{ grouped: [{ concert: {...}, tickets: [...] }] }`

---

### `GET /api/tickets/:id`
- **Access**: Cần Token (chỉ xem vé của mình)
- **Mô tả**: Chi tiết 1 vé + QR Code.
- **Response 200**: `{ ticket: { id, qrCode, status, checkedInAt, order, ticketType } }`

---

### `POST /api/tickets/generate`
- **Access**: Cần Token
- **Mô tả**: Yêu cầu sinh vé cho đơn hàng đã thanh toán (on-demand).
- **Request Body**: `{ orderId }`
- **Response 200**: `{ tickets: [...] }`

---

## 7. Check-in Module — `/api/checkin` 🔍 CHECKER/ADMIN

### `GET /api/checkin/events`
- **Access**: Token + CHECKER/ADMIN
- **Mô tả**: Danh sách sự kiện mà Checker được phân công soát vé.
- **Response 200**: `{ events: [{ id, title, eventDate, venue }] }`

---

### `GET /api/checkin/offline-bundle/:concertId`
- **Access**: Token + CHECKER/ADMIN
- **Mô tả**: Tải toàn bộ dữ liệu vé của concert để lưu vào IndexedDB (offline mode).
- **Response 200**: `{ tickets: [{ id, qrCode, userName, ticketType, status }] }` (có thể vài ngàn records)

---

### `GET /api/checkin/recent`
- **Access**: Token + CHECKER/ADMIN
- **Mô tả**: 50 lượt quét vé gần nhất của checker hiện tại (theo thời gian thực).
- **Response 200**: `{ scans: [{ ticketId, qrCode, checkedAt, status }] }`

---

### `POST /api/checkin/verify`
- **Access**: Token + CHECKER/ADMIN
- **Mô tả**: Xác thực và check-in vé theo QR Code (online mode). Phát Socket.IO event real-time.
- **Request Body**: `{ qrCode, guestId?, deviceId? }`
- **Response 200**: `{ result: "success", ticket: { id, status: "CHECKED_IN", checkedInAt } }`
- **Response 409**: Vé đã được sử dụng trước đó.
- **Response 404**: Mã QR không tồn tại.

---

### `POST /api/checkin/sync`
- **Access**: Token + CHECKER/ADMIN
- **Mô tả**: Đồng bộ hàng loạt dữ liệu check-in offline từ PWA (IndexedDB) lên server.
- **Request Body**:
```json
{
  "records": [
    {
      "ticketId": "uuid-ticket",
      "qrCode": "TBX-xxx",
      "scannedAt": "2026-07-12T19:30:00Z",
      "deviceId": "device-001"
    }
  ]
}
```
- **Response 200**:
```json
{
  "success": 48,
  "conflict": 2,
  "failed": 0,
  "results": [
    { "ticketId": "...", "result": "success" },
    { "ticketId": "...", "result": "conflict", "message": "Vé đã được quét từ thiết bị khác" }
  ]
}
```

---

### `GET /api/checkin/stats/:concertId`
- **Access**: Token + CHECKER/ADMIN
- **Mô tả**: Thống kê check-in theo concert (số vé tổng, đã vào, theo khu vực).
- **Response 200**:
```json
{
  "total": 1250,
  "checkedIn": 820,
  "rate": "65.6%",
  "byZone": [
    { "zone": "SVIP", "total": 200, "checkedIn": 198 },
    { "zone": "VIP", "total": 500, "checkedIn": 400 }
  ]
}
```

---

## 8. Payment Module — `/api/payments` (System Internal)

### `POST /api/payments/webhook`
- **Access**: Public (Server-to-Server từ Payment Gateway)
- **Mô tả**: Nhận IPN (Instant Payment Notification) từ cổng thanh toán. Cập nhật `orders.status = SUCCESS` và tạo record `transactions`.
- **Request Body**: Payload từ gateway (dạng JSON, tùy provider).
- **Side effect**: Update orders, INSERT transactions, push email job vào BullMQ.

---

### `POST /api/payments/trigger-link`
- **Access**: Public (Dùng cho Mock Gateway callback)
- **Mô tả**: Trigger tạo payment link thủ công (debug/test).

---

### `POST /api/payments/mark-validating/:id`
- **Access**: Internal
- **Mô tả**: Đổi trạng thái Order sang `VALIDATING` (đang chờ xác nhận từ gateway).

---

### `POST /api/payments/validate-return`
- **Access**: Public
- **Mô tả**: Xử lý return URL sau khi user thanh toán xong trên trang gateway.

---

## 9. Admin Module — `/api/admin` 🛡️ ADMIN/ORGANIZER

### `GET /api/admin/dashboard`
- **Access**: ADMIN / ORGANIZER
- **Mô tả**: Tổng quan hệ thống: tổng doanh thu, vé bán, user mới, concert đang chạy.
- **Response 200**:
```json
{
  "totalRevenue": 1500000000,
  "totalTicketsSold": 2500,
  "totalUsers": 1200,
  "publishedConcerts": 4,
  "recentOrders": [...]
}
```

---

### `GET /api/admin/concerts/:id/revenue`
- **Access**: ADMIN / ORGANIZER
- **Mô tả**: Doanh thu chi tiết theo concert, bóc tách theo hạng vé.

---

### `GET /api/admin/revenue-timeline`
- **Access**: ADMIN / ORGANIZER
- **Mô tả**: Timeline doanh thu theo ngày/tuần/tháng (dùng cho biểu đồ).

---

### `GET /api/admin/concerts/pending`
- **Access**: ADMIN only
- **Mô tả**: Danh sách concert đang chờ duyệt (DRAFT, cần approve trước khi PUBLISHED).

---

### `PATCH /api/admin/concerts/:id/approval`
- **Access**: ADMIN only
- **Mô tả**: Duyệt hoặc từ chối concert. Body: `{ status: "PUBLISHED" | "REJECTED" }`

---

### `GET /api/admin/users`
- **Access**: ADMIN only
- **Mô tả**: Danh sách tài khoản, hỗ trợ lọc theo role, status.
- **Query Params**: `?role=AUDIENCE&status=ACTIVE&page=1&limit=20`

---

### `POST /api/admin/users`
- **Access**: ADMIN only
- **Mô tả**: Tạo tài khoản mới (dùng để tạo account CHECKER, ORGANIZER).

---

### `PATCH /api/admin/users/:id/status`
- **Access**: ADMIN only
- **Mô tả**: Kích hoạt / Khóa tài khoản. Body: `{ status: "ACTIVE" | "BANNED" }`

---

### `PUT /api/admin/users/:id/role`
- **Access**: ADMIN only
- **Mô tả**: Thay đổi role của user. Body: `{ role: "AUDIENCE" | "CHECKER" | "ORGANIZER" | "ADMIN" }`

---

### `DELETE /api/admin/users/:id`
- **Access**: ADMIN only
- **Mô tả**: Xóa tài khoản khỏi hệ thống (hard delete).

---

### `GET /api/admin/orders`
- **Access**: ADMIN / ORGANIZER
- **Mô tả**: Tất cả đơn hàng trong hệ thống, hỗ trợ lọc đầy đủ.
- **Query Params**: `?status=PAID&concertId=&fromDate=&toDate=&page=1&limit=20`

---

### `GET /api/admin/checkers`
- **Access**: ADMIN only
- **Mô tả**: Danh sách tài khoản Checker.

---

### `POST /api/admin/checkers/:id/assign-concerts`
- **Access**: ADMIN only
- **Mô tả**: Phân công Checker soát vé cho một hoặc nhiều concert.
- **Request Body**: `{ concertIds: ["uuid1", "uuid2"] }`

---

### `DELETE /api/admin/checkers/:id/concerts/:concertId`
- **Access**: ADMIN only
- **Mô tả**: Hủy phân công Checker khỏi concert.

---

## 10. Organizer Module — `/api/organizer`

### `GET /api/organizer/dashboard`
- **Access**: ORGANIZER / ADMIN
- **Mô tả**: Dashboard riêng của Organizer — chỉ thấy dữ liệu concert do mình tạo.

---

### `GET /api/organizer/events`
- **Access**: ORGANIZER / ADMIN
- **Mô tả**: Danh sách sự kiện của Organizer hiện tại kèm thống kê bán vé.

---

## 11. Review Module — `/api/reviews`

### `GET /api/reviews/organizers/:organizerId`
- **Access**: Public
- **Mô tả**: Danh sách đánh giá của khán giả về ban tổ chức.

---

### `POST /api/reviews`
- **Access**: Token + role `AUDIENCE`
- **Mô tả**: Gửi đánh giá về ban tổ chức sau khi tham dự sự kiện.
- **Request Body**: `{ organizerId, rating, comment }`

---

## 12. Real-time (Socket.IO)

> **URL kết nối**: `ws://localhost:5000`

![API Real-time](specs/image/api_2.png)

```mermaid
sequenceDiagram
    participant Client
    participant SocketIO as "Socket.IO Server"

    Client->>SocketIO: connect()
    Client->>SocketIO: emit('subscribeConcert', concertId)
    SocketIO->>Client: join room `concert:{concertId}`

    Note over SocketIO: Khi có đơn hàng mới / hủy
    SocketIO-->>Client: emit('ticketUpdate', { concertId, remaining })

    Client->>SocketIO: emit('join_ticket_room', { ticketId })
    Note over SocketIO: Khi check-in thành công
    SocketIO-->>Client: emit('checkin_confirmed', { ticketId })
```

| Event (Client → Server) | Mô tả |
|---|---|
| `subscribeConcert(concertId)` | Đăng ký nhận cập nhật số vé còn lại của concert |
| `join_ticket_room({ ticketId })` | Đăng ký nhận thông báo check-in cho 1 vé |
| `leave_ticket_room({ ticketId })` | Hủy đăng ký |

| Event (Server → Client) | Trigger |
|---|---|
| `ticketUpdate` | Khi đơn hàng được tạo, hủy, hoặc thanh toán thành công |
| `checkin_confirmed` | Khi vé được check-in qua `POST /api/checkin/verify` |
