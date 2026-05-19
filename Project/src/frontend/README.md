# Web Application (Audience & Admin Dashboard)

Thành phần Frontend Web Application được xây dựng bằng React 18 và Vite, đóng vai trò là giao diện chính cho Khán giả (xem concert, mua vé, xem e-ticket) và Ban tổ chức (Admin dashboard cấu hình vé, theo dõi doanh thu, import khách mời).

---

## 🚀 Nhiệm vụ & Chức năng Cốt lõi

1. **Giao diện Khán giả**:
   - Trang chủ hiển thị danh sách các concert nổi bật kèm trạng thái mở bán.
   - Trang chi tiết concert: hiển thị thông tin, mô tả, tóm tắt tiểu sử nghệ sĩ từ AI, và **sơ đồ ghế SVG tương tác** (chọn khu GA, SVIP, VIP, CAT1, CAT2).
   - Tích hợp kết nối Socket.IO để nhận số lượng vé còn lại cập nhật thời gian thực.
   - Luồng đặt vé và chuyển hướng sang trang thanh toán.
   - Giao diện hiển thị e-ticket chứa mã QR code sau khi mua vé thành công.

2. **Giao diện Admin (Ban tổ chức)**:
   - CRUD Concert và cấu hình chi tiết giá vé, giới hạn vé trên mỗi tài khoản.
   - Dashboard báo cáo trực quan về doanh thu và tỷ lệ lấp đầy (đã bán/tổng số vé).
   - Form upload file PDF nghệ sĩ để kích hoạt xử lý AI Bio.
   - Form upload file CSV danh sách khách mời VIP.

---

## 📁 Thư mục Tài liệu
Chi tiết các đầu việc phát triển giao diện được mô tả tại:
- **[Tài liệu chi tiết các đầu việc Frontend](docs/tasks.md)**

---

## 🛠️ Cách Chạy Local (Không qua Docker)

1. Cài đặt dependencies:
   ```bash
   npm install
   ```

2. Chạy ứng dụng ở chế độ dev:
   ```bash
   npm run dev
   ```

3. Mở trình duyệt và truy cập [http://localhost:5173](http://localhost:5173).
