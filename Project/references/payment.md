Quyết định tắt hoàn toàn tính năng mua vé cho khách vãng lai (Guest) là một chiến lược kỹ thuật cực kỳ chính xác đối với các sự kiện có độ "hot" cao. Việc bắt buộc phải có tài khoản không chỉ giúp triệt tiêu hoàn toàn sự rườm rà trong việc đồng bộ dữ liệu mà còn là "tấm khiên" đầu tiên chặn đứng các phần mềm tự động (Botnet) của phe vé.

Dưới đây là quy trình hệ thống đã được **cập nhật và tối ưu lại**, loại bỏ hoàn toàn luồng Guest, quy về một mối quản lý bằng `user_id`.

---

### Giai đoạn 1: Bắt buộc Đăng nhập và Kiểm tra giới hạn (Authentication & Pre-Checkout)

**Mục tiêu:** Xác thực danh tính tuyệt đối và ngăn chặn vượt quá số lượng vé tối đa.

1. **Chặn cổng (Gatekeeping):** Người dùng muốn truy cập trang chọn ghế / đặt vé bắt buộc phải trong trạng thái **Đã đăng nhập**. Nếu chưa, hệ thống chuyển hướng ngay lập tức về trang Đăng nhập / Đăng ký.
2. **Định danh duy nhất:** Lúc này, mọi hành vi của khách hàng đều được gắn chặt với một mã `user_id` duy nhất lấy từ phiên đăng nhập (Session/JWT Token).
3. **Tính toán Quota (Giới hạn):** Khi khách bấm "Thêm vào giỏ hàng" hoặc "Thanh toán", hệ thống truy vấn nhanh dựa trên `user_id`:
* Số vé khách *đã thanh toán thành công* (trong Database).
* Số vé khách *đang giữ chỗ* (trong Redis).
* Kiểm tra: Nếu `(Đã thanh toán + Đang giữ + Mua mới) > Giới hạn` $\rightarrow$ Chặn ngay lập tức và hiển thị thông báo lỗi.



### Giai đoạn 2: Trừ kho và Giữ chỗ (Reservation)

**Mục tiêu:** Khóa vé an toàn trong 10 phút, không bán lố dù chịu tải cao.

1. **Trừ kho nguyên tử:** Sử dụng Redis Lua Script để kiểm tra số lượng vé khả dụng (`Available_Stock`). Nếu đủ, tiến hành trừ kho ngay lập tức tại RAM, bỏ qua Database ở bước này để tránh nghẽn.
2. **Tạo khóa giữ chỗ (Hold Lock):** Tạo một bản ghi trên Redis gán `user_id` với số vé vừa trừ. Đặt thời gian sống (TTL - Time To Live) cho khóa này đúng 10 phút.
3. **Hẹn giờ hủy đơn:** Bắn một tin nhắn chứa Mã đơn hàng vào Delayed Message Queue (Hàng đợi trễ). Tin nhắn này sẽ tự "thức dậy" sau 10 phút + 5 giây để kiểm tra giao dịch.

### Giai đoạn 3: Thanh toán (Payment Integration)

**Mục tiêu:** Xử lý giao dịch với VNPAY/MoMo và ghi nhận nguồn chân lý.

1. **Chuyển hướng (Redirect):** Hệ thống tạo Payment URL chứa Mã đơn hàng và đẩy khách sang màn hình của VNPAY/MoMo.
2. **Hiển thị UI (Return URL):** Khách thanh toán xong được chuyển về lại website. Giao diện chỉ hiển thị trạng thái "Đang xử lý giao dịch".
3. **Xử lý nguồn chân lý (Webhook/IPN):** VNPAY/MoMo ngầm bắn API về Server của bạn.
* Server xác thực chữ ký (Signature) để chống giả mạo.
* Kiểm tra luỹ đẳng (Idempotency): Nếu đơn hàng đã xử lý rồi thì bỏ qua, nếu chưa thì tiến hành xuất vé.



### Giai đoạn 4: Xuất vé và Xử lý hậu kỳ (Post-Payment & Ticketing)

**Mục tiêu:** Sinh vé điện tử bảo mật, gán vào tài khoản và dọn dẹp hệ thống.

1. **Cập nhật trạng thái:** Chuyển đơn hàng trong Database sang `PAID` (Đã thanh toán). Xóa khóa giữ chỗ của `user_id` trong Redis.
2. **Tạo E-Ticket bảo mật:** Sinh ra các chuỗi ngẫu nhiên duy nhất (UUIDv4) tương ứng với số lượng vé, lưu vào Database với trạng thái `UNUSED` và gắn chặt với `user_id`.
3. **Gửi và Hiển thị vé:**
* Hiển thị trực tiếp mã QR trong mục "Vé của tôi / My Tickets" trong tài khoản của user trên website/app.
* Đồng thời bắn sự kiện vào Message Queue để Worker ngầm tạo file PDF và gửi bản sao lưu qua Email của user.


4. **Xử lý Timeout (Hết hạn):** Nếu khách không trả tiền, tin nhắn hẹn giờ (ở Giai đoạn 2) thức dậy, thấy đơn hàng vẫn `PENDING` $\rightarrow$ Hủy đơn, tự động nhả vé lại vào `Available_Stock` trong Redis cho người khác mua.

### Giai đoạn 5: Soát vé tại sự kiện (Check-in)

**Mục tiêu:** Chống vé giả, vé dùng lại và soát vé tốc độ cao.

1. **Quét mã QR:** Khán giả mở mục "Vé của tôi" trong tài khoản. Nhân viên dùng App nội bộ quét mã QR để lấy chuỗi UUID.
2. **Đối chiếu Database:**
* Không có UUID này trong hệ thống $\rightarrow$ Cảnh báo vé giả.
* Có UUID, nhưng trạng thái `USED` $\rightarrow$ Cảnh báo vé đã được sử dụng.
* Có UUID, trạng thái `UNUSED` $\rightarrow$ Cập nhật tức thì thành `USED`, cho phép qua cổng.



---

### Bảng Tóm Tắt Công Nghệ Đề Xuất

| Hạng mục | Công nghệ xử lý | Lợi ích trong mô hình bắt buộc tài khoản |
| --- | --- | --- |
| **Định danh & Phiên đăng nhập** | JWT (JSON Web Token) | Hệ thống không cần gọi DB liên tục để biết khách là ai, `user_id` nằm ngay trong Token. Giảm tải cực lớn cho Server. |
| **Quản lý tồn kho & Giới hạn** | Redis + Lua Script | Xử lý hàng chục ngàn thao tác đếm/trừ vé trên RAM trong chớp mắt mà không bị "Race Condition". |
| **Xử lý Timeout & Email** | RabbitMQ / Kafka / AWS SQS | Tách biệt các tác vụ nặng (vẽ QR, gửi Email, chờ Timeout) ra khỏi luồng mua vé chính, giúp website không bị treo. |
| **Mã hóa Vé (E-Ticket)** | UUIDv4 | Mỗi vé là một chuỗi vô nghĩa không thể đoán trước, triệt tiêu hoàn toàn khả năng làm giả mã QR. |