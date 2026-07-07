# Auth

Tài liệu về các API xác thực (Authentication) của TicketBox Backend. Các API này được sử dụng để quản lý quyền truy cập và bảo mật người dùng.

## Register
**Endpoint**: `POST /api/auth/register`
**Mức độ truy cập**: Public
**Mô tả**: Đăng ký tài khoản mới cho khách hàng (Role: `AUDIENCE`).

**Body (JSON)**:
```json
{
  "email": "user@example.com",
  "password": "Password123",
  "fullName": "Nguyen Van A",
  "phone": "0987654321" // Tùy chọn
}
```

**Phản hồi thành công (201 Created)**:
```json
{
  "message": "Đăng ký thành công!",
  "token": "jwt_token_here",
  "user": {
    "id": 1,
    "email": "user@example.com",
    "fullName": "Nguyen Van A",
    "phone": "0987654321",
    "role": "AUDIENCE"
  }
}
```

## Login
**Endpoint**: `POST /api/auth/login` (hoặc `/api/auth/admin-login` cho Admin, `/api/auth/checker-login` cho Checker)
**Mức độ truy cập**: Public
**Mô tả**: Đăng nhập vào hệ thống dựa trên vai trò. Admin portal chỉ được phép đăng nhập từ localhost.

**Body (JSON)**:
```json
{
  "email": "user@example.com",
  "password": "Password123"
}
```

**Phản hồi thành công (200 OK)**:
```json
{
  "message": "Login successful.",
  "token": "jwt_token_here",
  "user": {
    "id": 1,
    "email": "user@example.com",
    "fullName": "Nguyen Van A",
    "phone": "0987654321",
    "address": "...",
    "role": "AUDIENCE",
    "status": "ACTIVE"
  }
}
```

## Logout
**Endpoint**: `POST /api/auth/logout`
**Mức độ truy cập**: Protected (Yêu cầu JWT Token)
**Header**: `Authorization: Bearer <token>`
**Mô tả**: Đăng xuất khỏi hệ thống. Token hiện tại sẽ bị đưa vào Redis Blacklist cho đến khi hết hạn để ngăn chặn việc sử dụng lại.

**Phản hồi thành công (200 OK)**:
```json
{
  "message": "Đăng xuất thành công."
}
```

## Reset Password

Dưới đây là đề xuất luồng (flow) hoàn chỉnh cho chức năng **Reset Password (Quên/Đặt lại mật khẩu)** qua email, áp dụng cho hệ thống TicketBox gồm Frontend (React) và Backend (Node.js/Express):

### 1. Sơ đồ Luồng Hoạt Động (Workflow)

````mermaid
sequenceDiagram
    actor User as Khách hàng
    participant FE as Frontend (React)
    participant BE as Backend (Express)
    participant Mail as Email/Webhook Service

    User->>FE: Bấm "Quên mật khẩu" & Nhập Email
    FE->>BE: POST /api/auth/forgot-password {email}
    
    alt Email không tồn tại
        BE-->>FE: Trả về HTTP 200 (Ẩn danh/Bảo mật)
        FE-->>User: Hiển thị thông báo chung
    else Email có tồn tại
        BE->>BE: Tạo JWT Reset Token (Hạn 15 phút)
        BE->>Mail: Đưa vào emailQueue (send-password-reset-email)
        BE-->>FE: Trả về HTTP 200
        FE-->>User: "Vui lòng kiểm tra email của bạn"
        Mail-->>User: Gửi email chứa link /reset-password?token=XYZ
    end

    User->>Mail: Mở email & Click link
    Mail->>FE: Điều hướng đến trang Đặt lại mật khẩu (URL có ?token=XYZ)
    
    FE->>User: Hiển thị Form nhập mật khẩu mới
    User->>FE: Nhập Mật khẩu mới & Bấm "Lưu thay đổi"
    
    FE->>BE: POST /api/auth/reset-password {token, newPassword}
    
    alt Token Hết hạn / Không hợp lệ
        BE-->>FE: Lỗi 400 (Invalid/Expired Token)
        FE-->>User: "Link đã hết hạn. Yêu cầu cấp lại"
    else Token Hợp lệ
        BE->>BE: Cập nhật Hash Password vào DB
        BE-->>FE: Thành công 200 OK
        FE-->>User: "Đổi mật khẩu thành công!" & Chuyển về trang Đăng nhập
    end
````

### 2. Chi tiết các Bước Triển Khai Thực Tế

#### Bước 1: Yêu cầu khôi phục mật khẩu (Frontend -> Backend)
- **Frontend (Giao diện Quên mật khẩu)**:
  - Cung cấp một form nhỏ cho người dùng nhập `email`.
  - Có validate định dạng email cơ bản.
  - Sau khi submit, dù backend báo thành công hay thất bại (nhưng không phải lỗi server), luôn hiển thị thông báo chung: *"Nếu email có trong hệ thống, chúng tôi đã gửi hướng dẫn đặt lại mật khẩu đến hộp thư của bạn."* (Ngăn chặn kẻ xấu mò quét xem email nào đã đăng ký).

- **Backend (`POST /api/auth/forgot-password`)**:
  - Tra cứu email trong database. Nếu không có, bỏ qua nhưng vẫn `return res.status(200)`.
  - Nếu có, tạo một JWT: `jwt.sign({ id: user.id, type: 'password_reset' }, SECRET, { expiresIn: '15m' })`.
  - Push job vào Redis queue (`emailQueue`) gọi Webhook để gửi mail.
  - Nội dung mail bao gồm nút bấm có đường dẫn: `https://ten-mien-frontend.com/reset-password?token=<JWT_TOKEN>`.

#### Bước 2: Người dùng nhận Email
- Hệ thống mail nhận task từ queue và gửi đến user.
- Mail nên được thiết kế đẹp mắt (HTML), thể hiện rõ thời gian hết hạn (15 phút) và ghi chú: *"Nếu bạn không yêu cầu đổi mật khẩu, vui lòng bỏ qua email này"*.

#### Bước 3: Đặt lại mật khẩu (Frontend -> Backend)
- **Frontend (Trang Đặt lại mật khẩu - Route `/reset-password`)**:
  - Khi render, đọc query parameter `?token=...` trên URL.
  - Nếu không có token, báo lỗi ngay trên UI hoặc chuyển hướng về trang chủ.
  - Nếu có token, hiển thị form chứa: `Mật khẩu mới` và `Xác nhận mật khẩu mới`.
  - Có validate mật khẩu ở client: độ dài > 8 ký tự, chữ hoa, chữ thường, số.
  - Gọi API truyền `token` và `newPassword` lên server.

- **Backend (`POST /api/auth/reset-password`)**:
  - Dùng `jwt.verify` để giải mã token. Nếu lỗi `TokenExpiredError`, trả về 400 kèm thông báo *"Link đã hết hạn"*.
  - Kiểm tra `decoded.type === 'password_reset'` để đảm bảo không ai lấy token đăng nhập thông thường đi đổi mật khẩu.
  - Lấy `user.id` từ token, mã hóa `newPassword` bằng `bcrypt`, lưu vào database.
  - Trả về JSON xác nhận đổi thành công.

### 3. Đánh giá bảo mật của luồng này (Best Practices đã áp dụng)
- **Chống Dò quét Email (Enumeration Attack)**: Trả về thông báo thành công chung chung cho cả trường hợp email đúng và sai ở bước 1.
- **Bảo mật JWT**: Token reset chỉ sống được 15 phút. Có chứa thuộc tính `type: 'password_reset'` để tách biệt hoàn toàn với Access Token dùng cho Authorization.
- **Xử lý bất đồng bộ (Queue)**: Gửi email không chặn request của người dùng, giúp API trả về siêu tốc độ. 

*Hiện tại phần Backend của bạn (file `auth.controller.js`) đã code **gần như chuẩn xác 100%** theo luồng này. Để hoàn thiện tính năng, bạn chỉ cần cấu hình UI trên Frontend React và thiết lập cho worker gửi mail hoạt động bình thường.*