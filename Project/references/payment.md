Thiết kế một hệ thống thanh toán qua mã QR đòi hỏi sự chặt chẽ về mặt logic để đảm bảo không bị thất thoát tiền của khách hàng và không bị kẻ gian gian lận. Khác với các luồng API thông thường (gọi và nhận kết quả ngay), thanh toán là một quá trình bất đồng bộ (asynchronous).

Dưới đây là hướng dẫn từng bước để thiết kế kiến trúc thanh toán QR chuẩn mực.

1. Chọn cổng thanh toán (Payment Gateway)
Trước khi code, bạn cần quyết định sẽ tích hợp với bên nào. Ở Việt Nam, bạn có 2 hướng chính:

Sử dụng Cổng thanh toán trung gian (VNPay, MoMo, ZaloPay, Payoo...):

Ưu điểm: Hỗ trợ nhiều ngân hàng, ví điện tử cùng lúc. Hệ thống API tài liệu rõ ràng, có sẵn cơ chế Webhook (IPN) chuẩn.

Nhược điểm: Phải chịu phí giao dịch (thường từ 1% - 1.5% + phí cố định).

Sử dụng API VietQR (thông qua các dịch vụ như Casso, SePay, hoặc kết nối trực tiếp Open API của ngân hàng):

Ưu điểm: Phí cực thấp hoặc miễn phí (bản chất là chuyển khoản ngân hàng bình thường). Dòng tiền về thẳng tài khoản của bạn ngay lập tức.

Nhược điểm: Bạn phải tự xử lý việc đọc biến động số dư (nếu dùng dịch vụ bên thứ 3 thì họ sẽ hook về cho bạn).

2. Kiến trúc luồng thanh toán QR (The Flow)
Đây là cách 3 thành phần: Client (App/Web), Server (Backend của bạn), và Gateway (Cổng thanh toán) giao tiếp với nhau.

Tạo đơn hàng: User bấm "Thanh toán QR" trên Client. Client gọi API POST /orders lên Server.

Khởi tạo thanh toán: Server lưu đơn hàng vào Database với trạng thái PENDING. Sau đó, Server gọi API sang Gateway để lấy thông tin mã QR.

Trả mã QR: Gateway trả về chuỗi dữ liệu mã QR. Server forward chuỗi này về cho Client.

Hiển thị QR & Chờ đợi: Client vẽ mã QR lên màn hình và bắt đầu quá trình "Chờ xác nhận" (Polling hoặc WebSocket).

User quét mã: User dùng app ngân hàng quét mã và bấm chuyển tiền.

Webhook (IPN) kích hoạt: Khi tiền vào, Gateway sẽ âm thầm gọi một API (Webhook) ngược lại Server của bạn để báo "Đơn hàng này đã thanh toán xong".

Server xác nhận: Server kiểm tra chữ ký bảo mật, cập nhật Database thành PAID.

Client nhận kết quả: Client biết được trạng thái đã đổi thành PAID và chuyển hướng user sang trang "Thanh toán thành công".

3. Thiết kế cơ chế "Chờ Server Xác Nhận" (Client-side)
Khi QR hiện lên, làm sao Client biết khi nào user thanh toán xong? Có 2 cách phổ biến:

Cách 1: Short Polling (Dễ làm nhất): Cứ mỗi 3-5 giây, Client lại tự động gọi API GET /orders/:id/status lên Server để hỏi xem trạng thái đã thành PAID chưa. Nếu user ở trang này 5 phút thì sẽ tốn khoảng 60-100 request. (Phù hợp cho dự án nhỏ/vừa).

Cách 2: WebSocket / Server-Sent Events (Tối ưu nhất): Client mở một kết nối liên tục với Server. Khi Server nhận được Webhook từ ngân hàng, nó chủ động "bắn" sự kiện qua WebSocket báo cho Client biết để cập nhật UI ngay lập tức.

4. Thiết kế cơ chế "Server Xác Nhận Xong" (Server-side)
Đây là phần quan trọng nhất để bảo vệ hệ thống của bạn.

Webhook (IPN - Instant Payment Notification): Bạn phải tạo một API route (VD: POST /api/webhooks/payment). Gateway sẽ gọi vào đây khi có biến động.

Xác minh chữ ký (Verify Signature): TUYỆT ĐỐI KHÔNG tin tưởng dữ liệu gửi vào Webhook ngay. Ai cũng có thể fake request gửi vào API này. Cổng thanh toán sẽ luôn gửi kèm một chữ ký mã hóa (HMAC/RSA). Server của bạn phải dùng Secret Key để giải mã và so sánh xem request này có chuẩn do Gateway gửi không.

Tính lũy đẳng (Idempotency): Có thể do mạng giật lác, Gateway sẽ gửi Webhook báo thành công 2-3 lần cho cùng 1 đơn hàng. Server của bạn phải kiểm tra: Nếu đơn hàng đã ở trạng thái PAID, thì phớt lờ các Webhook tiếp theo, tránh việc cộng tiền 2 lần cho user.

5. Xử lý rủi ro (Background Sync)
Thanh toán thực tế luôn có lỗi rớt mạng. Chuyện gì xảy ra nếu user quét mã, tiền đã trừ trong thẻ, nhưng Gateway gọi Webhook cho Server của bạn bị thất bại (do server bạn sập chớp nhoáng)?

Giải pháp: Bạn cần một Cronjob (Background Worker) chạy định kỳ (VD: 15 phút một lần). Nhiệm vụ của nó là quét trong Database những đơn hàng đang ở trạng thái PENDING quá lâu. Sau đó, nó sẽ chủ động gọi API GET /payment-status sang Gateway để hỏi lại trạng thái thực tế của đơn hàng đó và cập nhật lại Database.

### Phần Bổ Sung Dành Riêng Cho Hệ Thống Bán Vé (TicketBox)

Ngoài các luồng cơ bản trên, đối với đặc thù của hệ thống bán vé sự kiện, thiết kế cần bổ sung thêm các nghiệp vụ sau để đảm bảo tính toàn vẹn:

6. Nghiệp vụ giữ chỗ (Ticket Hold & Release)
Trong hệ thống bán vé, việc tránh overbooking (bán lố vé) là tối quan trọng.
- **Hold Vé:** Khi người dùng bắt đầu thanh toán (tạo Order), hệ thống phải "giữ chỗ" (lock) số lượng vé tương ứng trong một khoảng thời gian nhất định (ví dụ 15 phút).
- **Khóa Tạm Thời:** Trong thời gian hold này, người khác không thể mua những vé đang được chọn.
- **Release Vé:** Hết 15 phút mà Webhook chưa báo PAID, hệ thống (thông qua Cronjob hoặc TTL của Redis) sẽ tự động Hủy đơn hàng và "nhả" (release) vé về kho để người khác có thể mua tiếp.

7. Quy trình xuất vé sau thanh toán (Ticket Fulfillment)
Thanh toán thành công không chỉ dừng lại ở việc đổi trạng thái đơn hàng thành PAID:
- **Sinh Vé (Ticket Generation):** Ngay khi nhận được Webhook báo PAID, Server phải tạo ra các bản ghi Ticket (vé điện tử) thực tế gán với user, sinh ra mã QR check-in độc nhất cho từng vé.
- **Gửi Email (Async Notification):** Đẩy thông tin vé vào một Message Queue (ví dụ Redis Queue/RabbitMQ) để một worker khác tiến hành gửi Email xác nhận kèm vé PDF/QR cho khách hàng, tránh làm nghẽn luồng xử lý Webhook của Gateway.

8. Xử lý đồng thời (Concurrency Control & Race Conditions)
Khi một sự kiện HOT mở bán, hàng ngàn người sẽ tranh nhau mua cùng một lúc.
- **Distributed Lock:** Sử dụng cơ chế khóa phân tán (Redis Lock) hoặc Database Transaction ở mức độ cô lập cao để đảm bảo thao tác kiểm tra kho vé và trừ kho được thực hiện nguyên tử (atomic).
- **Chống Đụng Hàng:** Phải đảm bảo rằng không bao giờ có chuyện 2 user cùng mua thành công 1 ghế ngồi hoặc cùng làm âm số lượng vé khả dụng của một loại vé.