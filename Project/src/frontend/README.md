# 🎫 TicketBox — Frontend Web Application

Nền tảng bán vé concert trực tuyến số 1 Việt Nam. Hệ thống số hóa toàn bộ quy trình bán vé, từ lúc mở bán đến khi khán giả vào cổng sự kiện.

## 📋 Mục lục

- [Yêu cầu hệ thống](#-yêu-cầu-hệ-thống)
- [Cài đặt & Khởi chạy](#-cài-đặt--khởi-chạy)
- [Tài khoản Demo](#-tài-khoản-demo)
- [Cấu trúc dự án](#-cấu-trúc-dự-án)
- [Tính năng](#-tính-năng)
- [Tech Stack](#-tech-stack)
- [Cấu hình môi trường](#-cấu-hình-môi-trường)

---

## 💻 Yêu cầu hệ thống

| Phần mềm | Phiên bản tối thiểu |
|-----------|---------------------|
| **Node.js** | v18.0+ |
| **npm** | v9.0+ |

> Kiểm tra phiên bản: `node -v` và `npm -v`

---

## 🚀 Cài đặt & Khởi chạy

### Bước 1: Clone repository

```bash
git clone <repository-url>
cd Project/src/frontend
```

### Bước 2: Cài đặt dependencies

```bash
npm install
```

### Bước 3: Khởi chạy Development Server

```bash
npm run dev
```

### Bước 4: Mở trình duyệt

Truy cập: **http://localhost:5173**

> ⚡ Theo cấu hình hiện tại trong `src/utils/constants.js`, frontend đang dùng API thật (`USE_MOCK = false`) và gọi backend tại `http://localhost:5000/api`. Nếu chỉ chạy riêng frontend, hãy đảm bảo backend cũng đang chạy hoặc đổi cấu hình mock trong code.

### Build Production

```bash
npm run build
npm run preview    # Xem bản build tại http://localhost:4173
```

### Scripts hiện có

```bash
npm run dev      # chạy Vite dev server
npm run build    # build production
npm run preview  # xem bản build
```

> Frontend hiện chưa có script `npm run lint` trong `package.json`.

---

## 🔑 Tài khoản Demo

Ứng dụng có sẵn 3 tài khoản demo cho 3 vai trò khác nhau. Bạn có thể nhấn nút quick-fill trên trang Đăng nhập:

| Vai trò | Email | Mật khẩu | Quyền hạn |
|---------|-------|-----------|-----------|
| 👤 **Khán giả** | `an@example.com` | `123456` | Xem concert, mua vé, xem e-ticket |
| ⚙️ **Ban tổ chức** | `admin@ticketbox.vn` | `admin123` | Toàn bộ quyền Admin: CRUD concert, xem thống kê, upload CSV/PDF |
| 📱 **Soát vé** | `checker@ticketbox.vn` | `checker123` | Quét mã QR soát vé (PWA - do DEV 4 phát triển) |

---

## 📁 Cấu trúc dự án

```
src/
├── components/          # UI components tái sử dụng
│   ├── Button/          # Button (primary, secondary, outline, danger, ghost, gold)
│   ├── Footer/          # Footer website
│   ├── Input/           # Input, Textarea, Select với validation
│   ├── LoadingSpinner/  # Spinner + Skeleton loading
│   ├── Modal/           # Modal dialog
│   ├── Navbar/          # Navigation bar (responsive, auth-aware)
│   ├── ProtectedRoute/  # Route Guard theo role (RBAC)
│   └── SeatMap/         # ⭐ Sơ đồ ghế SVG tương tác
│
├── contexts/
│   └── AuthContext.jsx  # Quản lý state đăng nhập toàn cục
│
├── hooks/
│   ├── useSocket.js     # Hook Socket.IO real-time ticket updates
│   └── ...
│
├── layouts/
│   ├── MainLayout.jsx   # Layout công khai (Navbar + Footer)
│   ├── AuthLayout.jsx   # Layout trang đăng nhập/đăng ký
│   └── AdminLayout.jsx  # Layout admin (Sidebar + Content)
│
├── pages/
│   ├── auth/            # Đăng nhập, Đăng ký
│   ├── public/          # Trang chủ, Chi tiết concert, Thanh toán, Vé của tôi
│   └── admin/           # Dashboard, Quản lý concert, Guest List, AI Bio
│
├── services/            # API service layer (mock + real)
│   ├── api.js           # Base HTTP client với JWT
│   ├── authService.js   # Đăng nhập, đăng ký, profile
│   ├── concertService.js# CRUD concerts
│   ├── orderService.js  # Tạo đơn hàng, thanh toán
│   ├── ticketService.js # Lấy vé đã mua
│   ├── adminService.js  # Thống kê, upload PDF/CSV
│   └── socketService.js # Socket.IO real-time
│
├── mock/
│   └── data.js          # Dữ liệu mẫu: 4 concerts, users, orders, tickets
│
├── styles/
│   ├── variables.css    # Design tokens (colors, spacing, typography)
│   ├── reset.css        # CSS reset
│   ├── global.css       # Global styles + utility classes
│   └── animations.css   # Micro-animations (fade, slide, shimmer, confetti)
│
└── utils/               # Helpers: format tiền, ngày, validators, constants
```

---

## ✨ Tính năng

### 🎵 Giao diện Khán giả
- **Trang chủ**: Hero banner, tìm kiếm, bộ lọc trạng thái, grid concert cards với skeleton loading
- **Chi tiết Concert**: Tabs (Tổng quan / Nghệ sĩ / Sơ đồ / Vé), thông tin nghệ sĩ, countdown mở bán
- **Sơ đồ ghế SVG tương tác**: Click chọn khu vực (SVIP, VIP, CAT1, CAT2, GA), tooltip hiển thị giá & số vé còn lại, trạng thái hết vé
- **Real-time cập nhật vé**: Socket.IO mock giả lập giảm số vé theo thời gian thực
- **Thanh toán**: Chọn VNPAY/MoMo, timer giữ vé 15 phút, Idempotency Key
- **Kết quả thanh toán**: Animation confetti khi thành công
- **Vé của tôi**: E-ticket với QR Code, tải QR về máy

### ⚙️ Giao diện Admin (Ban tổ chức)
- **Dashboard**: KPI cards, biểu đồ doanh thu (Chart.js), top concerts, đơn hàng gần đây
- **Quản lý Concert**: Bảng danh sách, tạo concert mới (form đa bước với cấu hình loại vé động)
- **Guest List VIP**: Upload CSV, hiển thị kết quả import (thành công/trùng lặp/lỗi), bảng khách mời
- **AI Artist Bio**: Upload PDF press kit, nhận bio tự động từ AI

### 🔐 Phân quyền (RBAC)
- **AUDIENCE**: Xem concert, mua vé, xem e-ticket
- **ORGANIZER**: Toàn bộ quyền admin + quyền khán giả
- **CHECKER**: Chỉ quét QR soát vé (PWA riêng)
- Route Guard tự động redirect khi truy cập trái phép

### 🎨 Thiết kế
- Dark Theme + Glassmorphism
- Gradient Violet → Cyan palette
- Micro-animations: skeleton loading, stagger, confetti, pulse glow
- Responsive: Desktop → Tablet → Mobile
- Google Fonts Inter

---

## 🛠 Tech Stack

| Thành phần | Công nghệ |
|------------|-----------|
| Build Tool | Vite 8 |
| UI Framework | React 18 |
| Routing | React Router v7 (createBrowserRouter) |
| State | React Context |
| Styling | Tailwind CSS + CSS global |
| Icons | Lucide React |
| Charts | Chart.js + react-chartjs-2 |
| QR Code | qrcode (npm) |
| Real-time | Socket.IO Client |
| Notifications | React Hot Toast |
| Font | Google Fonts — Inter |

---

## ⚙ Cấu hình môi trường

Tạo file `.env` tại thư mục `src/frontend` nếu muốn ghi đè URL backend:

```env
# API Backend URL
VITE_API_URL=http://localhost:5000/api

# Socket.IO Server URL
VITE_SOCKET_URL=http://localhost:5000

# Lưu ý: code hiện tại đặt USE_MOCK = false trực tiếp trong src/utils/constants.js
VITE_USE_MOCK=false
```

> **Lưu ý**: `VITE_USE_MOCK` hiện chưa điều khiển được mock mode vì `USE_MOCK` đang được gán cứng là `false` trong `src/utils/constants.js`.

---

## 📊 Dữ liệu mẫu

Hệ thống có sẵn 4 concerts mẫu theo đề bài:

| # | Concert | Địa điểm | Sức chứa | Trạng thái |
|---|---------|----------|----------|-----------|
| 1 | **Anh Trai Say Hi** | SVĐ Quốc gia Mỹ Đình, Hà Nội | 30,000 | Đang bán |
| 2 | **Anh Trai Vượt Ngàn Chông Gai** | Nhà thi đấu Phú Thọ, TP.HCM | 10,000 | Đang bán |
| 3 | **Em Xinh Say Hi** | TT Hội nghị Quốc gia, Hà Nội | 5,000 | Sắp mở bán |
| 4 | **Chị Đẹp Đạp Gió Rẽ Sóng** | SVĐ Thống Nhất, TP.HCM | 25,000 | Đang bán |

Mỗi concert có đầy đủ loại vé (SVIP, VIP, CAT1, CAT2, GA) với giá, số lượng và giới hạn per-user.

---

## 👥 Đóng góp

| Vai trò | Phạm vi |
|---------|---------|
| **DEV 1** — Backend & DB Lead | PostgreSQL, Auth, Redis Lock, Docker |
| **DEV 2** — Backend Worker | BullMQ, Payment, Email, AI Bio, CSV Import |
| **DEV 3** — Frontend Web Lead | ⬅️ **Repo này** — React Web App |
| **DEV 4** — PWA & Offline Sync | PWA soát vé, IndexedDB, Background Sync |
