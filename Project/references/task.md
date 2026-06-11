- Xác thực qua email/OTP hoặc Google account khi đăng ký tài khoản hoặc đăng nhập sau 1 khoảng thời gian tính từ lần cuối xác thực. 
- Thêm tính năng đổi mật khẩu khi quên, cho phép chọn giữa nhiều cách như email/otp
- [x] Sửa lỗi thanh toán giỏ hàng:
+ [x] Khi thanh toán 1 vé không bị lỗi
+ [x] Khi thanh toán giỏ hàng chứa nhiều vé, và tất cả các loại vé đều thuộc 1 concert thì không bị lỗi
+ [x] Khi thanh toán giỏ hàng chứa nhiều vé, và các loại vé thuộc nhiều concert khác nhau thì bị lỗi: 
{
    "valid": false,
    "errors": [
        "Loại vé 93012d61-8430-454f-b131-ff0e741a1a1c không tồn tại.",
        "Loại vé 595f201e-ee6a-40d6-9fc1-11e3d9d2ad72 không tồn tại."
    ]
}
- Cài dặt Localization cho cả mọi trang một cách đày đủ và chi tiết nhất

- Chi tiết phần cổng thanh toán
+ Khi thanh toán, người dùng cần chọn cổng thanh toán, cổng thanh toán placeholder là "Cổng thanh toán test"
+ Với mỗi cổng thanh toán, khi tạo đơn hàng, sẽ gửi thông tin về server để nhận thông tin, sau đó frontend sẽ vào trang payement (bỏ trang mock payment): Server sẽ nhận yêu cầu đơn hàng, và khỏi tạo giao dịch (tạo 1 payment URL tương ứng với cổng thanh toán, gửi lại frontend)
+ Khi nhận được payment URL, frontend sẽ chuyển hướng người dùng đến trang payment. (Trang payment là trang của cổng thanh toán, ví dụ VNPAY, MoMo. Trang này cần phải hiện trực tiếp trên website này, không nên chuyển sang 1 website của cổng thanh toán)
+ Người dùng dựa vào thông tin trên trang thanh toán (mã giao dịch, số tài khoản, mã qr) để thanh toán. 

- Cài đặt hệ thống sử dụng v