# Danh sách Công việc PWA Soát Vé (PWA Task List)

Tài liệu này liệt kê chi tiết các module, chức năng và hướng giải quyết kỹ thuật cho phần Check-in PWA.

---

## 1. Tích hợp Máy Quét QR (QR Scanner Integration)
- **Công việc cần làm**:
  - Dựng giao diện quét camera sử dụng thư viện `html5-qrcode` hoặc `jsqr`.
  - Hỗ trợ bật/tắt flash (nếu trình duyệt thiết bị hỗ trợ) để quét trong điều kiện thiếu sáng của concert tối.
  - Xử lý âm thanh/rung phản hồi (hbeep/vibration) khi quét thành công hoặc thất bại để tăng UX cho nhân sự soát vé.
- **Hướng giải quyết**:
  - Viết helper tự động dừng quét camera khi phát hiện mã QR hợp lệ để tránh quét trùng lặp liên tục một mã vé trong thời gian ngắn.

---

## 2. Lưu trữ Ngoại tuyến IndexedDB (Offline Storage)
- **Công việc cần làm**:
  - Xây dựng database schema trong IndexedDB với 2 store chính:
    - Store `tickets`: `{ id, qr_code, status, checked_in_at }`
    - Store `outbox`: `{ sync_id, ticket_id, qr_code, checked_at, checker_id, synced }`
  - Viết API Client tải danh sách vé từ backend về máy trước giờ diễn (Sync offline list).
- **Hướng giải quyết**:
  - Sử dụng IndexedDB transaction đảm bảo tính nhất quán dữ liệu khi cập nhật trạng thái vé sang `USED` cục bộ đồng thời thêm bản ghi vào `outbox`.

---

## 3. Đồng bộ & Xử lý mất kết nối (Sync & Offline Detection)
- **Công việc cần làm**:
  - Sử dụng API `navigator.onLine` để cập nhật trạng thái kết nối trên header UI theo thời gian thực (hiển thị màu xanh khi online, màu đỏ khi offline).
  - Tích hợp **Service Worker Background Sync API** (hoặc viết fallback cơ chế tự động poll đồng bộ khi phát hiện online trở lại):
    - Đọc dữ liệu từ store `outbox` có trạng thái `synced = false`.
    - Gửi request POST hàng loạt (batch payload) lên server qua endpoint `/api/checkin/sync`.
    - Đánh dấu `synced = true` hoặc xóa các bản ghi outbox sau khi đồng bộ thành công.
- **Hướng giải quyết**:
  - Service Worker sẽ lắng nghe sự kiện kết nối phục hồi và tự động kích hoạt tiến trình đồng bộ ngầm mà nhân viên soát vé không cần thao tác tay.
  - Cập nhật số vé đã check-in thành công trên giao diện máy quét để nhân viên kiểm soát số lượng khán giả đã vào cổng.
