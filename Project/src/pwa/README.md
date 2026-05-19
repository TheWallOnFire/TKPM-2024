# Check-in Mobile PWA (Soát Vé Offline)

Ứng dụng Progressive Web App (PWA) dành riêng cho nhân sự soát vé tại cổng sự kiện. Được thiết kế tối ưu để có thể hoạt động hoàn toàn ngoại tuyến (offline) trong môi trường sân vận động chập chờn sóng mạng, sử dụng bộ nhớ IndexedDB cục bộ và tự động đồng bộ lại khi có kết nối Internet.

---

## 🚀 Nhiệm vụ & Chức năng Cốt lõi

1. **Hoạt động Offline hoàn toàn**: Sử dụng Service Worker để cache app shell và IndexedDB để lưu trữ danh sách vé hợp lệ.
2. **Quét QR Code soát vé**: Tích hợp camera điện thoại để quét mã QR trên e-ticket của khán giả (qua thư viện như `html5-qrcode` hoặc `jsqr`).
3. **Kiểm tra trạng thái vé**:
   - Đối chiếu mã vé với dữ liệu cục bộ trong IndexedDB.
   - Báo lỗi ngay lập tức nếu vé không hợp lệ hoặc đã được quét trước đó (USED).
4. **Đồng bộ tự động (Background Sync)**: Lưu lại các lượt quét offline vào Outbox Queue và đẩy lên API Server khi có kết nối Internet trở lại.

---

## 📁 Thư mục Tài liệu
Chi tiết các đầu việc phát triển PWA soát vé được mô tả tại:
- **[Tài liệu chi tiết các đầu việc PWA](docs/tasks.md)**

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

3. Mở trình duyệt trên điện thoại hoặc giả lập mobile qua Chrome DevTools [http://localhost:5173](http://localhost:5173) để kiểm thử tính năng camera và offline mode.
