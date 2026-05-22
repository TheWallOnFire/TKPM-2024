# Đặc tả: Hệ Thống Thông Báo (Notification)

## 1. Mô tả

Hệ thống thông báo đa kênh của TicketBox, chịu trách nhiệm gửi xác nhận mua vé, nhắc nhở trước concert và cập nhật trạng thái đến khán giả. Hệ thống được thiết kế theo dạng **Plugin Architecture** — dễ bổ sung kênh mới (Zalo OA, SMS) mà không thay đổi luồng nghiệp vụ chính.

---

## 2. Kiến trúc thông báo

```mermaid
flowchart LR
    subgraph "Trigger Events"
        E1[Mua vé thành công\nOrder PAID]
        E2[Concert reminder\n24h trước sự kiện]
        E3[Order hết hạn\nOrder EXPIRED]
    end

    subgraph "BullMQ Queue"
        Q[email-queue]
    end

    subgraph "Worker"
        W[Notification Worker]
        CH_EMAIL[Email Channel\nSMTP]
        CH_INAPP[In-App Channel\nDB + Socket.IO]
    end

    E1 -->|Enqueue job| Q
    E2 -->|Repeatable job\n0 0 * * *| Q
    E3 -->|Enqueue job| Q

    Q --> W
    W --> CH_EMAIL
    W --> CH_INAPP
```

### Các loại thông báo

| Loại | Trigger | Kênh | Nội dung |
|:--|:--|:--|:--|
| `TICKET_CONFIRMED` | Order → PAID | Email + In-App | Xác nhận + đính kèm QR e-ticket |
| `CONCERT_REMINDER` | 24h trước eventDate | Email + In-App | Nhắc nhở kèm thông tin địa điểm |
| `ORDER_EXPIRED` | Order → EXPIRED | In-App | Thông báo đơn hàng bị hủy do quá hạn |

---

## 3. Luồng xử lý

### Gửi thông báo xác nhận mua vé
1. Payment webhook xác nhận `PAID` → API enqueue job vào BullMQ `email-queue`.
2. Job chứa: `{ userId, orderId, type: 'TICKET_CONFIRMED', tickets: [{qrCode, ...}] }`.
3. Worker nhận job:
   a. Tạo bản ghi `Notification` trong DB (status=PENDING).
   b. Gọi **Email Channel**: Render template HTML → gửi qua SMTP.
   c. Gọi **In-App Channel**: Cập nhật DB (status=SENT) → emit Socket.IO event đến user.
4. Khi gửi thành công: Update `Notification.status = SENT`, `sent_at = NOW()`.

### Nhắc nhở trước concert 24h (Repeatable Job)
1. BullMQ Repeatable Job chạy lúc `0 0 * * *` (nửa đêm hàng ngày).
2. Query DB: Tìm tất cả concert có `event_date` trong khoảng 24h tới.
3. Với mỗi concert: lấy danh sách users có ticket VALID → enqueue `CONCERT_REMINDER` job.

---

## 4. Plugin Channel Architecture

Mỗi kênh thông báo là một module độc lập:

```
workers/
  notifications/
    email.channel.js     → SMTP sender
    inapp.channel.js     → DB + Socket.IO
    [future] zalo.channel.js  → Zalo OA API
    [future] sms.channel.js   → SMS gateway
```

Để bổ sung kênh mới: tạo file `*.channel.js` mới, implement interface `{ send(notification) }` và đăng ký trong `NotificationService`. **Không cần thay đổi bất kỳ luồng nghiệp vụ nào.**

---

## 5. Kịch bản lỗi

| Kịch bản | Xử lý |
|:--|:--|
| SMTP server không phản hồi | BullMQ retry tối đa 3 lần, mỗi lần delay 2 phút |
| Email address không hợp lệ | Log lỗi, đánh dấu `Notification.status = FAILED`, không retry |
| Socket.IO user offline | In-App notification vẫn được lưu DB → user thấy khi online lại |
| Job Worker crash | BullMQ tự restart job (at-least-once delivery) |

---

## 6. Ràng buộc

- **Extensibility**: Thêm kênh mới không yêu cầu thay đổi code của Order hay Payment module.
- **At-least-once delivery**: Email có thể gửi hơn 1 lần khi retry, cần template idempotent.
- **Soft failure**: Lỗi gửi thông báo không được làm rollback giao dịch mua vé.
- **Trạng thái**: `PENDING → SENT | FAILED`.

---

## 7. Tiêu chí chấp nhận

- [ ] Sau khi thanh toán thành công → user nhận thông báo in-app trong vài giây.
- [ ] Email confirmation chứa đúng thông tin đơn hàng và QR e-ticket.
- [ ] 24h trước concert → tất cả user có vé VALID nhận reminder.
- [ ] Thông báo in-app: user đọc rồi → đánh dấu đã đọc (`PUT /api/notifications/:id/read`).
- [ ] Lỗi SMTP → không làm hỏng luồng mua vé, chỉ ghi log và retry.
