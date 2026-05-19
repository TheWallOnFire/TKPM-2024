# TicketBox — Phân tích Chuyên sâu Hướng giải quyết các Bài toán Kỹ thuật

Tài liệu này phân tích chi tiết và sâu sắc các hướng giải quyết kỹ thuật cho các vấn đề cốt lõi của TicketBox, đưa ra các kịch bản thiết kế, thuật toán và so sánh các phương án thực thi thực tế trong môi trường sản xuất (production).

---

## 1. Tranh chấp vé & Giới hạn vé Per-User dưới Tải cao

### Bài toán
- **Tranh chấp vé**: Chỉ có 200 vé SVIP nhưng có hàng chục nghìn người nhấn mua cùng lúc. Hệ thống phải đảm bảo không xảy ra hiện tượng **Over-selling** (bán quá số lượng).
- **Giới hạn per-user**: Mỗi tài khoản chỉ được mua tối đa $N$ vé cho mỗi loại vé (ví dụ: tối đa 2 vé SVIP). Phải đảm bảo quy tắc này đúng tuyệt đối ngay cả khi user gửi hàng loạt request đồng thời bằng script/bot (race condition).

### So sánh các giải pháp tranh chấp vé

| Giải pháp | Cơ chế hoạt động | Ưu điểm | Nhược điểm | Đánh giá độ phù hợp |
|:---|:---|:---|:---|:---|
| **Optimistic Locking (Version/Timestamp)** | Sử dụng mệnh đề `WHERE version = current_version` khi update. Nếu thất bại, tiến hành retry. | Không khóa DB, throughput cao khi độ tranh chấp thấp. | Xảy ra **Retry Storm** khi tranh chấp cực cao (200 vé vs 80.000 users), làm nghẽn DB và lãng phí CPU tài nguyên. | ❌ Không phù hợp |
| **Pessimistic Locking (SELECT FOR UPDATE)** | Khóa dòng dữ liệu trong DB khi bắt đầu giao dịch thanh toán. | Đảm bảo tính nhất quán tuyệt đối ở tầng database. Dễ implement bằng ORM. | Khóa dòng làm giảm throughput đáng kể, dễ gây nghẽn kết nối (connection pool exhaustion) nếu giao dịch kéo dài (như chờ cổng thanh toán). | ⚠️ Phù hợp làm phương án backup/cuối cùng ở tầng DB |
| **Redis Pre-decrement (Khuyên dùng)** | Lưu số lượng vé trong Redis. Dùng lệnh `DECRBY` (atomic) để trừ vé trước khi tạo order trong DB. | Throughput cực lớn (hàng chục nghìn req/s), giải phóng tải cho Database chính. | Đòi hỏi cơ chế đồng bộ (sync) ngược lại DB và xử lý hồi vé (rollback) nếu thanh toán thất bại. | ⭐ **Lựa chọn tối ưu** |

---

### Kiến trúc Đề xuất: Redis Inventory Control + DB Double-Check

#### Bước 1: Khởi tạo dữ liệu trên Redis
Khi concert được xuất bản hoặc trước giờ mở bán, số lượng vé của từng loại được đồng bộ lên Redis:
- Key: `tickets:inventory:{ticket_type_id}` (Kiểu dữ liệu: `String` chứa số lượng vé còn lại).
- Key: `tickets:user_purchased:{ticket_type_id}:{user_id}` (Kiểu dữ liệu: `String` chứa số vé user đã mua thành công + đang chờ thanh toán).

#### Bước 2: Luồng xử lý Mua vé (Atomic Check-and-Reserve)
Để tránh race condition khi kiểm tra giới hạn per-user và số lượng vé còn lại, ta sử dụng **Redis Lua Script** để thực hiện các thao tác kiểm tra và giảm số lượng một cách nguyên tử (atomic):

```lua
local inventory_key = KEYS[1]
local user_limit_key = KEYS[2]
local quantity = tonumber(ARGV[1])
local max_per_user = tonumber(ARGV[2])

-- 1. Kiểm tra số lượng vé còn lại trong kho
local current_inventory = tonumber(redis.call('get', inventory_key) or "0")
if current_inventory < quantity then
    return -1 -- Mã lỗi: Hết vé
end

-- 2. Kiểm tra giới hạn mua của User
local user_purchased = tonumber(redis.call('get', user_limit_key) or "0")
if (user_purchased + quantity) > max_per_user then
    return -2 -- Mã lỗi: Vượt quá giới hạn per-user
end

-- 3. Thực hiện giữ vé tạm thời (Reserve)
redis.call('decrby', inventory_key, quantity)
redis.call('incrby', user_limit_key, quantity)

return 1 -- Thành công
```

#### Bước 3: Xử lý ở Backend & Database sau khi giữ vé thành công trên Redis
1. Gửi message vào queue tạo Order ở trạng thái `PENDING`.
2. Thiết lập TTL (ví dụ: 10 phút) cho giao dịch thanh toán.
3. Nếu user thanh toán thành công: chuyển trạng thái Order thành `PAID`, xác nhận vé chính thức trong DB.
4. Nếu hết thời gian thanh toán (Timeout) hoặc user hủy thanh toán:
   - Chạy Lua script để **hoàn vé** lại Redis inventory:
     - Tăng `tickets:inventory:{ticket_type_id}` thêm số lượng vé đã hủy.
     - Giảm `tickets:user_purchased:{ticket_type_id}:{user_id}` tương ứng.
   - Cập nhật Order trong DB thành `EXPIRED` hoặc `CANCELLED`.

---

## 2. Soát vé Offline & Cơ chế Đồng bộ, Giải quyết Xung đột

### Bài toán
- Tại sân vận động, kết nối mạng chập chờn hoặc mất hoàn toàn.
- Thiết bị kiểm soát quét vé ngoại tuyến (offline) ghi nhận lượt vào.
- Làm thế nào để đồng bộ dữ liệu khi có mạng lại mà **không cho phép một vé quét 2 lần** ở 2 cổng khác nhau (double check-in).

### Giải pháp kỹ thuật chuyên sâu

```mermaid
flowchart TD
    A[Quét QR Code của Vé] --> B{Có mạng không?}
    B -- Có --> C[Gửi API trực tiếp check-in lên Server]
    B -- Không --> D[Đọc dữ liệu vé offline trong IndexedDB]
    D --> E{Vé có hợp lệ & chưa dùng?}
    E -- Có --> F[Đánh dấu vé đã quét trong IndexedDB]
    F --> G[Lưu lịch sử quét vào Outbox Queue trong IndexedDB]
    G --> H[Hiển thị thông báo vào cổng thành công]
    E -- Không --> I[Từ chối vé & báo lỗi]
    
    J[Kết nối Internet được khôi phục] --> K[Service Worker kích hoạt background sync]
    K --> L[Đọc Outbox Queue từ IndexedDB]
    L --> M[Gửi các bản ghi check-in lên Server theo lô - Batch]
    M --> N{Server kiểm tra trùng lặp?}
    N -- Trùng lặp/Vé đã dùng trước đó --> O[Ghi nhận log xung đột - Conflict Alert]
    N -- Hợp lệ --> P[Cập nhật trạng thái vé thành USED trong DB]
```

### Cơ chế kỹ thuật cụ thể

#### 1. Lưu trữ ở Client (PWA)
- **IndexedDB**: Lưu danh sách toàn bộ mã vé hợp lệ dạng bảng băm (hash table) gọn nhẹ: `{ ticket_id, qr_hash, status: 'VALID'|'USED', checked_in_at: timestamp }`.
- **Outbox Queue**: Lưu trữ các hành động check-in offline chưa đồng bộ: `{ sync_id, ticket_id, checked_in_at, checker_id, device_id }`.

#### 2. Chiến lược giải quyết xung đột (Conflict Resolution) tại Server
Khi Server nhận được danh sách đồng bộ từ các thiết bị soát vé, Server thực hiện kiểm tra trong DB chính:
- **Kịch bản 1: Vé chưa từng được sử dụng trên Server.**
  - **Xử lý**: Đánh dấu vé thành `USED`, lưu thời gian check-in trùng khớp với thời điểm quét offline thực tế của client.
- **Kịch bản 2: Vé đã được ghi nhận check-in trực tuyến trước thời điểm check-in offline.**
  - **Xử lý**: Đây là hành vi gian lận (1 vé được photocopy/chia sẻ để dùng 2 nơi). Ghi nhận log xung đột, phát cảnh báo hệ thống (Conflict Alert) kèm ID của nhân viên soát vé và ID thiết bị đã quét offline để ban tổ chức kiểm tra thực địa.
- **Kịch bản 3: Hai bản ghi offline của cùng một vé gửi lên cùng lúc từ 2 máy khác nhau.**
  - **Xử lý**: Ưu tiên bản ghi có `checked_in_at` (thời điểm quét) sớm hơn. Bản ghi muộn hơn sẽ bị đánh dấu là lỗi xung đột (Conflict).

---

## 3. Luồng Thanh toán & Chống Trừ Tiền Hai Lần (Idempotency)

### Bài toán
- Người dùng bấm nút "Thanh toán" liên tiếp do mạng chậm.
- Connection timeout xảy ra giữa API Server và cổng thanh toán VNPAY/MoMo.
- Cần cơ chế đảm bảo một giao dịch chỉ được tạo và thanh toán đúng một lần trên hệ thống.

### Giải pháp: Token-based Idempotency & Database State Machine

#### 1. Cơ chế sinh Idempotency Key
- Khi người dùng mở trang checkout hoặc xác nhận đơn hàng, client gọi API sinh token hoặc tự sinh một `Idempotency-Key` (UUIDv4).
- Key này được đính kèm vào HTTP Header `Idempotency-Key: <UUID>` trong tất cả các request gửi đến API tạo order.

#### 2. Lưu trữ trạng thái giao dịch trên Redis
Sử dụng Redis làm phân vùng lưu trữ tạm thời với TTL = 24 giờ:
- Khi request gửi lên, API Server kiểm tra xem key `idempotency:{key}` đã tồn tại chưa:
  1. **Nếu chưa tồn tại**: Ghi nhận Key với trạng thái `PROCESSING`.
  2. **Nếu đã tồn tại với trạng thái `PROCESSING`**: Trả về lỗi `409 Conflict` (Giao dịch đang được xử lý, vui lòng không gửi lại).
  3. **Nếu đã tồn tại với trạng thái `COMPLETED`**: Trả về response đã cache trước đó mà không thực hiện lại logic nghiệp vụ.

#### 3. State Machine của Đơn hàng (Order State)

```mermaid
stateDiagram-v2
    [*] --> PENDING : Khởi tạo Order & Lấy Link Thanh toán
    PENDING --> PAID : Khách thanh toán thành công (nhận Webhook IPN)
    PENDING --> FAILED : Khách thanh toán thất bại
    PENDING --> EXPIRED : Hết hạn thanh toán (sau 10 phút)
    PAID --> CANCELLED : Ban tổ chức hủy Concert & hoàn tiền
```

- **Xử lý Timeout**: Hệ thống chạy một worker ngầm (BullMQ) quét các Order ở trạng thái `PENDING` quá 10 phút để tự động chuyển sang `EXPIRED` và giải phóng lại số vé đã giữ về Redis.
- **Webhook IPN (Instant Payment Notification)**: Cổng thanh toán gọi trực tiếp vào API Server. Server cần kiểm tra chữ ký số (Checksum/Signature), kiểm tra trạng thái Order hiện tại trước khi cập nhật. Mọi IPN request cũng phải idempotent dựa trên mã giao dịch của cổng thanh toán.

---

## 4. Tải trọng Đột biến (Rate Limiting) & Graceful Degradation (Circuit Breaker)

### Bài toán
- 80.000 người truy cập trong 5 phút, tập trung 70% vào phút đầu tiên (~56.000 users/phút, tương đương ~933 request/giây).
- Cổng thanh toán (VNPAY/MoMo) sập hoặc phản hồi rất chậm dưới tải cao.

### Giải pháp kỹ thuật

#### 1. Rate Limiting phân tầng (Multi-tier Rate Limiting)
- **Tầng Reverse Proxy (Nginx/Cloudflare)**:
  - Giới hạn request tĩnh (CSS, JS, Image) bằng CDN.
  - Áp dụng cấu hình Rate limit theo IP để chặn các cuộc tấn công DDoS/Brute force thô sơ (ví dụ: tối đa 50 requests/phút/IP).
- **Tầng Application (Express + Redis)**:
  - Sử dụng thuật toán **Token Bucket** cho các endpoint quan trọng như `/api/orders` (ví dụ: tối đa 2 request/giây/tài khoản). Điều này ngăn chặn việc bot spam tạo đơn hàng liên tục.

#### 2. Circuit Breaker cho Cổng Thanh toán (Graceful Degradation)
Sử dụng thư viện như `opossum` trong Node.js để bọc các cuộc gọi API sang MoMo/VNPAY:
- **Trưỡng kích hoạt**: Nếu tỷ lệ lỗi kết nối hoặc phản hồi chậm (timeout > 5s) sang cổng thanh toán đạt 50% trong vòng 30 giây.
- **Hành vi khi Open**:
  - Không gửi request đến cổng thanh toán nữa để tránh treo connection pool của Backend.
  - Backend trả về ngay lỗi thân thiện: "Hệ thống thanh toán đang quá tải, vui lòng quay lại sau ít phút".
  - Trên giao diện Frontend: Nút "Thanh toán" tự động chuyển sang chế độ hàng chờ hoặc thông báo bảo trì, nhưng khách hàng **vẫn xem được concert và sơ đồ ghế** bình thường (đọc từ cache Redis).

---

## 5. Caching Chiến lược cho các trang có Tần suất đọc cao

### Bài toán
- Trang danh sách concert và trang chi tiết concert bị đọc với tần suất hàng nghìn lần/giây. Dữ liệu này ít thay đổi nhưng số lượng vé còn lại cần độ chính xác tương đối.

### Chiến lược Cache cụ thể

| Đối tượng | Key Pattern | Chiến lược | TTL | Cơ chế Invalidation (Xóa cache) |
|:---|:---|:---|:---|:---|
| **Danh sách Concert** | `concerts:list` | Cache-Aside | 5 phút | Xóa cache khi ban tổ chức thêm/sửa/xóa bất kỳ concert nào. |
| **Chi tiết Concert** | `concerts:detail:{id}` | Cache-Aside | 10 phút | Xóa cache khi ban tổ chức cập nhật thông tin concert đó. |
| **Sơ đồ chỗ ngồi (SVG)** | `concerts:seatmap:{id}` | Cache-Aside | 1 giờ | Hầu như không thay đổi, chỉ xóa khi sơ đồ cấu trúc thay đổi. |
| **Số lượng vé còn lại** | `tickets:remaining:{id}` | Cache-Aside | 5 giây | Thời gian ngắn để đảm bảo số liệu tương đối thực tế. Invalidate chủ động khi có order được thanh toán thành công. |

---

## 6. Xử lý CSV VIP Guest List bất đồng bộ & Khử trùng lặp

### Bài toán
- Nhập danh sách khách mời VIP từ file CSV gửi vào ban đêm. Luồng xử lý phải chịu lỗi tốt, bỏ qua dòng lỗi, khử trùng lặp và không gây nghẽn database chính đang phục vụ người dùng.

### Giải pháp: Job Queue Worker với BullMQ

```mermaid
sequenceDiagram
    participant Admin
    participant API
    participant BullMQ
    participant DB
    participant Checker

    Admin->>API: Upload file CSV khách mời VIP
    API->>API: Validate định dạng file sơ bộ
    API->>BullMQ: Đẩy job xử lý CSV vào queue `csv-import-queue`
    API-->>Admin: Trả về trạng thái "Đang xử lý ngầm..." (202 Accepted)
    
    loop Xử lý ngầm (Background Job)
        BullMQ->>BullMQ: Đọc file từng dòng để tránh tràn RAM (Stream Reader)
        BullMQ->>BullMQ: Validate cấu trúc từng dòng (tên, email, phone)
        BullMQ->>BullMQ: Lọc trùng lặp ngay trong file và so sánh với DB chính
        BullMQ->>DB: Thực hiện Bulk Insert theo lô (ví dụ: 500 dòng/lần)
    end
    
    BullMQ-->>API: Báo cáo kết quả (Số dòng thành công, số dòng lỗi)
    API->>Admin: Gửi thông báo/email kết quả import chi tiết cho Admin
```

---

## 7. AI Artist Bio & Xử lý PDF bất đồng bộ

### Bài toán
- Ban tổ chức tải lên Press Kit (PDF) của nghệ sĩ.
- PDF có dung lượng lớn, việc đọc, parse text và gọi sang Google Gemini API để tóm tắt có thể mất nhiều giây (thậm chí hàng phút), gây timeout nếu xử lý đồng bộ trên HTTP Request-Response.

### Giải pháp kỹ thuật
1. **Endpoint nhận file**:
   - Khi Admin upload PDF, API lưu file tạm thời vào storage local hoặc S3.
   - Tạo bản ghi Concert ở DB với trạng thái `artist_bio = "Đang xử lý bởi AI..."`.
   - Đẩy một Job vào BullMQ chứa đường dẫn file: `{ job_type: 'AI_BIO_GEN', concert_id: '...', file_path: '...' }`.
   - Trả về ngay lập tức cho client mã HTTP `202 Accepted`.
2. **Worker xử lý ngầm**:
   - Sử dụng thư viện `pdf-parse` để trích xuất văn bản từ PDF.
   - Làm sạch văn bản (loại bỏ ký tự lạ, khoảng trắng thừa, căn chỉnh độ dài text gửi đi).
   - Gọi API **Google Gemini Pro** với prompt tối ưu để lấy thông tin giới thiệu tóm tắt ngắn gọn.
   - Lưu kết quả vào DB chính (`concerts.artist_bio`) và phát tín hiệu qua WebSocket/Socket.IO để cập nhật giao diện Admin thời gian thực.
