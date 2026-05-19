# Đặc tả: Luồng Thanh Toán & Chống Trừ Tiền 2 Lần

## 1. Mô tả
Tính năng này đảm bảo việc thanh toán qua cổng thanh toán (VNPAY/MoMo) diễn ra an toàn, xử lý tình trạng timeout hoặc mạng không ổn định mà không gây trừ tiền hai lần, và giải phóng vé nếu hết hạn thanh toán.

---

## 2. Luồng xử lý chính

### Khán giả đặt vé:
1. Khán giả chọn vé trên ứng dụng Web App và nhấn "Thanh toán".
2. Client sinh `Idempotency-Key` (UUIDv4) đính kèm vào HTTP Header và gửi lên backend API `/api/orders`.
3. Backend kiểm tra Key trong Redis:
   - Nếu tồn tại với trạng thái `PROCESSING`: Trả về HTTP `409 Conflict`.
   - Nếu tồn tại với trạng thái `COMPLETED`: Trả về kết quả giao dịch đã lưu trong cache.
   - Nếu chưa tồn tại: Tạo bản ghi tạm trong Redis `{ status: 'PROCESSING' }` với TTL 24h.
4. Backend chạy **Lua Script** để thực hiện kiểm tra số lượng vé còn lại trên Redis và trừ kho tạm thời, đồng thời kiểm tra giới hạn số lượng vé được mua trên mỗi tài khoản.
5. Nếu hợp lệ: Tạo đơn hàng `PENDING` trong database, tạo URL thanh toán sang VNPAY/MoMo và phản hồi về client. Cập nhật trạng thái Idempotency trong Redis thành `COMPLETED` kèm response cache.
6. Client chuyển hướng khán giả sang trang thanh toán.
7. Khi thanh toán thành công, VNPAY/MoMo gửi Webhook IPN đến backend `/api/payments/webhook`.
8. Backend verify chữ ký số, chuyển đơn hàng sang `PAID`, sinh QR code vé, lưu DB và thông báo email.

---

## 3. Kịch bản lỗi & Xử lý sự cố

### Kịch bản 1: User nhấn nút thanh toán liên tục do mạng lag
- **Xử lý**: Lọc trùng bằng `Idempotency-Key` trên Redis. Request thứ 2 gửi lên trong khi request 1 đang chạy sẽ nhận mã `409 Conflict`, tránh tạo 2 order và trừ kho 2 lần.

### Kịch bản 2: Timeout cổng thanh toán (Giao dịch treo)
- **Xử lý**: 
  - Worker ngầm (BullMQ) quét các đơn hàng `PENDING` quá 10 phút.
  - Tự động đánh dấu đơn hàng là `EXPIRED` (Hết hạn).
  - Tăng lại số lượng kho trên Redis thông qua Lua script (hồi vé).

### Kịch bản 3: Cổng thanh toán MoMo/VNPAY sập hoàn toàn
- **Xử lý**: **Circuit Breaker** (opossum) ở Backend chuyển sang trạng thái `OPEN`. Tất cả các request đặt vé thanh toán mới sẽ bị từ chối nhanh và hiển thị thông báo lỗi thân thiện mà không làm nghẽn kết nối của máy chủ.

---

## 4. Ràng buộc hệ thống
- **Idempotency Key TTL**: 24 giờ kể từ thời điểm sinh key.
- **Thanh toán Timeout**: Tối đa 10 phút để khách thực hiện giao dịch (giữ ghế trong 10 phút).
- **Circuit Breaker Threshold**: Tỷ lệ lỗi > 50% trong 30 giây của cổng thanh toán sẽ kích hoạt ngắt mạch.
- **Độ nhất quán**: Sử dụng Redis Transaction/Lua Script để đảm bảo dữ liệu trừ kho và kiểm tra giới hạn per-user là atomic.

---

## 5. Tiêu chí chấp nhận (Acceptance Criteria)
- [ ] Gửi 2 request đặt vé cùng một `Idempotency-Key` đồng thời: chỉ 1 request thành công, request còn lại báo lỗi 409.
- [ ] Khi đơn hàng quá 10 phút không thanh toán: hệ thống tự hủy đơn hàng và số vé tự động trả lại kho thực tế trên Redis.
- [ ] Khi giả lập cổng thanh toán lỗi liên tục: Circuit Breaker nhảy sang trạng thái ngắt mạch, bảo vệ các dịch vụ đọc/xem concert khác hoạt động bình thường.
