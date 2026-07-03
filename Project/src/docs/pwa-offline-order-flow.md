# Luồng tạo đơn hàng offline trên PWA

## 1. Bối cảnh

Nhiều thiết bị/nhân viên cùng tạo đơn hàng khi không có mạng, sau đó đồng bộ lên server khi có mạng trở lại. Hệ thống dùng **UUID sinh ở client** làm ID đơn hàng để không phải chờ server cấp ID.

## 2. Các thành phần PWA cần dùng

| Thành phần native (mobile app) | Tương đương trên PWA |
|---|---|
| SQLite (lưu dữ liệu local) | **IndexedDB** (nên dùng wrapper như Dexie.js hoặc idb) |
| Luôn chạy được offline | **Service Worker** + **Cache Storage API** (cache HTML/CSS/JS) |
| Tự động sync khi có mạng | **Background Sync API** (chỉ Chrome/Android) |
| Sinh UUID | `crypto.randomUUID()` — không đổi so với native |
| Gửi request lên server | **Fetch API** trong Service Worker |

## 3. Luồng đầy đủ (8 bước)

1. **Tạo đơn offline** — User bấm "Tạo đơn hàng" trên thiết bị không có mạng.
2. **Sinh UUID độc lập** — App tự gọi `crypto.randomUUID()` (hoặc UUIDv7), không cần hỏi server.
3. **Lưu vào IndexedDB** kèm metadata đồng bộ:
   ```
   order {
     id: "01H8X...A2F",
     status: "pending_sync",
     version: 1,
     updated_at: "...",
     device_id: "device_A",
     items: [...]
   }
   ```
4. **Phát hiện có mạng trở lại** — qua sự kiện `online`, hoặc Background Sync API (nếu hỗ trợ).
5. **Gửi từng order trong sync queue** — `POST /orders { id, items, version, device_id }`, có retry nếu lỗi.
6. **Server kiểm tra idempotency theo UUID** — `INSERT ... ON CONFLICT (id) DO NOTHING/UPDATE`, tránh tạo trùng đơn khi request bị gửi lại.
7. **Xử lý xung đột (nếu có)** — khi 2 thiết bị cùng sửa 1 đơn, áp dụng:
   - *Last-write-wins*: so `updated_at`, bản mới hơn thắng.
   - *Field-level merge*: merge từng trường nếu không đụng nhau.
   - *Conflict cho user chọn*: giữ cả 2 bản, để người dùng/admin quyết định.
8. **Đồng bộ ngược lại mọi thiết bị liên quan** — qua push/WebSocket/polling, cập nhật `status: "synced"`.

## 4. Khác biệt quan trọng giữa Android/Chrome và iOS Safari

| Khía cạnh | Chrome/Android | Safari/iOS |
|---|---|---|
| Background Sync API | Hỗ trợ — sync tự động ngầm | **Không hỗ trợ**, không có lộ trình triển khai |
| Sync khi đóng app | Có thể chạy ngầm | Không chạy — chỉ sync khi user tự mở lại app |
| Giới hạn lưu trữ | Cao, ổn định | Cache API giới hạn ~50MB; có thể tự xóa cache/IndexedDB nếu app không dùng vài tuần |
| Độ tin cậy dữ liệu pending lâu dài | Cao | Thấp hơn — rủi ro mất dữ liệu pending nếu user lâu không mở app |

## 5. Chiến lược sync 3 lớp (bắt buộc nếu cần hỗ trợ iOS)

Không thể chỉ dựa vào Background Sync API. Cần kết hợp:

1. **Lớp 1 — Background Sync API**: tự động cho Chrome/Android. Best-case, không phải cơ chế chính.
2. **Lớp 2 — Sync khi app quay lại foreground** (hoạt động trên mọi nền tảng):
   ```javascript
   document.addEventListener('visibilitychange', () => {
     if (document.visibilityState === 'visible') syncPendingOrders();
   });
   window.addEventListener('online', () => syncPendingOrders());
   ```
3. **Lớp 3 — Nút "Sync Now" thủ công + hiển thị trạng thái pending rõ ràng** trong UI (ví dụ: badge "3 đơn chưa đồng bộ"). Đây là lưới an toàn cuối cùng, đặc biệt cần thiết trên iOS.

## 6. Khuyến nghị

- Luôn hiển thị rõ trạng thái đồng bộ cho người dùng (đã sync / đang chờ / lỗi).
- Nếu nhắm tới iOS là nền tảng chính và cần background sync ổn định, cân nhắc native app hoặc hybrid (Capacitor/React Native) thay vì PWA thuần.
- Định kỳ nhắc người dùng mở app (qua push notification, nếu được cấp quyền) để giảm rủi ro mất dữ liệu pending trên iOS.
