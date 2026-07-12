# Spec: Authentication & Authorization (Xác thực & Phân quyền)

> **Nguồn**: Dựa trên `auth.middleware.js`, `modules/auth/`, và `01_users.prisma`.

## 1. Mô tả

Module xác thực cho phép người dùng đăng ký tài khoản, đăng nhập và nhận JWT. Mọi API bảo mật đều yêu cầu token hợp lệ. Hệ thống phân quyền theo **RBAC** với 3 role: `AUDIENCE`, `ADMIN`, `CHECKER`.

## 2. Luồng chính

### 2.1. Luồng Đăng nhập

![User Authentication Pipeline](image/auth_1.png)

```mermaid
sequenceDiagram
    actor User
    participant FE as "Web App / PWA"
    participant API as "Backend API\n(auth.routes.js)"
    participant DB as "PostgreSQL\n(users)"
    participant Redis as "Redis\n(blacklist)"

    User->>FE: Nhập Email + Password
    FE->>API: POST /api/auth/login\n{email, password}
    API->>DB: SELECT * FROM users\nWHERE email = ?
    DB-->>API: User record (password_hash, role, status)

    alt User không tồn tại hoặc status = BANNED
        API-->>FE: 401 Unauthorized
    else Mật khẩu sai (bcrypt.compare = false)
        API-->>FE: 401 Unauthorized
    else Đăng nhập thành công
        API->>API: jwt.sign({id, email, role, fullName}, JWT_SECRET, {expiresIn: '24h'})
        API-->>FE: 200 OK\n{token, user: {id, email, role}}
        FE->>FE: Lưu token vào localStorage
    end
```

### 2.2. Luồng Xác thực Request (Middleware Chain)

![JWT Authorization Token Flow](image/auth_2.png)

```mermaid
flowchart TD
    REQ["HTTP Request\nAuthorization: Bearer <JWT>"] --> EXTRACT["Tách Bearer token\nauthorization.split(' ')[1]"]
    EXTRACT --> NULL{"Token\ncó tồn tại?"}
    NULL -->|"Không"| E401A["HTTP 401\nKhông có token"]
    NULL -->|"Có"| BLACKLIST{"Redis:\nEXISTS blacklist:token:{jwt}"}
    BLACKLIST -->|"Đã blacklist"| E401B["HTTP 401\nToken đã bị thu hồi"]
    BLACKLIST -->|"Chưa blacklist"| VERIFY{"jwt.verify(token,\nJWT_SECRET)"}
    VERIFY -->|"TokenExpiredError"| E401C["HTTP 401\nToken hết hạn"]
    VERIFY -->|"Invalid"| E403A["HTTP 403\nToken không hợp lệ"]
    VERIFY -->|"OK"| SET_USER["req.user = {id, email, role, fullName}"]
    SET_USER --> ROLE_CHECK{"Route cần\nrole cụ thể?"}
    ROLE_CHECK -->|"Không"| CONTROLLER["Controller xử lý"]
    ROLE_CHECK -->|"Có"| AUTH_CHECK{"roles.includes\n(req.user.role)?"}
    AUTH_CHECK -->|"Không"| E403B["HTTP 403\nKhông đủ quyền"]
    AUTH_CHECK -->|"Có"| CONTROLLER
```

### 2.3. Luồng Đăng xuất (Logout + Token Blacklist)

![Logout Token Flow](image/auth_3.png)

```mermaid
sequenceDiagram
    participant FE as "Web App"
    participant API as "Backend API"
    participant Redis as "Redis"

    FE->>API: POST /api/auth/logout\nAuthorization: Bearer {token}
    API->>API: jwt.decode(token) → lấy exp (expiry timestamp)
    API->>Redis: SETEX blacklist:token:{token} {ttl_remaining} 1
    Note right of Redis: TTL = exp - now (giây còn lại)\nToken tự xóa sau khi hết hạn
    API-->>FE: 200 OK "Đăng xuất thành công"
    FE->>FE: Xóa token khỏi localStorage
```

## 3. Kịch bản lỗi

| Kịch bản | HTTP Code | Thông báo |
|---|---|---|
| Không gửi JWT header | 401 | "Không có token xác thực. Vui lòng đăng nhập." |
| Token hết hạn (>24h) | 401 | "Token đã hết hạn. Vui lòng đăng nhập lại." |
| Token đã logout (blacklist) | 401 | "Token đã bị thu hồi. Vui lòng đăng nhập lại." |
| Token sai chữ ký | 403 | "Token không hợp lệ." |
| Đúng token nhưng sai role | 403 | "Bạn không có quyền truy cập. Yêu cầu role: ADMIN." |
| Email không tồn tại | 401 | "Email hoặc mật khẩu không đúng." |
| Sai mật khẩu | 401 | "Email hoặc mật khẩu không đúng." |
| Tài khoản bị khóa | 403 | "Tài khoản của bạn đã bị vô hiệu hóa." |

## 4. Ràng buộc

- JWT Secret phải được lưu trong biến môi trường `JWT_SECRET`, không hardcode.
- Token có TTL: **24 giờ** (`expiresIn: '24h'`).
- Mật khẩu phải mã hóa bằng `bcryptjs` (rounds >= 10).
- Redis Blacklist TTL = thời gian còn lại của token → không lãng phí bộ nhớ.
- Admin Portal chỉ accessible tại `127.0.0.1:3002` (cấu hình Docker: `ports: ["127.0.0.1:3002:80"]`).

## 5. Tiêu chí chấp nhận

### AC-AUTH-01: Đăng nhập hợp lệ
- **Given** tài khoản `audience@ticketbox.com` tồn tại và mật khẩu đúng
- **When** `POST /api/auth/login` với credentials hợp lệ
- **Then** trả về `200 OK` với `token` (JWT hợp lệ, decode được) và `user.role = "AUDIENCE"`

### AC-AUTH-02: Token bảo vệ route
- **Given** một request không có `Authorization` header
- **When** gọi `POST /api/orders`
- **Then** trả về `401 Unauthorized`

### AC-AUTH-03: Phân quyền theo role
- **Given** user đăng nhập với role `AUDIENCE`
- **When** gọi `POST /api/concerts` (chỉ ADMIN được phép)
- **Then** trả về `403 Forbidden` với thông báo rõ role yêu cầu

### AC-AUTH-04: Token Blacklist sau khi logout
- **Given** user đã đăng nhập và có token hợp lệ
- **When** `POST /api/auth/logout` rồi dùng lại token đó để gọi API
- **Then** trả về `401` "Token đã bị thu hồi"
