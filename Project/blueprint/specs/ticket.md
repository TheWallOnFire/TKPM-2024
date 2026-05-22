# Đặc tả: E-Ticket, Mã QR & Vòng Đời Vé

## 1. Mô tả

Mỗi vé điện tử (e-ticket) trong TicketBox là một bản ghi `Ticket` trong database, gắn với một mã QR duy nhất (`qr_code`). Vé có vòng đời từ `VALID` → `USED` (sau khi soát vé) hoặc `CANCELLED` (khi đơn hàng bị hủy). Mã QR là phương tiện duy nhất để xác minh vé tại cổng.

---

## 2. Vòng đời vé

```mermaid
stateDiagram-v2
    [*] --> VALID : Order PAID\nTicket được tạo
    VALID --> USED : Soát vé thành công\n(quét QR tại cổng)
    VALID --> CANCELLED : Order bị hủy/expired
    USED --> [*]
    CANCELLED --> [*]
```

### Điều kiện chuyển trạng thái

| Chuyển | Điều kiện | Thực hiện bởi |
|:--|:--|:--|
| `→ VALID` | Order webhook IPN nhận PAID | Payment Webhook Handler |
| `VALID → USED` | QR hợp lệ, chưa dùng, được quét bởi CHECKER | Checkin Controller |
| `VALID → CANCELLED` | Order EXPIRED hoặc FAILED | BullMQ Expiry Worker |

---

## 3. Sinh và cấu trúc mã QR

### Sinh QR Code
1. Khi Payment Webhook xác nhận `PAID`:
   - Với mỗi vé trong order (quantity × ticket_type):
   - Sinh chuỗi `qr_code` = `TBKV-{ticketTypeZone}-{UUID v4}` (ví dụ: `TBKV-SVIP-550e8400-...`).
   - Insert record `Ticket { orderId, ticketTypeId, userId, qrCode, status: VALID }`.
2. QR Code được render thành hình ảnh PNG base64 khi user gọi `GET /api/tickets/:id`.

### Nội dung mã QR (payload)
```
TBKV-{ZONE}-{UUID}
```
- Ngắn gọn để đọc nhanh bằng scanner.
- Không chứa thông tin nhạy cảm (tên user, giá vé).
- Unique đảm bảo bởi UUID v4.

---

## 4. Luồng xem và sử dụng e-ticket

```mermaid
sequenceDiagram
    participant Khán giả
    participant Web App
    participant API
    participant DB

    Khán giả->>Web App: Vào trang "Vé của tôi"
    Web App->>API: GET /api/tickets (JWT required)
    API->>DB: SELECT tickets WHERE userId = me
    DB-->>API: List of tickets
    API-->>Web App: Danh sách vé + thông tin concert

    Khán giả->>Web App: Click xem chi tiết vé
    Web App->>API: GET /api/tickets/:id (JWT required)
    API->>DB: SELECT ticket WHERE id AND userId = me
    DB-->>API: Ticket data
    API-->>Web App: {ticket, qrCodeDataUrl}
    Web App->>Khán giả: Hiển thị QR Code to màn hình
```

---

## 5. Bảo mật vé

- **Phân quyền sở hữu**: `GET /api/tickets/:id` chỉ trả vé khi `ticket.userId == req.user.id`. Truy cập vé của người khác → `404 Not Found` (không tiết lộ tồn tại).
- **QR không chứa thông tin nhạy cảm**: Chỉ là mã định danh, không decode được thông tin cá nhân.
- **Trạng thái realtime**: Trước khi render QR, API check trạng thái hiện tại của vé (tránh hiển thị vé đã CANCELLED).

---

## 6. Kịch bản lỗi

| Kịch bản | Xử lý |
|:--|:--|
| Xem vé không thuộc về mình | 404 Not Found |
| Order PAID nhưng ticket chưa được tạo (race condition) | Webhook handler dùng DB transaction, bảo đảm atomicity |
| QR bị chụp màn hình và dùng lại | Trạng thái `USED` chặn quét lần 2 → 409 Conflict |
| Ticket CANCELLED nhưng user cố xem | 200 OK với `status: CANCELLED`, disable QR render |

---

## 7. Ràng buộc

- **Uniqueness**: `qr_code` có UNIQUE constraint trong DB.
- **Immutable QR**: Một khi đã sinh, QR code không thay đổi trong suốt vòng đời vé.
- **Không transfer**: Vé không thể chuyển nhượng (userId gắn cố định khi tạo).
- **Hiển thị**: QR được render dưới dạng base64 data URL, không lưu file trên disk.

---

## 8. Tiêu chí chấp nhận

- [ ] Sau khi thanh toán thành công → vé xuất hiện trong `GET /api/tickets`.
- [ ] Mỗi vé có QR code riêng biệt, unique.
- [ ] Quét QR hợp lệ → vé chuyển sang `USED`, không thể quét lại.
- [ ] Truy cập vé của người khác → nhận 404.
- [ ] Vé hiển thị đúng thông tin: tên concert, loại vé, ngày, địa điểm, trạng thái.
