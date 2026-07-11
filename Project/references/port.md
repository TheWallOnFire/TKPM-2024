# Danh sách các Port trong dự án (Docker Compose)

Dưới đây là danh sách toàn bộ các service và port tương ứng được định nghĩa trong `src/docker-compose.yml`:

| Service | Tên Container | Port Host | Port Container | Mô tả |
| :--- | :--- | :--- | :--- | :--- |
| **Frontend** | `ticketbox-frontend` | `3000` | `80` | Web App dành cho Khách hàng mua vé (Public). |
| **PWA (Checker)** | `ticketbox-pwa` | `3001` | `80` | Web App (PWA) dành cho nhân viên soát vé tại sự kiện. |
| **Admin** | `ticketbox-admin` | `3002` | `80` | Web App dành cho Quản trị viên (Chỉ truy cập qua `127.0.0.1`). |
| **Backend** | `ticketbox-backend` | `5000` | `5000` | REST API Server & Socket.IO. |
| **Mock Gateway**| `ticketbox-mock-gateway`| `4000` | `4000` | Cổng thanh toán giả lập dùng cho môi trường Test. |
| **PostgreSQL** | `ticketbox-postgres` | `5432` | `5432` | Cơ sở dữ liệu chính của hệ thống. |
| **Redis** | `ticketbox-redis` | `6379` | `6379` | Cache, Queue (BullMQ) & Pub/Sub. |