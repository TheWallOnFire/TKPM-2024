# Data Model: ticketbox-system-tests

*(Tính năng này là bộ kiểm thử hệ thống (System Tests), không thay đổi lược đồ cơ sở dữ liệu hiện hành. Dưới đây là dữ liệu giả lập (Mock Data) cần được tạo ra cho từng kịch bản kiểm thử).*

## 1. Concurrency Test Data
- **Concert**: 1 sự kiện `Test Concurrency Concert`.
- **TicketType**: Vé SVIP, `totalQuantity = 200`, `maxPerUser = 2`.
- **Users**: 500 tài khoản người dùng với Token xác thực hợp lệ.

## 2. Load Test Data
- **Concert**: Sự kiện mở bán công khai.
- **Users**: Các virtual users trong k6 với token (hoặc đăng nhập ẩn danh cho thao tác xem trang).

## 3. Fault Injection Data
- **Orders**: Yêu cầu đặt vé hợp lệ nhưng endpoint cổng thanh toán bị `nock` giả lập trả về timeout `delay(5000)`.

## 4. CSV Import Data
- **Valid CSV**: 9,950 dòng khách mời hợp lệ.
- **Invalid CSV Rows**: 50 dòng thiếu email hoặc trùng lặp dữ liệu với dòng trước đó.
