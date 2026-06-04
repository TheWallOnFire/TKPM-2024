Để hiện thực hóa bước thanh toán và xuất vé điện tử (E-ticket) qua cổng VNPAY/MoMo một cách an toàn, chịu tải tốt và không xảy ra lỗi nghiêm trọng (như mất vé hoặc trừ tiền trùng lặp), quy trình kỹ thuật cần được thiết kế đồng bộ theo mô hình hướng sự kiện (Event-Driven Architecture).

Dưới đây là thiết kế chi tiết từng bước cho luồng xử lý này, từ lúc khách hàng bấm nút chọn vé cho đến khi nhận được mã QR hoàn chỉnh.

---

### Tổng quan kiến trúc luồng Thanh toán & Sinh vé

---

### Bước 1: Khởi tạo Đơn hàng & Cấu hình Phòng thủ (Tại Backend)

Khi khán giả chọn xong loại vé, số lượng và nhấn nút "Thanh toán", hệ thống sẽ thiết lập các lớp rào chắn bảo vệ để chống Race Condition (tranh chấp tài nguyên) và Click đúp.

1. **Frontend tạo mã nhận diện:** Hệ thống sinh một chuỗi ngẫu nhiên duy nhất gửi kèm trong Header của request, gọi là `X-Idempotency-Key` (thường dùng UUIDv4).
2. **Backend thiết lập Distributed Lock:** Sử dụng Redis để tạo một ổ khóa tạm thời dựa trên `user_id` và `order_id` trong vòng 2-3 giây. Nếu có request thứ hai gửi lên cùng lúc từ cùng một tài khoản, hệ thống sẽ lập tức chặn lại và trả về lỗi `429 Too Many Requests`.
3. **Trừ kho nguyên tử trên RAM:** Backend thực thi một đoạn script (Redis Lua Script) để kiểm tra số lượng vé còn lại trong `Available_Stock` trên Redis. Nếu đủ, trừ trực tiếp trên RAM và tạo bản ghi giữ vé (Hold Lock) với thời gian sống (TTL) là 10 phút.
4. **Đặt bom hẹn giờ (Delayed Queue):** Đồng thời, hệ thống đẩy một tin nhắn chứa mã đơn hàng vào Hàng đợi trễ (Delayed Message Queue) với thời gian cấu hình là **10 phút 30 giây** (thừa 30 giây dự phòng cho độ trễ mạng) nhằm phục vụ luồng xử lý quá hạn (Timeout).
5. **Tạo link thanh toán:** Backend gọi API sang bên thứ ba (VNPAY hoặc MoMo) kèm theo mã đơn hàng, số tiền và chữ ký bảo mật (`Secure Hash`). Cổng thanh toán phản hồi một đường dẫn (`payment_url`). Hệ thống lưu đơn hàng ở trạng thái `PENDING` và trả link về cho Frontend.

---

### Bước 2: Khách hàng thực hiện thanh toán (Redirect)

1. Frontend nhận được `payment_url` và tự động chuyển hướng (Redirect) người dùng sang giao diện của VNPAY hoặc MoMo.
2. Người dùng quét mã QR bằng ứng dụng ngân hàng/ví điện tử hoặc nhập thông tin thẻ để tiến hành xác thực thanh toán (OTP, mã PIN).

---

### Bước 3: Đón nhận kết quả từ Cổng thanh toán (Webhook / IPN Handling)

Đây là bước tối quan trọng, đòi hỏi sự tách biệt hoàn toàn giữa trải nghiệm giao diện người dùng và tính toàn vẹn dữ liệu.

1. **Luồng hiển thị (Frontend - Return URL):** Sau khi hoàn tất thanh toán, VNPAY/MoMo đưa người dùng quay lại trang kết quả của website (`/payment/confirm`). Frontend lúc này chỉ hiển thị trạng thái "Hệ thống đang xử lý giao dịch", **không được phép dựa vào đây để xuất vé**.
2. **Luồng xử lý dữ liệu (Backend - Webhook/IPN):** Máy chủ của VNPAY/MoMo gửi một request ngầm (HTTP POST) trực tiếp đến API Webhook của hệ thống Backend.
3. **Xác thực tính chính xác của Webhook:**
* Backend kiểm tra và giải mã chữ ký điện tử (`Checksum`) gửi kèm để đảm bảo request này thực sự đến từ VNPAY/MoMo, tránh trường hợp hacker giả mạo webhook để nhận vé miễn phí.
* Kiểm tra tính luỹ đẳng (Idempotency Check): Hệ thống truy vấn Database xem đơn hàng này đã được cập nhật thành `PAID` trước đó chưa. Nếu đã xử lý rồi (do cổng thanh toán gửi trùng tin nhắn), Backend trả về kết quả thành công ngay lập tức cho đối tác và dừng luồng để tránh xử lý lặp lại.


4. **Cập nhật trạng thái:** Nếu giao dịch thành công thực sự, hệ thống cập nhật trạng thái đơn hàng trong Database thành `PAID`, giải phóng (xóa) khóa giữ chỗ tạm thời trên Redis. Sau đó, bắn một sự kiện `order.paid` vào Message Queue để chuyển giao công việc cho Worker.

---

### Bước 4: Tạo E-Ticket Bảo mật & Gửi mã QR (Bất đồng bộ)

Việc tạo ảnh mã QR hoặc xuất file PDF là các tác vụ tiêu tốn tài nguyên CPU và có thể gây nghẽn hệ thống nếu xử lý trực tiếp. Do đó, bước này cần chạy ngầm (Asynchronous).

1. Một hệ thống Worker ngầm lắng nghe sự kiện `order.paid` từ hàng đợi.
2. **Sinh mã định danh bảo mật cho vé:** Với mỗi tấm vé được mua thành công, Worker sinh ra một chuỗi **UUIDv4** hoàn toàn ngẫu nhiên và duy nhất để làm mã vé.
* *Nguyên tắc an toàn:* Tuyệt đối không sử dụng ID tăng dần của Database (như 1, 2, 3...) hoặc thông tin cá nhân dạng rõ để đưa vào mã QR. Chuỗi UUIDv4 khiến kẻ xấu không thể suy đoán hoặc tự chế ra mã QR để gian lận.


3. **Lưu kho vé sử dụng:** Lưu thông tin chuỗi UUIDv4 này vào bảng dữ liệu `tickets`, gắn chặt với `order_id`, `user_id`, hạng vé tương ứng, và đặt trạng thái ban đầu là `UNUSED` (Chưa sử dụng).
4. **Chuyển đổi thành mã QR & Gửi vé:**
* Worker sử dụng thư viện đồ họa để mã hóa chuỗi UUIDv4 thành hình ảnh QR Code.
* Nhúng hình ảnh QR này vào giao diện "Vé của tôi" trực tiếp trong tài khoản của User trên hệ thống.
* Đồng thời đóng gói mã QR vào file PDF và gọi dịch vụ Email (SendGrid/AWS SES) gửi một bản sao lưu về email của khách hàng để họ lưu trữ ngoại tuyến.



---

### Bước 5: Xử lý Đơn hàng Quá hạn (Timeout) & Cơ chế Đối soát ngược

Nếu khách hàng tắt trình duyệt, đổi ý không mua nữa, hoặc số dư tài khoản không đủ dẫn đến việc ngâm đơn hàng quá 10 phút, "Quả bom hẹn giờ" đặt ở Bước 1 sẽ kích hoạt.

1. Đến phút thứ 10:30, Worker nhận được tin nhắn hủy đơn quá hạn từ Delayed Queue.
2. Worker kiểm tra trạng thái đơn hàng trong Database. Nếu đơn hàng đã chuyển thành `PAID` $\rightarrow$ Tin nhắn bị hủy bỏ, hệ thống không làm gì thêm.
3. Nếu đơn hàng vẫn ở trạng thái `PENDING` hoặc `PROCESSING`, hệ thống **không tự ý hủy ngay** để đề phòng trường hợp khách hàng đã bị trừ tiền bên tài khoản ngân hàng nhưng Webhook bị mạng lag chưa kịp truyền về Backend.
4. **Gọi API kiểm tra chéo (Active Polling):** Backend chủ động gửi một request đến API tra cứu giao dịch của VNPAY/MoMo để hỏi trạng thái thực tế của mã đơn hàng này.
* **Kịch bản A (Khách chưa trả tiền thật):** Cổng thanh toán xác nhận chưa nhận được tiền. Backend lập tức đổi trạng thái đơn hàng trong Database thành `CANCELED`, đồng thời gọi lệnh Redis cộng trả lại số lượng vé vào `Available_Stock` để giải phóng kho cho người khác mua.
* **Kịch bản B (Tiền đã trừ nhưng Webhook bị nghẽn):** Cổng thanh toán báo giao dịch đã thành công. Backend lập tức "quay xe", cập nhật đơn hàng thành `PAID` và tiếp tục chạy luồng sinh mã QR ở Bước 4 để đảm bảo quyền lợi cho khách hàng.