# Đặc tả: Luồng Soát Vé Offline & Đồng Bộ Dữ Liệu

## 1. Mô tả
Tính năng này đảm bảo nhân sự soát vé có thể làm việc liên tục tại sân vận động ngay cả khi kết nối mạng chập chờn hoặc mất hoàn toàn, sử dụng PWA và IndexedDB để xác thực vé tại chỗ và đồng bộ sau đó.

---

## 2. Luồng xử lý chính

### Khi có mạng (Online):
1. Thiết bị soát vé (PWA) tải danh sách toàn bộ mã vé hợp lệ của concert hiện tại về lưu trữ trong **IndexedDB** cục bộ của trình duyệt.
2. Khi nhân viên quét mã QR trên vé của khách hàng:
   - App đọc mã QR và truy vấn IndexedDB.
   - Nếu vé hợp lệ và chưa check-in: Đánh dấu trạng thái vé là `USED` trong DB nội bộ và báo check-in thành công.
   - Nếu vé đã quét: Báo cảnh báo vé đã sử dụng.

### Khi mất mạng (Offline):
1. Nhân viên vẫn quét QR bình thường. App đối chiếu với dữ liệu IndexedDB đã tải trước đó.
2. Kết quả quét (vé ID, thời gian quét `checked_in_at`, Checker ID) được lưu vào bảng tạm **Outbox Store** trong IndexedDB.
3. Khi thiết bị có kết nối mạng trở lại:
   - PWA phát hiện sự kiện kết nối (`online` event) hoặc kích hoạt Service Worker Background Sync.
   - App gửi gói tin chứa danh sách Outbox lên endpoint backend `/api/checkin/sync`.

### Phía Server xử lý đồng bộ:
1. Server mở Database Transaction.
2. Kiểm tra từng vé trong Outbox:
   - Nếu vé chưa được check-in trên server: Đánh dấu vé đã sử dụng trong Postgres.
   - Nếu vé đã được check-in trực tuyến trước thời điểm quét offline: Ghi nhận sự kiện **Conflict (Xung đột)** vào bảng `checkin_conflicts` để ban tổ chức kiểm tra gian lận (1 vé bị quét ở 2 cổng khác nhau).
3. Trả về kết quả xác nhận cho PWA để làm sạch Outbox Store.

---

## 3. Kịch bản lỗi & Xử lý sự cố

### Kịch bản 1: Mất mạng đột ngột khi đang gửi gói đồng bộ sync
- **Xử lý**: Sử dụng cơ chế báo nhận (Acknowledgement). IndexedDB chỉ xóa bản ghi outbox sau khi nhận được phản hồi thành công `HTTP 200 OK` kèm danh sách ID vé đã xử lý từ Server. Nếu không nhận được phản hồi, logs vẫn nằm trong outbox để chuẩn bị cho lần sync tiếp theo.

### Kịch bản 2: Vé bị quét 2 lần ở trạng thái ngoại tuyến trên 2 máy quét khác nhau
- **Xử lý**: Khi đồng bộ lên server, server sẽ check thời gian quét (`checked_in_at`). Máy quét nào quét trước sẽ được tính là hợp lệ. Máy quét quét sau sẽ bị đánh dấu xung đột trong hệ thống, ghi nhận logs phục vụ điều tra của ban tổ chức.

---

## 4. Ràng buộc hệ thống
- **Dung lượng IndexedDB**: Đủ lưu trữ thông tin cơ bản (ID vé, mã QR băm, trạng thái) cho tối đa 100,000 vé (~10MB, hoàn toàn nằm trong hạn mức bộ nhớ trình duyệt).
- **Conflict Resolution Rule**: Nguyên tắc First-Scan-Win (Thời gian quét sớm nhất trên thiết bị thực tế sẽ thắng).

---

## 5. Tiêu chí chấp nhận (Acceptance Criteria)
- [ ] Chạy PWA ở chế độ Offline (ngắt kết nối mạng): quét vé hợp lệ thành công, lưu log vào IndexedDB.
- [ ] Bật lại kết nối mạng: PWA tự động gửi POST request sync và xoá sạch bảng Outbox nội bộ.
- [ ] Trường hợp vé quét trùng lặp: Hệ thống lưu lịch sử quét trùng vào bảng `checkin_conflicts` trong DB.
