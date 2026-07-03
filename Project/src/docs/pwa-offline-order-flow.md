# Luồng soát vé offline trên PWA (Offline Check-in)

## 1. Bối cảnh
Nhiều thiết bị/nhân viên soát vé cùng thực hiện nhiệm vụ quét mã QR tại các cổng sự kiện khi mạng internet bị rớt hoặc chập chờn. Sau đó, dữ liệu soát vé phải được đồng bộ (sync) lên server khi mạng ổn định trở lại. Hệ thống cần giải quyết bài toán chống vé giả lọt qua nhiều cổng và đồng bộ chính xác thời gian thực khách vào sân.

## 2. Các thành phần PWA cần dùng

| Thành phần native (mobile app) | Tương đương trên PWA |
|---|---|
| SQLite (lưu dữ liệu local) | **IndexedDB** (lưu bản sao danh sách vé hợp lệ tải từ server về) |
| Luôn chạy được offline | **Service Worker** + **Cache Storage API** (cache HTML/CSS/JS) |
| Tự động sync khi có mạng | **Background Sync API** (chỉ Chrome/Android) |
| Sinh ID / Bắt thời gian | Gọi `Date.now()` để lấy timestamp chuẩn thời điểm quét |
| Gửi request lên server | **Fetch API** kết hợp logic Retry trong Service Worker |

## 3. Luồng đầy đủ (8 bước)
1. **Tải dữ liệu ban đầu & Cập nhật định kỳ (Polling):** Khi có mạng, nhân viên đăng nhập, PWA tải toàn bộ mã vé hợp lệ về lưu vào IndexedDB. Sau đó, **PWA sẽ liên tục đồng bộ ngầm bản sao danh sách vé mới cập nhật mỗi 30 phút** để bắt kịp các vé vừa được khách hàng mua sát giờ biểu diễn (late-purchase tickets).
2. **Chuyển chế độ Offline:** Khi rớt mạng, PWA tự động ngắt API, dùng dữ liệu IndexedDB để đối chiếu vé.
3. **Quét vé Offline:** Khi nhân viên quét QR, PWA tìm vé trong IndexedDB cục bộ.
4. **Lưu lịch sử quét cục bộ:** Nếu hợp lệ, đánh dấu vé là "Đã sử dụng", ghim timestamp quét và đẩy vào hàng đợi chờ đồng bộ (Sync Queue) trên máy.
5. **Phát hiện có mạng trở lại:** Qua sự kiện `online`, hoặc Background Sync API.
6. **Đồng bộ dữ liệu (Bulk Upload):** Gửi toàn bộ dữ liệu trong Sync Queue lên Server (`POST /api/checkin/bulk`).
7. **Xử lý xung đột (First Scan Wins):** Nếu kẻ gian in 1 vé làm 2 bản và quét ở 2 máy offline, Server sẽ nhận 2 record cho cùng 1 vé. Server sẽ ưu tiên giữ lại lịch sử có `timestamp` sớm nhất, từ chối record đến sau.
8. **Cập nhật ngược lại PWA:** Server trả về danh sách vé chuẩn mới nhất, PWA cập nhật lại IndexedDB để khớp với nguồn dữ liệu gốc.

## 4. Khác biệt quan trọng giữa Android/Chrome và iOS Safari

| Khía cạnh | Chrome/Android | Safari/iOS |
|---|---|---|
| Background Sync API | Hỗ trợ — sync tự động ngầm khi có mạng | **Không hỗ trợ**, không có lộ trình triển khai |
| Sync khi đóng app | Có thể chạy ngầm đẩy log soát vé | Không chạy — chỉ sync khi user tự mở lại app |
| Giới hạn lưu trữ | Lớn, đủ chứa hàng chục nghìn vé | Cache API giới hạn ~50MB; có thể bị hệ điều hành dọn dẹp |

## 5. Chiến lược sync 3 lớp (bắt buộc nếu cần hỗ trợ iOS)
Vì Safari không tự đồng bộ ngầm được, cần thiết kế 3 lớp an toàn:
1. **Lớp 1 — Background Sync API**: Dành riêng cho Chrome/Android.
2. **Lớp 2 — Sync khi app quay lại foreground**:
   ```javascript
   document.addEventListener('visibilitychange', () => {
     if (document.visibilityState === 'visible') syncCheckinQueue();
   });
   window.addEventListener('online', () => syncCheckinQueue());
   ```
3. **Lớp 3 — Nút "Đồng bộ thủ công" (Sync Now)**: Hiển thị ngay trên UI soát vé kèm thông báo "Đang kẹt 15 vé chưa đồng bộ". Cực kỳ quan trọng với nhân viên dùng iPhone.

## 6. Khuyến nghị
- **Mạng LAN nội bộ:** Chiến lược "First Scan Wins" chỉ có tác dụng *sau khi* đồng bộ. Trong lúc offline, vé copy vẫn lọt qua 2 cổng khác nhau. Nếu muốn bảo mật tuyệt đối, phải dùng mạng LAN để các máy quét tự đồng bộ với nhau mà không cần Internet.
- **Xử lý Token JWT:** Nếu nhân viên offline quá lâu, token hết hạn, khi sync server sẽ báo 401. Cần yêu cầu đăng nhập lại rồi mới sync tiếp, **tuyệt đối không xóa IndexedDB** khi gặp lỗi 401.


# Schema & Flow

Để thực hiện luồng quét vé hỗ trợ cả Online và Offline Sync trên PWA, hệ thống được thiết kế chặt chẽ xoay quanh **4 bảng Schema chính**:

### 1. Bảng lưu vết quét vé: `check_in_sync` (Trái tim của tính năng Offline)
Đây là bảng quan trọng nhất để PWA có thể hoạt động offline và giải quyết xung đột (conflict resolution).
- **Khi Online**: Quét vé phát là Server ghi nhận ngay lập tức, `is_synced` = true.
- **Khi Offline**: Ứng dụng PWA (dùng IndexedDB) sẽ lưu lại chính xác thời điểm quét `checked_at`. Khi có mạng lại, lô dữ liệu này được đẩy lên Server. 
- Nhờ lưu lại `checked_at` (thời điểm quét thực tế) và `synced_at` (thời điểm đồng bộ lên mạng), Server có thể áp dụng chiến thuật **"First Scan Wins"**: Nếu có 2 nhân viên soát vé offline cùng quét 1 mã vé ở 2 cửa khác nhau, ai có `checked_at` sớm hơn sẽ được tính là hợp lệ, người kia bị báo lỗi vé trùng.
- Bảng này liên kết với: `ticket_id` (nếu quét vé mua) hoặc `guest_id` (nếu quét khách VIP).

- Attribute:
    - sync_id: PK
    - checked_at: exact timestamp when the QR was scanned on device
    - synced_at: timestamp when it successfully reached the server
    - device_id: identifying which offline device scanned it
    - is_synced: boolean indicating sync status
    - ticket_id: FK (if scanning a purchased ticket)
    - guest_id: FK (if scanning a VIP guest list QR)
    - checker_id: FK (which staff member performed the scan)

### 2. Bảng trạng thái vé mua: `tickets`
- Chứa mã `qr_code` để PWA dùng camera đọc ra.
- Khi một record đồng bộ thành công vào `check_in_sync`, hệ thống sẽ cập nhật trạng thái bên bảng này:
  - `status`: Chuyển từ `VALID` sang `USED`.
  - `checked_in_at`: Cập nhật thời điểm vào cổng.
  - `checked_in_by`: Ghi nhận `checker_id` của nhân viên đã soát cái vé này.

- Attribute:
    - ticket_id: PK
    - order_id: FK
    - ticket_type_id: FK
    - user_id: FK
    - qr_code: unique string for scanning
    - status: ticket status (VALID, USED, CANCELLED)
    - checked_in_at: timestamp
    - checked_in_by: FK (checker_id)

### 3. Bảng khách mời: `guest_list`
- Hoạt động tương tự bảng `tickets`. Nếu người tham gia là Khách VIP (sử dụng vé mời), mã QR của họ sẽ khớp với `id` trong bảng này. 
- Record trong bảng `check_in_sync` sẽ điền vào cột `guest_id` thay vì `ticket_id`.
- Trạng thái khách mời (`status`) sẽ chuyển từ `PENDING` sang `CHECKED_IN`.

- Attribute:
    - guest_list_id: PK
    - concert_id: FK
    - guest_name: name
    - guest_email: email
    - guest_phone: phone
    - sponsor_name: sponsor
    - zone: default VIP
    - status: status (PENDING, SENT, CONFIRMED, CHECKED_IN)
    - csv_batch_id: bulk import tracking

### 4. Bảng phân quyền nhân viên: `checker_assignments`
- Trước khi cho phép PWA quét vé và đồng bộ, hệ thống phải kiểm tra xem nhân viên (`checker_id`) có thực sự được phân công gác cổng cho sự kiện đó (`concert_id`) hay không.
- Tránh trường hợp nhân viên của sự kiện A sang quét trộm vé của sự kiện B.

- Attribute:
    - assignment_id: PK
    - checker_id: FK (references users)
    - concert_id: FK (references concerts)
    - assigned_by: FK (organizer/admin who assigned them)

## 5. PWA Local Schema (IndexedDB / Dexie.js)
Để PWA hoạt động offline mượt mà, trình duyệt cần lưu trữ một phiên bản schema thu gọn trong IndexedDB (Local Storage).

### Bảng `offline_tickets` (Dữ liệu tải về trước sự kiện)
- Dùng để ứng dụng biết được QR code này có hợp lệ không ngay cả khi rớt mạng.
- Attribute:
    - qr_code: PK (Indexed)
    - ticket_id / guest_id: ID thực tế của vé/khách trên Server
    - type: TICKET hoặc GUEST
    - status: VALID, USED, CANCELLED

### Bảng `sync_queue` (Hàng đợi đồng bộ)
- Tương đương với bảng `check_in_sync` trên Server. Mỗi lần quét offline sẽ insert vào đây. Khi có mạng sẽ bốc từng dòng gửi lên Server để phân giải xung đột.
- Attribute:
    - local_id: PK (Auto-increment)
    - qr_code: mã QR quét được
    - checked_at: thời gian quét thực tế (để so sánh First Scan Wins)
    - checker_id: ID nhân viên soát vé
    - status: PENDING (Đang chờ đồng bộ) hoặc FAILED (Lỗi khi đồng bộ)

## Tóm tắt luồng hoạt động
1. **Quét vé:** PWA dùng thiết bị quét mã QR của khách hàng.
2. **Lưu trữ:** Nếu không có kết nối internet, PWA lưu dữ liệu quét (kèm timestamp `checked_at`) vào IndexedDB nội bộ.
3. **Gửi dữ liệu:** Khi kết nối internet khôi phục, PWA tự động (hoặc do nhân viên bấm Sync) gửi gói dữ liệu lên Server.
4. **Kiểm tra quyền hạn:** Server kiểm tra bảng `checker_assignments` để xác thực quyền soát vé của nhân viên.
5. **Ghi nhận & Giải quyết xung đột:** Server ghi log vào `check_in_sync` và áp dụng First Scan Wins nếu có trùng lặp.
6. **Cập nhật trạng thái:** Server cập nhật `status = USED` bên bảng `tickets` hoặc `guest_list`.
