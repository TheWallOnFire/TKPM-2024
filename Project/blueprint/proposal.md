# Product Proposal: TicketBox — Nền tảng Bán Vé Concert Trực Tuyến

## 1. Vấn đề

Các kênh bán vé thủ công phổ biến tại Việt Nam (Zalo OA, Google Form, chuyển khoản tay, đặt vé qua inbox) không còn đủ sức đáp ứng nhu cầu của các concert quy mô lớn như *Anh Trai Say Hi*, *Em Xinh Say Hi*, *Chị Đẹp Đạp Gió Rẽ Sóng*. Hậu quả cụ thể quan sát thấy:

| Vấn đề | Hậu quả thực tế |
|---|---|
| Hệ thống sập (downtime) khi hàng chục ngàn người F5 cùng lúc lúc mở bán | Khách hàng không mua được, BTC mất doanh thu |
| Chuyển khoản nhưng không nhận được vé (mất mạng giữa chừng, không có cơ chế Idempotency) | Tranh chấp tài chính, uy tín thương hiệu sụp đổ |
| Bán lố vé (over-selling) do thiếu cơ chế lock đồng thời | BTC phải hoàn tiền, sự kiện hỗn loạn |
| Bot và scalper mua gom vé để bán lại | Khán giả thật mất cơ hội, thị trường vé chợ đen |
| Rớt mạng WiFi/4G tại cổng soát vé khiến hàng ngàn người xếp hàng kẹt | Trải nghiệm sự kiện tệ, mất an ninh đám đông |
| Import danh sách khách VIP thủ công → dễ sai → sự cố tại cổng | Mâu thuẫn với BTC và khách mời |

## 2. Mục tiêu (Định lượng được)

- **Hiệu năng**: Hỗ trợ tối thiểu **80.000 người dùng truy cập đồng thời** trong 5 phút đầu tiên mở bán mà không sập. 99% request hợp lệ phản hồi < 2 giây.
- **Tính toàn vẹn dữ liệu**: **0% bán lố vé** (over-selling) dưới mọi điều kiện tải cao, kể cả khi 500 request tranh nhau mua 200 vé cuối cùng trong cùng 1 mili-giây.
- **Tính nhất quán tài chính**: **0% trừ tiền hai lần** nhờ cơ chế Idempotency Key trên mỗi đơn hàng.
- **Soát vé offline**: Phản hồi quét QR < **100ms** ngay cả khi mất mạng; tự động đồng bộ khi có mạng trở lại.
- **Xử lý hàng loạt**: Import file CSV 10.000 khách mời VIP trong nền (background), tiêu thụ < 512MB RAM, không làm gián đoạn luồng mua vé chính.

## 3. Người dùng và nhu cầu

### 3.1. Khán giả (Audience) — `role: AUDIENCE`
- Truy cập trang danh sách concert, xem thông tin chi tiết, sơ đồ chỗ ngồi.
- Mua vé nhanh, công bằng (không bị bot giành mất), nhận E-Ticket qua email dưới dạng PDF + QR Code.
- Xem lịch sử đơn hàng, trạng thái thanh toán.

### 3.2. Ban tổ chức / Admin (Organizer) — `role: ADMIN` hoặc `ORGANIZER`
- Tạo mới concert, cấu hình loại vé (tên, giá, số lượng, giới hạn mua mỗi người).
- Upload file CSV danh sách khách mời VIP để hệ thống tự động tạo guest record.
- Upload PDF tiểu sử nghệ sĩ, hệ thống dùng Google Gemini AI tự sinh Bio tự động.
- Xem dashboard thống kê doanh thu, số vé đã bán, số lượng khách đã check-in theo thời gian thực (Socket.IO).
- Phân công nhân viên soát vé (`checker_assignments`).

### 3.3. Đội soát vé (Checker) — `role: CHECKER`
- Đăng nhập vào PWA, tải dữ liệu vé của sự kiện được phân công về IndexedDB.
- Quét mã QR vào cổng, hoạt động cả khi mất mạng.
- Khi có mạng trở lại, ứng dụng tự đồng bộ dữ liệu check-in lên server.

## 4. Phạm vi

### Trong phạm vi (In Scope)
- Backend API (Node.js/Express) + Background Workers (BullMQ).
- Frontend Web cho Audience (React + Vite), chạy port 3000.
- Admin Portal (React + Vite), chỉ truy cập nội bộ `127.0.0.1:3002`.
- Checker PWA (React + IndexedDB + Service Worker), chạy port 3001.
- Mock Payment Gateway (Node.js standalone), cổng 4000.
- Tích hợp Google Gemini AI để sinh Artist Bio.
- Gửi email thông báo và nhắc nhở sự kiện qua SMTP.

### Ngoài phạm vi (Out of Scope)
- Tích hợp cổng thanh toán thật (VNPAY, MoMo, ZaloPay) trên production — hiện chỉ mock.
- Cấu hình hạ tầng Cloud (Load Balancer, Auto-scaling, CDN, DB Failover) — đồ án chỉ chạy local qua Docker Compose.
- End-to-End UI Testing (Cypress/Playwright) — hiện chỉ API-level tests với Jest.
- Nhận diện khuôn mặt khi soát vé — ngoài phạm vi đồ án.

## 5. Rủi ro và ràng buộc

| # | Rủi ro | Mức độ | Giải pháp đề xuất |
|---|---|---|---|
| R1 | **Race condition mua vé**: Nhiều user tranh nhau mua cùng 1 vé cuối → bán lố | 🔴 Nghiêm trọng | Redis Lua Script nguyên tử (LUA_SCRIPT_RESERVE_TICKET) trong `order.controller.js` |
| R2 | **Tải đột biến 80K users**: Server NodeJS quá tải, DB connection pool cạn kiệt | 🔴 Nghiêm trọng | Fixed Window Rate Limiter Redis: 50 req/s/IP, 5 req/10s/user |
| R3 | **Cổng thanh toán timeout/sập**: Kéo dây chuyền sập toàn bộ luồng mua vé | 🟠 Cao | Circuit Breaker (Opossum): timeout 3s, ngưỡng 50%, reset 10s |
| R4 | **Trừ tiền hai lần**: Mạng lag → user nhấn thanh toán 2 lần | 🔴 Nghiêm trọng | Idempotency Key (UUID) lưu trong `orders.idempotency_key` (Unique Index) |
| R5 | **Soát vé offline conflict**: 1 vé bị quét ở 2 thiết bị, thiết bị offline đồng bộ sau → conflict | 🟠 Cao | Hệ thống trả 409 Conflict, không crash; ghi log xung đột thủ công |
| R6 | **CSV dữ liệu rác**: File CSV 10K dòng có dòng lỗi → crash Worker process | 🟡 Trung bình | BullMQ Worker Stream-parse, bỏ qua dòng lỗi, upsert chống trùng |
| R7 | **Đơn hàng bị bỏ quên (không thanh toán)**: Chiếm tồn kho, người khác không mua được | 🟠 Cao | Order Expiry Queue: tự hủy sau 15 phút, cross-check với Payment Gateway |
