# Đặc tả: Xác thực và Phân quyền (Auth & RBAC)

## Mô tả

Hệ thống xác thực và phân quyền cho TicketBox. Sử dụng JWT cho authentication và RBAC (Role-Based Access Control) cho authorization. Ba nhóm người dùng có quyền hạn khác nhau: AUDIENCE, ORGANIZER, CHECKER.

## Luồng chính

### Đăng ký (Register)
1. User gửi `POST /api/auth/register` với `{ email, password, fullName, phone }`
2. Server validate input (email format, password strength ≥ 8 ký tự)
3. Kiểm tra email chưa tồn tại trong DB
4. Hash password bằng bcrypt (salt rounds = 12)
5. Tạo user với role mặc định = `AUDIENCE`
6. Tạo JWT token (24h expiry)
7. Return `{ token, user: { id, email, fullName, role } }`

### Đăng nhập (Login)
1. User gửi `POST /api/auth/login` với `{ email, password }`
2. Rate limiting: max 5 attempts / phút / IP
3. Tìm user theo email
4. So sánh password với bcrypt.compare()
5. Tạo JWT token chứa `{ userId, email, role }`
6. Return `{ token, user }`

### Phân quyền (Authorization)
1. Request đến API endpoint có middleware `authorize(roles)`
2. Extract JWT từ `Authorization: Bearer <token>` header
3. Verify JWT signature + expiry
4. Extract `role` từ payload
5. Kiểm tra `role ∈ allowedRoles`
6. Nếu không → HTTP 403 Forbidden
7. Nếu có → `req.user = decoded payload` → next()

## Kịch bản lỗi

| Kịch bản | Xử lý |
|:--|:--|
| Email đã tồn tại (register) | 409 Conflict: "Email đã được sử dụng" |
| Sai email/password (login) | 401 Unauthorized: "Email hoặc mật khẩu không đúng" (không tiết lộ field nào sai) |
| JWT hết hạn | 401 Unauthorized: "Token đã hết hạn" |
| JWT không hợp lệ | 401 Unauthorized: "Token không hợp lệ" |
| Không có token | 401 Unauthorized: "Vui lòng đăng nhập" |
| Không đủ quyền | 403 Forbidden: "Bạn không có quyền thực hiện hành động này" |
| Quá nhiều login attempts | 429 Too Many Requests: "Vui lòng thử lại sau 60 giây" |

## Ràng buộc

- Password phải ≥ 8 ký tự, có chữ hoa, chữ thường, số
- JWT expiry: 24h (web), 72h (check-in PWA)
- Bcrypt salt rounds: 12
- Rate limit login: 5 attempts / phút / IP
- Role chỉ có thể set bởi ORGANIZER (tạo CHECKER accounts)
- ORGANIZER accounts được tạo thủ công qua seed hoặc admin API

## Tiêu chí chấp nhận

- [ ] User có thể register và login thành công
- [ ] JWT token chứa đúng userId, email, role
- [ ] AUDIENCE không thể truy cập admin endpoints (403)
- [ ] CHECKER không thể tạo concert (403)
- [ ] ORGANIZER có thể truy cập tất cả admin endpoints
- [ ] Login sai 6 lần liên tiếp → bị rate limit
- [ ] Token hết hạn → phải đăng nhập lại
