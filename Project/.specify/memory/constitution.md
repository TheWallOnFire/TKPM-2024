# TicketBox — Project Constitution

> Tài liệu này thiết lập các **nguyên tắc cốt lõi (core principles)** chi phối mọi quyết định thiết kế và cài đặt trong đồ án TicketBox. Mọi tài liệu trong `blueprint/` (proposal, design, specs) và toàn bộ source code trong `src/` phải tuân thủ và có thể truy vết ngược về các nguyên tắc dưới đây. Khi có mâu thuẫn giữa một quyết định kỹ thuật và constitution, constitution thắng — trừ khi nhóm ghi lại lý do ngoại lệ rõ ràng trong ADR (Architecture Decision Record).

## 1. Mục đích

Constitution không mô tả *cách* hệ thống hoạt động (đó là việc của `design.md` và `specs/`). Nó mô tả *nguyên tắc bất biến* mà mọi giải pháp — dù là rate limiting, circuit breaker, idempotency, hay caching — đều phải phục vụ. Đây là bộ lọc để nhóm tự hỏi trước khi thêm bất kỳ tính năng hay cơ chế nào: *"Điều này có vi phạm nguyên tắc nào không?"*

## 2. Các nguyên tắc cốt lõi

### Nguyên tắc I — Không có vé nào được bán hai lần (Correctness over Availability)
Trong mọi tình huống tranh chấp — hai request đến cùng lúc, retry sau timeout, hay race condition dưới tải cao — hệ thống thà **từ chối một giao dịch** còn hơn **bán trùng một chỗ ngồi hoặc trừ tiền hai lần**. Tính đúng đắn của dữ liệu vé và giao dịch tài chính được ưu tiên tuyệt đối so với việc luôn luôn phản hồi thành công.
- Mọi thao tác ghi vào trạng thái vé (đặt vé, xác nhận thanh toán, check-in) phải có cơ chế khóa hoặc kiểm tra tính duy nhất tường minh (transaction, optimistic/pessimistic lock, unique constraint, idempotency key).
- Không được "xử lý ngầm rồi sửa sau" đối với dữ liệu vé/tiền — sai sót phải được chặn tại thời điểm ghi, không phải phát hiện bằng batch job dọn dẹp.

### Nguyên tắc II — Công bằng giữa khán giả thật (Fairness by Design)
Cơ chế chống tải đột biến và chống bot phải bảo vệ khán giả thật khỏi bị chèn ép bởi request tự động, nhưng **không được đánh đổi bằng trải nghiệm tệ cho người dùng hợp lệ**. Một hệ thống chặn được bot nhưng khiến người dùng thật cũng không mua được vé là thất bại, không phải thành công.
- Giới hạn tải (rate limiting) áp dụng theo định danh người dùng/phiên, không chỉ theo IP.
- Giới hạn số vé/tài khoản phải đúng ở mức toàn hệ thống (across tất cả đơn hàng đã thanh toán), không thể lách bằng nhiều request hoặc nhiều đơn hàng nhỏ đồng thời.
- Khi hệ thống quá tải, phản hồi cho người dùng phải rõ ràng (ví dụ: hàng đợi, thông báo thử lại) thay vì lỗi mơ hồ hoặc treo vô thời hạn.

### Nguyên tắc III — Suy giảm có kiểm soát, không sụp đổ dây chuyền (Graceful Degradation)
Sự cố ở một thành phần phụ thuộc (cổng thanh toán, mạng tại địa điểm tổ chức, hệ thống CSV của nhãn hàng) **không được phép kéo sập các chức năng không liên quan**. Mỗi điểm tích hợp bên ngoài phải được xử lý với giả định rằng nó *sẽ* lỗi, không phải "nếu" nó lỗi.
- Cổng thanh toán lỗi → xem thông tin concert, số vé còn lại vẫn hoạt động bình thường; chỉ luồng thanh toán bị ảnh hưởng, có cơ chế phát hiện và ngắt tạm thời (circuit breaker) thay vì để mỗi request đều chờ timeout đầy đủ.
- Mất mạng tại cổng soát vé → nhân sự vẫn ghi nhận được check-in cục bộ, đồng bộ lại khi có mạng, không mất dữ liệu và không cho vé vào cổng hai lần sau khi đồng bộ.
- Tích hợp CSV khách mời lỗi định dạng hoặc trùng dữ liệu → không làm gián đoạn hệ thống đang chạy; file lỗi bị cách ly và báo cáo, không chặn toàn bộ luồng nhập liệu.

### Nguyên tắc IV — Phân quyền tối thiểu cần thiết (Least Privilege Access)
Ba nhóm người dùng — khán giả, ban tổ chức, nhân sự soát vé — chỉ được cấp đúng quyền cần cho vai trò của họ, kiểm tra tại **mọi điểm truy cập** (API endpoint, trang admin, mobile app), không chỉ ở giao diện.
- Không có "quyền ẩn" đạt được bằng cách gọi thẳng API mà bỏ qua kiểm tra ở tầng UI.
- Trang admin và endpoint quản trị phải được bảo vệ độc lập với việc ẩn/hiện trên giao diện.
- Nhân sự soát vé chỉ có quyền chức năng quét QR — không có quyền xem doanh thu, sửa concert, hay truy cập dữ liệu khán giả ngoài phạm vi cần thiết để xác nhận vé.

### Nguyên tắc V — Đọc nhiều, ghi ít, cache có chủ đích (Read-Heavy Optimization)
Trang danh sách và chi tiết concert được đọc với tần suất cực cao nhưng thay đổi chậm, còn số vé còn lại thay đổi liên tục nhưng chỉ cần **đủ mới**, không cần tuyệt đối real-time ở mọi thời điểm. Chiến lược cache phải phân biệt rõ hai loại dữ liệu này, không cache đồng nhất mọi thứ với cùng một TTL.
- Dữ liệu tĩnh/ít đổi (thông tin concert, nghệ sĩ, sơ đồ chỗ ngồi): cache dài hạn.
- Dữ liệu động (số vé còn lại): cache ngắn hạn hoặc invalidate chủ động ngay khi có giao dịch thành công — không để người dùng thấy "còn vé" khi thực tế đã hết.
- Không đánh đổi Nguyên tắc I để lấy hiệu năng: cache chỉ phục vụ hiển thị, **không bao giờ** là nguồn sự thật (source of truth) khi xác nhận một giao dịch đặt vé.

### Nguyên tắc VI — Kiến trúc mở rộng được, không thiết kế cứng (Extensibility over Premature Optimization)
Hệ thống phải dễ bổ sung mà không cần đại tu, đặc biệt ở các điểm đã biết trước sẽ mở rộng: kênh thông báo mới (Zalo OA, SMS), loại vé mới, nguồn tích hợp khách mời mới. Tuy nhiên, việc mở rộng chỉ áp dụng ở những nơi yêu cầu đã nêu rõ — nhóm không cần tổng quát hóa những phần không được yêu cầu.
- Thông báo: thiết kế theo hướng có thể thêm kênh mới bằng cách thêm một adapter/handler, không sửa logic nghiệp vụ cốt lõi.
- Tích hợp một chiều (CSV, không API): xử lý như một luồng import theo lịch, độc lập với luồng nghiệp vụ chính, có khả năng chạy lại an toàn (idempotent import) khi cần.

### Nguyên tắc VII — Minh bạch qua tài liệu và khả năng truy vết (Traceable Decisions)
Mọi quyết định kỹ thuật quan trọng (SQL vs NoSQL, JWT vs Session, thuật toán rate limiting, cơ chế lock, ...) phải được ghi lại dưới dạng ADR trong `design.md`: lựa chọn gì, vì sao, đánh đổi gì. Mã nguồn không tự giải thích được lý do — tài liệu phải làm việc đó.
- Không đưa ra giải pháp mà không có ít nhất một câu giải thích "tại sao chọn cái này thay vì gợi ý khác/phương án khác".
- Các cơ chế bảo vệ hệ thống (mục 7 trong đề bài) phải được cài đặt thật trong code, không chỉ mô tả trong tài liệu — tài liệu và code phải khớp nhau.

## 3. Ràng buộc kỹ thuật bắt buộc

Các ràng buộc sau áp dụng cho mọi tính năng, không phải tùy chọn:

| Ràng buộc | Mô tả |
|---|---|
| Không bán trùng vé | Mọi luồng đặt vé phải qua kiểm tra tồn kho an toàn với concurrency (transaction/lock/unique constraint) |
| Không trừ tiền hai lần | Mọi request thanh toán phải có idempotency key, kiểm tra trùng trước khi xử lý |
| Giới hạn vé/tài khoản chính xác dưới tải | Kiểm tra giới hạn phải tính trên toàn bộ đơn hàng đã thanh toán, atomic với thao tác trừ tồn kho |
| Check-in hoạt động khi mất mạng | Mobile app soát vé phải lưu cục bộ, đồng bộ sau, và phát hiện/từ chối vé đã vào cổng khi đồng bộ |
| Cache không phải nguồn sự thật cho giao dịch | Xác nhận đặt vé luôn kiểm tra lại dữ liệu gốc (database), không dựa vào cache |
| Phân quyền kiểm tra ở tầng backend | Không tin tưởng kiểm tra quyền chỉ ở phía client/UI |
| Import CSV không làm sập hệ thống | File lỗi/dữ liệu trùng phải được cách ly, log lại, không chặn luồng chính |

## 4. Quy trình quản trị (Governance)

- Constitution được tham chiếu trong `proposal.md` và `design.md` — mọi quyết định kiến trúc lớn phải nêu rõ nó phục vụ nguyên tắc nào.
- Nếu một giải pháp đề xuất vi phạm một nguyên tắc, nhóm phải hoặc (a) chọn giải pháp khác, hoặc (b) ghi rõ ngoại lệ trong ADR kèm lý do và rủi ro chấp nhận.
- Constitution có thể được sửa đổi trong quá trình làm đồ án nếu nhóm phát hiện nguyên tắc chưa phù hợp, nhưng mọi thay đổi phải được ghi chú lại (versioning đơn giản: ngày sửa + lý do) ở cuối file này.

## 5. Lịch sử sửa đổi

| Ngày | Thay đổi | Lý do |
|---|---|---|
| _(ngày tạo)_ | Khởi tạo constitution v1.0 | Thiết lập nguyên tắc nền tảng trước khi viết `proposal.md` và `design.md` |
