Thiết kế "Lịch sử giao dịch" (Transaction History) thoạt nhìn có vẻ đơn giản chỉ là một câu lệnh `SELECT`, nhưng trong một hệ thống bán vé có tính đồng thời cao (High Concurrency) và kiến trúc phân tán (Microservices), nếu không thiết kế khéo, chính tính năng này sẽ kéo sập hệ thống trong ngày mở bán.

Để đảm bảo hệ thống chạy mượt mà, dễ bảo trì và có thể đối soát dòng tiền chặt chẽ, bạn nên chia thiết kế thành 3 tầng cốt lõi: Thiết kế Dữ liệu (Database Schema), Tối ưu Truy vấn (Performance), và Trải nghiệm Người dùng (UI/UX).

---

### 1. Thiết kế Cơ sở dữ liệu (Database Schema)

Với cơ sở dữ liệu quan hệ như PostgreSQL, bạn không nên gộp tất cả vào một bảng. Dữ liệu cần được chuẩn hóa để tách biệt thông tin giỏ hàng, giao dịch tài chính và vé vật lý/điện tử.

Nên thiết kế 3 bảng chính:

* **Bảng `orders` (Đơn hàng tổng):** Quản lý trạng thái vòng đời của một lần mua.
* `id` (UUID hoặc SnowFlake ID)
* `user_id` (Index để query nhanh lịch sử)
* `total_amount` (Tổng tiền)
* `status` (Enum: `PENDING`, `VALIDATING`, `SUCCESS`, `CANCEL`, `REFUNDED`)
* `created_at`, `updated_at`


* **Bảng `transactions` (Lịch sử thanh toán):** Đây là bảng lưu "bằng chứng" từ cổng VNPAY/MoMo. Một `order` có thể có nhiều `transaction` (do khách thanh toán lỗi rồi thanh toán lại).
* `id` (UUID)
* `order_id` (Khóa ngoại)
* `gateway` (VNPAY, MoMo, Stripe)
* `gateway_transaction_id` (Mã giao dịch từ VNPAY trả về - Cực kỳ quan trọng để đối soát)
* `amount` (Số tiền thực tế đã trừ)
* `status` (`SUCCESS`, `CANCEL`)
* `payload` (JSONB - Lưu toàn bộ cục data Webhook bắn về để log lỗi nếu cần)


* **Bảng `tickets` (Vé điện tử):**
* `id` (UUID - Dùng làm mã QR)
* `order_id` (Khóa ngoại)
* `ticket_type_id` (Loại vé: SVIP, CAT1)
* `status` (`UNUSED`, `USED`, `REVOKED`)



### 2. Tối ưu Hiệu suất và Kiến trúc (Performance & Architecture)

Trong ngày mở bán, hàng chục ngàn người sẽ liên tục vào mục "Lịch sử giao dịch" hoặc "Vé của tôi" để xem vé đã về chưa, hoặc F5 liên tục.

* **Áp dụng Read Replica (Tách luồng Đọc - Ghi):**
Đừng để các truy vấn đọc lịch sử giao dịch tranh giành tài nguyên (CPU/RAM) với các truy vấn ghi (tạo đơn, trừ vé) trong Database chính (Primary/Master DB). Hãy thiết lập một **Read Replica** (Bản sao chỉ đọc). Ứng dụng Backend của bạn (ví dụ viết bằng Node.js/TypeScript) sẽ định tuyến toàn bộ các API dạng `GET /api/users/orders` sang Database Replica này.
* **Phân trang bằng Cursor (Cursor-based Pagination):**
Thay vì dùng `OFFSET` và `LIMIT` (sẽ ngày càng chậm khi dữ liệu lớn lên), hãy dùng Cursor-based Pagination dựa trên `created_at` hoặc `id`.
* *Frontend gọi:* `GET /orders?limit=10&cursor=2026-06-04T10:00:00Z`
* *Backend query:* `WHERE user_id = X AND created_at < cursor ORDER BY created_at DESC LIMIT 10`. Cách này giúp truy vấn luôn ở tốc độ O(1) nhờ Index.


* **Tránh thiết kế quá tay (Áp dụng YAGNI):**
Nguyên tắc YAGNI (You Aren't Gonna Need It) khuyên chúng ta không nên xây dựng những tính năng chưa thực sự cần thiết. Đối với lịch sử giao dịch ban đầu, bạn chỉ cần hệ thống Replica DB như trên là đủ. Khoan vội áp dụng các pattern quá phức tạp như CQRS (Command Query Responsibility Segregation) tách biệt hẳn Database hay đồng bộ dữ liệu sang Elasticsearch để tìm kiếm, trừ khi dự án phình to đến mức có yêu cầu nghiệp vụ phức tạp về tìm kiếm toàn văn bản (Full-text search) trên lịch sử.

### 3. Thiết kế Trải nghiệm Người dùng (UI/UX)

API trả về lịch sử giao dịch cần cung cấp đủ thông tin để Frontend nhóm lại một cách trực quan, giúp giảm tải thắc mắc cho đội ngũ Chăm sóc khách hàng.

* **Trạng thái rõ ràng, có màu sắc:**
* 🟢 **Thành công (SUCCESS):** Kèm nút "Xem vé / Mã QR".
* 🟡 **Đang xử lý (PENDING / VALIDATING):** Đang chờ khách hàng thanh toán ở cổng hoặc chờ Webhook từ VNPAY xác nhận.
* 🔴 **Đã hủy (CANCEL):** Nút thanh toán bị ẩn, hiển thị lý do (Quá hạn 10 phút, hoặc Giao dịch thất bại).


* **Chi tiết giao dịch minh bạch:** Khi bấm vào một Đơn hàng trong lịch sử, phải hiện rõ: Mã đơn hàng (Order ID), Mã giao dịch đối tác (Gateway Transaction ID), Ngày giờ, và Khối vé (ví dụ: 2 x SVIP).

Với thiết kế này, bạn đã định hướng ứng dụng theo kiến trúc vi dịch vụ (microservices) được tách bạch luồng xử lý rất rõ ràng, đồng thời đảm bảo Database không bao giờ bị nghẽn vì những câu query tra cứu.

Bạn dự định sẽ xử lý việc tạo file hóa đơn (PDF invoice) cho các giao dịch thành công này bằng cách tạo trực tiếp trên Frontend hay giao cho một Worker chạy ngầm ở Backend?