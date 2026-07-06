# Flow: Xử lý Đơn hàng và Thông báo (Thiết kế Lai - Hybrid Design)

Yêu cầu: Sau khi mua vé thành công, khán giả nhận thông báo xác nhận qua app và email kèm e-ticket. Khi concert sắp diễn ra (trước 24 giờ), hệ thống gửi nhắc nhở tự động. Hệ thống cần được thiết kế để dễ dàng bổ sung kênh thông báo mới (ví dụ: Zalo OA, SMS) trong tương lai mà không cần thay đổi lớn.

Thiết kế của hệ thống bán vé đã được tối ưu hóa để cân bằng giữa Hiệu suất Server (Performance) và Trải nghiệm người dùng (UX). 

Dưới đây là chi tiết luồng xử lý và thông báo sau khi khách hàng thanh toán thành công:

### 1. Luồng Thanh toán (Asynchronous Worker)

Để tránh tình trạng quá tải API và timeout từ cổng thanh toán khi người dùng mua nhiều vé cùng lúc, quá trình xử lý tạo vé được thiết kế **bất đồng bộ (Asynchronous)**.

- **Cách hoạt động:** Ngay khi nhận webhook báo "Thanh toán thành công", API sẽ Đổi trạng thái Order thành `PAID` và phản hồi cho cổng thanh toán ngay lập tức (< 100ms).
- **Lợi ích:** Server không bao giờ bị nghẽn, Webhook không bao giờ bị timeout.
- **Lưu ý:** Tính năng gửi email xác nhận và tự động tạo mã QR khi mua vé đã bị loại bỏ theo yêu cầu. Người dùng sẽ chủ động tạo vé trên ứng dụng.

### 2. Thông báo In-App (Toast / Bubble)

Vì hệ thống không lưu thông báo vào CSDL, việc hiển thị thông báo cho người dùng ngay sau khi thanh toán được xử lý hoàn toàn phía Frontend.
- Khi cổng thanh toán redirect người dùng về lại web với tham số `status=success`, Frontend (React) sẽ đọc URL và kích hoạt một Toast (Bubble) trượt lên ở góc dưới màn hình: *"Thanh toán thành công!"*
- Cách tiếp cận này siêu nhẹ, không tốn tài nguyên polling server và đảm bảo trải nghiệm tức thời.

### 5. Khi concert sắp diễn ra (trước 24 giờ), hệ thống gửi nhắc nhở tự động.

**Phương pháp: Cron Job / Polling kết hợp Hàng đợi (Best Practice)**
- **Giảm tải Server (Off-peak processing):** Có 1 luồng quét định kỳ (Cron Job) chạy cố định vào **0h sáng hàng ngày** (thời điểm server ít chịu áp lực nhất). Luồng này sẽ quét DB tìm các concert có trạng thái sắp diễn ra và thời gian diễn ra nằm trong 24h tới.
- **Xử lý danh sách và Hàng đợi:** Với mỗi concert tìm được, luồng sẽ xử lý như sau:
   - Lấy danh sách tất cả các đơn hàng đã thanh toán (PAID) thuộc concert này để tìm ra những người dùng đã mua vé (không phân biệt trạng thái của từng vé con).
   - Đưa tác vụ gửi email của từng người dùng vào `email-queue` (tránh gửi trùng lặp cho cùng một người).
   - Nội dung mail được chia làm 2 mẫu (2 templates) tương tự như lúc xác nhận đơn hàng:
     + Nếu người dùng sở hữu 1 vé: Gửi mail nhắc nhở đính kèm mã QR vé để check-in.
     + Nếu người dùng sở hữu nhiều vé: Gửi mail nhắc nhở yêu cầu họ đăng nhập vào ứng dụng để kiểm tra và lấy mã QR.
- **Cơ chế chống Spam (Rate Limiting):** Để tránh việc gửi quá nhiều email cùng lúc (gây ảnh hưởng đến reputation của server mail), Worker của Queue được thiết lập cơ chế **Rate Limit** (Giới hạn tốc độ xử lý). Hệ thống sẽ tự động gửi email cho từng người dùng một cách tuần tự, an toàn mà không cần viết code tạo độ trễ thủ công.
