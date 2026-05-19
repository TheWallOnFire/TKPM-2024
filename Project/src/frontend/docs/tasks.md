# Danh sách Công việc Frontend (Frontend Task List)

Tài liệu này liệt kê chi tiết các trang, component và hướng giải quyết kỹ thuật cho phần Web App.

---

## 1. Hệ thống Auth & Routing (Định tuyến & Bảo mật)
- **Công việc cần làm**:
  - Dựng form đăng ký/đăng nhập với validation đầy đủ (email, password độ dài tối thiểu).
  - Lưu JWT token vào `localStorage` hoặc `sessionStorage`.
  - Cài đặt React Router với Route Guards để kiểm soát truy cập:
    - Các route `/admin/*` chỉ cho phép role `ORGANIZER`.
    - Route `/checkout/*` yêu cầu tài khoản đã đăng nhập.
- **Hướng giải quyết**:
  - Viết `useAuth` hook để quản lý trạng thái đăng nhập toàn cục thông qua React Context.

---

## 2. Giao diện trang Khách hàng (Audience UI)
- **Công việc cần làm**:
  - **Trang chủ (`/`)**: Hiển thị danh sách concert (card view) lấy từ API backend (có áp dụng cache-aside).
  - **Trang chi tiết concert (`/concerts/:id`)**:
    - Hiển thị thông tin chung, mô tả chi tiết, ảnh cover.
    - Hiển thị phần tiểu sử nghệ sĩ được generate bởi AI (`artist_bio`).
    - Nhúng sơ đồ ghế SVG tương tác. Khi click vào từng khu vực (SVIP, VIP, GA, CAT1, CAT2) trên SVG, hiển thị bảng chọn số lượng vé và giá tương ứng.
  - **Trang checkout & thanh toán (`/checkout`)**:
    - Nhận thông tin vé đã chọn.
    - Tự động sinh `Idempotency-Key` dạng UUID và gửi request tạo order.
    - Hiển thị trạng thái chờ thanh toán hoặc chuyển hướng sang cổng MoMo/VNPAY.
  - **Trang vé của tôi (`/my-tickets`)**:
    - Hiển thị danh sách vé đã mua kèm QR Code sinh ra từ mã code của vé.
- **Hướng giải quyết**:
  - Tích hợp **Socket.IO client** tại trang chi tiết concert. Khi nhận event `ticketUpdate` từ server, cập nhật ngay lập tức số lượng vé còn lại của từng loại vé trên UI mà không cần tải lại trang.

---

## 3. Giao diện trang Quản trị (Admin Dashboard UI)
- **Công việc cần làm**:
  - **Trang thống kê chung (`/admin/dashboard`)**:
    - Hiển thị biểu đồ doanh thu và lượng vé đã bán cho từng concert.
  - **Trang quản lý concert (`/admin/concerts`)**:
    - Form tạo mới và chỉnh sửa concert.
    - Cấu hình số lượng vé, giá tiền và giới hạn mua per-user cho từng loại vé.
    - Khu vực upload Press Kit PDF cho nghệ sĩ.
    - Khu vực upload file CSV danh sách khách mời VIP.
- **Hướng giải quyết**:
  - Khi admin submit file CSV/PDF, hiển thị tiến độ tải lên và thông báo "Hệ thống đang xử lý file ngầm, vui lòng theo dõi thông báo" thay vì chặn giao diện người dùng.
