# Danh sách Công việc Backend (Backend Task List)

Tài liệu này liệt kê chi tiết các module, chức năng, API endpoint cần viết và hướng giải quyết kỹ thuật cho phần Backend.

---

## 1. Module Auth & Authorization (Xác thực & Phân quyền)
- **Công việc cần làm**:
  - Dựng bảng `users` trong database.
  - Viết API Đăng ký (`POST /api/auth/register`) mã hóa mật khẩu bằng `bcrypt`.
  - Viết API Đăng nhập (`POST /api/auth/login`) sinh mã `JWT` token chứa `{ userId, role }`.
  - Viết middleware xác thực token (`authenticate`) và middleware kiểm tra vai trò (`authorize([roles])`).
- **Hướng giải quyết**:
  - Tích hợp middleware `rate-limit` trên API đăng nhập (tối đa 5 lần thử/phút/IP) để tránh brute-force.

---

## 2. Module Concert & Inventory (Quản lý Concert & Kho Vé)
- **Công việc cần làm**:
  - Viết các API CRUD Concert (chỉ `ORGANIZER` được phép thêm, sửa, xóa).
  - API lấy danh sách Concert (`GET /api/concerts`) và chi tiết Concert (`GET /api/concerts/:id`).
  - Viết API khởi tạo/nạp kho vé lên Redis khi một Concert được publish.
- **Hướng giải quyết**:
  - Áp dụng **Cache-Aside** trên các API GET Concert. Lưu cache trên Redis với TTL 5-10 phút.
  - Khi concert bị sửa đổi, xóa cache tương ứng trên Redis để đồng bộ dữ liệu mới nhất.

---

## 3. Module Order & Payment (Đặt vé, Giữ vé & Thanh toán)
- **Công việc cần làm**:
  - Viết API tạo đơn hàng (`POST /api/orders`):
    - Đọc header `Idempotency-Key` và đối chiếu trên Redis.
    - Chạy **Lua Script** để trừ kho vé trên Redis và kiểm tra giới hạn per-user một cách nguyên tử.
    - Tạo order trạng thái `PENDING` trong DB và trả về payment URL.
  - Viết webhook tiếp nhận kết quả thanh toán từ cổng thanh toán giả lập (`POST /api/payments/webhook`):
    - Kiểm tra checksum/signature.
    - Nếu thành công: Cập nhật đơn hàng thành `PAID`, tạo vé (`tickets`) với QR code ngẫu nhiên, phát sự kiện Socket.IO để cập nhật số lượng vé thực tế cho các client đang xem.
    - Nếu thất bại/timeout: Cập nhật đơn hàng thành `FAILED`/`EXPIRED`, chạy Lua script hoàn lại số lượng vé về kho Redis.
- **Hướng giải quyết**:
  - Sử dụng hàng đợi **BullMQ** để quét các order `PENDING` quá 10 phút chưa thanh toán để tự động hết hạn và hồi vé về kho.
  - Sử dụng thư viện `opossum` làm Circuit Breaker khi gọi cổng thanh toán.

---

## 4. Module Check-in (Soát vé & Đồng bộ Offline)
- **Công việc cần làm**:
  - Viết API đồng bộ danh sách soát vé offline (`POST /api/checkin/sync` - chỉ dành cho `CHECKER`):
    - Nhận danh sách check-in offline từ PWA gửi lên.
    - Chạy logic xử lý xung đột:
      - Kiểm tra xem vé đã được check-in trực tuyến trước thời điểm quét offline hay chưa.
      - Ghi nhận trạng thái `USED` cho vé hợp lệ.
      - Log log xung đột và tạo thông báo nếu phát hiện một vé bị quét trùng lặp tại nhiều nơi.
- **Hướng giải quyết**:
  - Chạy giao dịch DB (Database Transaction) cô lập cho từng lô bản ghi đồng bộ gửi lên để tránh race condition trên database chính.

---

## 5. Module AI Artist Bio (Xử lý Artist Bio bằng AI)
- **Công việc cần làm**:
  - Viết API upload PDF thông tin nghệ sĩ (`POST /api/concerts/:id/upload-pdf` - dành cho `ORGANIZER`):
    - Lưu PDF tạm thời.
    - Đẩy một Job xử lý vào hàng đợi `ai-bio-queue` của BullMQ.
    - Trả về mã HTTP `202 Accepted` ngay lập tức.
  - Viết Worker xử lý job `ai-bio-queue`:
    - Sử dụng `pdf-parse` trích xuất nội dung văn bản.
    - Clean text, giới hạn kí tự và gửi prompt đến Google Gemini API.
    - Nhận kết quả và cập nhật trường `artist_bio` trong bảng `concerts`.
- **Hướng giải quyết**:
  - Sử dụng stream đọc file để tránh ngốn RAM khi file PDF lớn. Có phương án Mock AI fallback nếu API key bị giới hạn.

---

## 6. Module CSV Import (Import danh sách khách mời VIP)
- **Công việc cần làm**:
  - Viết API upload file CSV Guest List (`POST /api/concerts/:id/import-guests`).
  - Đẩy Job vào hàng đợi `csv-import-queue` của BullMQ.
  - Viết Worker xử lý CSV:
    - Đọc file từng dòng.
    - Kiểm tra trùng lặp email/phone của khách mời trong DB.
    - Thực hiện bulk insert (nhập hàng loạt) theo lô 500 dòng một lần để tối ưu hóa truy vấn Database.

---

## 7. Tài liệu hóa API (Swagger API Documentation)
- **Công việc cần làm**:
  - Tích hợp `swagger-jsdoc` và `swagger-ui-express` vào Express app.
  - Viết chú thích `@openapi` / JSDoc tại mỗi file module route (ví dụ: auth, concerts, orders, checkin) để tự động generate JSON OpenAPI specs.
  - Cấu hình route `/api-docs` chỉ phục vụ ở môi trường development hoặc yêu cầu xác thực cơ bản (Basic Auth) ở production.
- **Hướng giải quyết**:
  - Duy trì viết JSDoc đồng hành cùng code mới để đảm bảo tài liệu API luôn luôn khớp với code thực tế.

