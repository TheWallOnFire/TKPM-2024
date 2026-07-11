- Test offline pwa
- Send email 
    - purchased ticket
    - notification upcomming event
    - reset password 
- Payment gateway 
    - Keep the mock gateway 
    - Integrate with VNPay only
    - Make sure to handle error for gateway
    - Make sure to design code using design pattern Strategy
    - make sure to be able to add more payment method in future not now

- [x] Artist bio AI summarie:
    - Ban tổ chức có thể tải lên file PDF hồ sơ nghệ sĩ hoặc press kit của concert. Hệ thống tự động xử lý, tách nội dung, làm sạch văn bản và gửi sang mô hình AI để tạo bản giới thiệu ngắn gọn hiển thị trên trang chi tiết concert.
    - [x] Use GEMINI API to get artist bio from file
    - [x] Various format (Supported via PDF parsing)
    - [x] Auto complte and suggest content based on bio (Integrated in Admin UI)
- C4 Diagram
    - Level 1 – System Context
    - Level 2 – Container
- High-Level Architecture Diagram
- đồng bộ CSV khách mời.
    - Tích hợp một chiều: Không thể gọi API hệ thống quản lý khách mời của nhãn hàng — chỉ có thể đọc CSV được gửi theo lịch cố định. Luồng nhập dữ liệu phải xử lý được file lỗi, dữ liệu trùng và không làm gián đoạn hệ thống đang chạy.


