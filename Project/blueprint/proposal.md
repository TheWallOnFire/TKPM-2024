# TicketBox — Project Proposal

## Vấn đề

Các concert âm nhạc lớn tại Việt Nam — Anh Trai Say Hi, Anh Trai Vượt Ngàn Chông Gai, Em Xinh Say Hi, Chị Đẹp Đạp Gió Rẽ Sóng — thu hút hàng chục nghìn khán giả. Quy trình bán vé hiện tại gặp nhiều vấn đề:

### Sụp đổ hệ thống khi mở bán
Website thường sập trong vài phút đầu do 80.000 người truy cập đồng thời. Khán giả bị trừ tiền nhưng không nhận được vé.

### Scalper bot và gian lận
Bot tự động mua hết vé trong vài giây rồi bán lại giá gấp nhiều lần. Khán giả thật không có cơ hội mua vé giá gốc.

### Kênh bán vé rời rạc
Nhiều sự kiện vẫn bán vé qua Zalo OA, Google Form, chuyển khoản — không kiểm soát số lượng real-time, không đảm bảo công bằng, dễ gian lận.

### Soát vé thủ công
Soát vé bằng danh sách giấy gây chậm trễ, sai sót, không xử lý được khi mất mạng tại sân vận động.

---

## Mục tiêu

| # | Mục tiêu | Chỉ số |
|:--|:--|:--|
| 1 | Chịu tải đột biến | ≥ 80.000 người / 5 phút đầu mở bán |
| 2 | Đảm bảo công bằng | Rate limiting + giới hạn vé per-user |
| 3 | Không trừ tiền sai | Idempotency key, mỗi giao dịch xử lý 1 lần |
| 4 | Soát vé offline | QR code + IndexedDB |
| 5 | Quản trị tập trung | Dashboard real-time |
| 6 | Tự động hóa | AI bio, CSV import, thông báo đa kênh |

---

## Người dùng và nhu cầu

### 1. Khán giả (Audience)
Xem concert → Chọn vé → Thanh toán → Nhận QR e-ticket → Check-in tại sự kiện.
Quan trọng nhất: hệ thống không sập, thanh toán an toàn, vé dễ sử dụng.

### 2. Ban tổ chức (Organizer)
Tạo concert → Cấu hình vé → Upload PDF nghệ sĩ → Theo dõi doanh thu → Import khách mời.
Quan trọng nhất: dashboard trực quan, kiểm soát số vé, thống kê real-time.

### 3. Nhân sự soát vé (Checker)
Quét QR → Xác nhận vé → Đồng bộ khi có mạng.
Quan trọng nhất: hoạt động khi mất mạng, không cho vé vào cổng hai lần.

---

## Phạm vi

### In Scope
- Web app cho khán giả (xem, mua vé, nhận e-ticket)
- Admin dashboard (CRUD concert, cấu hình vé, thống kê)
- PWA soát vé với offline support
- Mock payment gateway với Circuit Breaker + Idempotency
- Notification system (email + in-app)
- AI Artist Bio từ PDF
- CSV Guest List import
- SVG seat map tương tác (GA, SVIP, VIP, CAT1, CAT2)
- Rate limiting, caching, RBAC
- Seed data: 4 concerts mẫu
- Docker Compose deployment

### Out of Scope
- Payment gateway thật (VNPAY/MoMo production API)
- Cloud deployment (AWS/GCP)
- Native mobile app (dùng PWA thay thế)
- Hoàn tiền (refund)
- Chọn ghế cụ thể (chỉ chọn zone)

---

## Rủi ro và ràng buộc

| Rủi ro | Giải pháp | Mức độ |
|:--|:--|:--|
| Tranh chấp vé (200 SVIP, nghìn người mua) | Pessimistic locking + Redis atomic decrement | Cao |
| Tải đột biến (80K/5 phút) | Token Bucket rate limiting + Redis cache | Cao |
| Thanh toán timeout | Idempotency key + payment polling | Cao |
| Cổng thanh toán sập | Circuit Breaker + graceful degradation | Trung bình |
| Soát vé mất mạng | IndexedDB + conflict resolution | Trung bình |
| CSV lỗi format | Batch validation + skip invalid rows | Thấp |
| Per-user limit bypass | Redis atomic counter + DB constraint | Cao |

### Ràng buộc
- Đồ án môn học — chạy local bằng Docker
- Mock payment — không giao dịch tiền thật
- AI API cần key — có fallback mock
- Tích hợp CSV một chiều — chỉ đọc file
