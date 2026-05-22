# Đặc tả: Xem Danh Sách & Mua Vé Concert

## 1. Mô tả

Tính năng cốt lõi của TicketBox: cho phép Khán giả xem thông tin concert, chọn loại vé (GA, VIP, SVIP, CAT1, CAT2), thanh toán và nhận e-ticket dưới dạng mã QR. Hệ thống đảm bảo không có hai khán giả nào cùng nhận vé cuối cùng, kể cả khi hàng nghìn người mua đồng thời.

---

## 2. Luồng xem danh sách & chi tiết concert

### Xem danh sách concert
1. Khán giả truy cập trang chủ hoặc gửi `GET /api/concerts?page=1&search=`.
2. API kiểm tra Redis cache (`concerts:list`).
   - **Cache HIT** → trả về dữ liệu cache ngay (TTL 5 phút).
   - **Cache MISS** → query PostgreSQL → lưu vào Redis (TTL 5 phút) → trả về.
3. Hiển thị danh sách concert PUBLISHED với ảnh bìa, nghệ sĩ, địa điểm, ngày.

### Xem chi tiết concert
1. Khán giả click vào concert, gửi `GET /api/concerts/:id`.
2. API kiểm tra Redis cache (`concerts:detail:{id}`).
3. Trả về thông tin đầy đủ bao gồm: mô tả, AI bio nghệ sĩ, sơ đồ chỗ ngồi SVG, danh sách loại vé và số lượng còn lại real-time.
4. Frontend kết nối Socket.IO để nhận cập nhật số vé còn lại real-time.

```mermaid
sequenceDiagram
    participant Client
    participant API
    participant Redis
    participant DB

    Client->>API: GET /api/concerts/:id
    API->>Redis: GET concerts:detail:{id}
    alt Cache HIT
        Redis-->>API: Cached data
        API-->>Client: 200 OK (cached)
    else Cache MISS
        Redis-->>API: null
        API->>DB: SELECT concert + ticket_types
        DB-->>API: Concert data
        API->>Redis: SET concerts:detail:{id} TTL=300s
        API-->>Client: 200 OK (fresh)
    end
```

---

## 3. Luồng mua vé (Purchase Flow)

```mermaid
sequenceDiagram
    participant Khán giả (Client)
    participant API
    participant Redis
    participant DB
    participant Payment Gateway
    participant BullMQ Worker

    Khán giả (Client)->>Khán giả (Client): Sinh Idempotency-Key (UUID v4)
    Khán giả (Client)->>API: POST /api/orders {concertId, items, idempotencyKey}
    API->>Redis: GET idempotency:order:{key}
    alt Key đã tồn tại (trùng lặp)
        Redis-->>API: Existing response
        API-->>Khán giả (Client): 200 OK (trả kết quả cũ)
    else Key mới
        API->>Redis: SET idempotency:order:{key} = PROCESSING (NX, TTL 24h)
        API->>Redis: DECRBY tickets:inventory:{concertId}:{ttId} {quantity}
        alt Kho vé âm (Hết vé)
            API->>Redis: INCRBY (rollback kho)
            API-->>Khán giả (Client): 400 Sold Out
        else Còn vé
            API->>DB: BEGIN TRANSACTION
            API->>DB: Kiểm tra per-user limit (COUNT orders của user)
            alt Vượt giới hạn
                API->>Redis: INCRBY (rollback kho)
                API-->>Khán giả (Client): 400 Exceeded limit
            else Hợp lệ
                API->>DB: INSERT Order (PENDING) + OrderItems
                API->>DB: COMMIT
                API->>BullMQ: Enqueue order-expiry job (delay 10 phút)
                API->>Redis: SET idempotency:order:{key} = COMPLETED
                API-->>Khán giả (Client): 201 Created {order, paymentUrl}
                Khán giả (Client)->>Payment Gateway: Redirect thanh toán
                Payment Gateway-->>API: Webhook IPN (PAID/FAILED)
                alt PAID
                    API->>DB: UPDATE order status=PAID
                    API->>DB: INSERT Tickets (1 ticket / vé)
                    API->>BullMQ: Enqueue email-notification job
                    API->>Redis: DEL tickets:remaining:{concertId}
                    API->>API: Socket.IO emit ticketUpdate
                    API-->>Khán giả (Client): E-ticket (QR Code)
                else FAILED
                    API->>DB: UPDATE order status=FAILED
                    API->>Redis: INCRBY (hoàn lại kho)
                    API-->>Khán giả (Client): 402 Payment Failed
                end
            end
        end
    end
```

### Bước xử lý chi tiết
1. **Client** sinh UUID v4 làm Idempotency-Key và chọn loại vé, số lượng.
2. **API** kiểm tra idempotency key trong Redis → trả về kết quả cũ nếu trùng.
3. **Redis atomic decrement** (`DECRBY`) giảm số vé trong kho tạm thời.
4. Kiểm tra per-user limit qua DB query (tổng vé của user trong các order PAID + PENDING).
5. Tạo Order `PENDING` trong PostgreSQL trong một transaction.
6. Enqueue BullMQ job sẽ hủy đơn sau **10 phút** nếu chưa thanh toán.
7. Webhook từ Payment Gateway kích hoạt xác nhận thanh toán.
8. Khi PAID: tạo Ticket records, sinh QR code, gửi email qua BullMQ.

---

## 4. Kịch bản lỗi

| Kịch bản | Xử lý |
|:--|:--|
| Hết vé (`remainingQuantity = 0`) | Redis `DECRBY` trả về âm → rollback `INCRBY` → 400 "Vé đã bán hết" |
| Vượt giới hạn per-user | Query DB tổng vé đã mua → 400 "Bạn đã mua tối đa X vé" |
| Idempotency key trùng (đang xử lý) | Redis có key = PROCESSING → 409 Conflict |
| Idempotency key trùng (đã hoàn thành) | Redis có key = COMPLETED → 200 trả kết quả cũ |
| Thanh toán timeout (>10 phút) | BullMQ expiry job: ORDER → EXPIRED, INCRBY kho Redis |
| Cổng thanh toán sập | Circuit Breaker OPEN → 503 "Thanh toán tạm thời không khả dụng" |
| DB transaction lỗi | Rollback, INCRBY kho Redis, xóa idempotency key |

---

## 5. Ràng buộc

- **Giới hạn per-user**: Áp dụng trên tổng các order PAID + PENDING (không chỉ order đã hoàn thành).
- **Thời gian giữ vé**: Tối đa 10 phút trong trạng thái PENDING.
- **Atomic stock**: Redis `DECRBY` phải được thực hiện **trước** khi tạo order trong DB để tránh over-selling.
- **TTL cache**: Danh sách concert 5 phút, số vé còn lại 10 giây hoặc invalidate ngay khi có giao dịch.
- **Mỗi ticket type** trong đơn hàng có price được snapshot tại thời điểm mua (unit_price trong OrderItem).

---

## 6. Tiêu chí chấp nhận

- [ ] Mua vé thành công → nhận e-ticket với QR code hợp lệ.
- [ ] Hai request mua cùng idempotency key đồng thời → chỉ 1 order được tạo.
- [ ] Mua vượt giới hạn per-user → bị từ chối với thông báo rõ ràng.
- [ ] Order PENDING quá 10 phút → tự hủy và số vé được hoàn lại kho.
- [ ] Số vé còn lại cập nhật real-time trên Frontend qua Socket.IO khi có giao dịch.
- [ ] Khi cổng thanh toán lỗi → trang xem concert vẫn hoạt động bình thường.
