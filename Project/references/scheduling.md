Xử lý giới hạn thời gian thanh toán (ví dụ: 10 phút giữ vé) là một bài toán kinh điển về **Distributed Scheduling** (Lên lịch phân tán).

Sai lầm phổ biến nhất của các lập trình viên khi làm tính năng này là sử dụng **Cron Job** (cứ mỗi 1 phút quét Database một lần để tìm các đơn quá hạn và hủy). Với hệ thống bán vé, cách này sẽ làm sập Database ngay lập tức do quá tải các truy vấn (Query) không cần thiết.

Giải pháp chuẩn xác trong ngành là sử dụng kiến trúc **Event-Driven (Hướng sự kiện)** kết hợp với **Delayed Message Queue (Hàng đợi trễ)** và **Bộ nhớ đệm (Redis TTL)**.

Dưới đây là cách thiết kế chi tiết từng bước:

### 1. Đồng bộ đồng hồ: Frontend chỉ là "bức bình phong"

* **Tuyệt đối không tin tưởng đồng hồ của thiết bị người dùng:** Frontend phải lấy thời gian hết hạn (`expired_at`) từ Backend trả về để đếm ngược.
* Khi đồng hồ trên web chạy về `00:00`, Frontend tự động chuyển giao diện sang *"Đơn hàng đã hết hạn"*, vô hiệu hóa nút thanh toán và gọi API hủy đơn.
* Tuy nhiên, Frontend có thể bị tắt, mạng lag, hoặc người dùng cố tình chỉnh giờ máy tính. Do đó, **việc hủy vé thực sự phải do Backend tự động quyết định**.

### 2. Thiết lập "Quả bom hẹn giờ" ở Backend

Khi khách hàng nhấn "Tạo đơn hàng / Thanh toán", Backend sẽ làm 2 việc cùng một lúc:

* **Tạo khóa trên Redis với TTL (Time-To-Live):** Lưu trữ thông tin giữ chỗ trên Redis với thời gian sống chính xác bằng thời gian giữ vé (ví dụ: 10 phút). Hết 10 phút, khóa này tự động bốc hơi.
* **Bắn sự kiện vào Delayed Queue:** Backend đẩy một tin nhắn (chứa `order_id`) vào một Message Queue có hỗ trợ delay (như RabbitMQ Delayed Exchange, AWS SQS Delay, hoặc BullMQ). Thời gian delay được set là **10 phút + 30 giây (thời gian dự phòng)**.

### 3. Xử lý "Happy Path" (Khách thanh toán trong thời gian quy định)

1. Trong vòng 10 phút, khách thanh toán thành công.
2. Webhook từ VNPAY/MoMo gọi về Backend.
3. Backend cập nhật đơn hàng thành `PAID`, tiến hành xuất vé, đồng thời xóa chủ động khóa giữ chỗ trong Redis.
4. Khi tin nhắn trong Delayed Queue "thức dậy" ở phút thứ 10:30, nó kiểm tra Database thấy đơn hàng đã `PAID` $\rightarrow$ Nó sẽ tự động hủy bỏ (Discard) mà không làm gì thêm.

### 4. Xử lý "Timeout Path" (Khách không thanh toán) và Cross-Check

Đây là bước quan trọng nhất để tránh việc hủy nhầm đơn hàng đã trả tiền (ví dụ: khách đã trả tiền nhưng mạng lag khiến Webhook của VNPAY về chậm hơn 10 phút).

1. Đúng phút thứ 10:30, tin nhắn trong Delayed Queue "thức dậy" và kích hoạt một Worker xử lý ngầm.
2. Worker kiểm tra Database, thấy đơn hàng vẫn đang ở trạng thái `PENDING`.
3. **BƯỚC CROSS-CHECK BẮT BUỘC:** Lúc này, Worker **không được phép hủy đơn ngay**. Nó phải gọi API `Query Transaction Status` của VNPAY/MoMo để hỏi chính xác tình trạng giao dịch này trên cổng thanh toán.
* **Trường hợp A (Khách chưa trả tiền thực sự):** VNPAY trả về lỗi hoặc giao dịch không tồn tại. Worker an tâm cập nhật đơn hàng thành `CANCELED`, đồng thời gọi Redis cộng trả lại số lượng vé vào kho (Rollback Stock).
* **Trường hợp B (Khách đã trả tiền nhưng rớt Webhook):** VNPAY trả về "Giao dịch thành công". Worker lập tức "quay xe", cập nhật đơn hàng thành `PAID`, xuất vé cho khách hàng và bỏ qua việc hủy.



### Tóm tắt lợi ích của kiến trúc này:

* **Không quét Database (No Polling):** Hệ thống chỉ xử lý đúng những đơn hàng bị quá hạn vào đúng thời điểm nó cần xử lý, tiết kiệm 99% tài nguyên CPU và DB.
* **Chính xác tuyệt đối:** Đảm bảo thời gian giữ vé không bị sai lệch, không ai có thể ngâm vé vô thời hạn.
* **An toàn tài chính:** Bước Cross-check triệt tiêu hoàn toàn rủi ro hủy nhầm vé của khách đã mất tiền, giải quyết vấn đề bất đồng bộ giữa Server của bạn và Server của cổng thanh toán.