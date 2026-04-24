# This is a quick guide to run the app using docker

# Book metadata


📚 Book Search Engine - Full-text Search with Elasticsearch
Dự án minh họa khả năng tìm kiếm toàn văn (Full-text Search), tính năng gợi ý (Type-ahead) và tối ưu hóa trải nghiệm người dùng sử dụng engine Elasticsearch.

📖 1. Giới thiệu chức năng
Hệ thống cho phép tìm kiếm trong cơ sở dữ liệu hàng ngàn cuốn sách với các tính năng cao cấp:

Full-text Search (FTS): Tìm kiếm nội dung trong tiêu đề và mô tả sách với độ trễ cực thấp.

Type-ahead (Autocomplete): Gợi ý kết quả ngay khi người dùng đang nhập liệu.

Fuzzy Search: Tìm kiếm thông minh, tự động sửa lỗi chính tả (ví dụ: "Hary Poter" -> "Harry Potter").

Highlighting: Làm nổi bật từ khóa tìm thấy trong kết quả trả về.

No-Cache Performance: Hệ thống hoạt động ở chế độ không sử dụng cache để chứng minh hiệu năng thực tế của Elasticsearch trên dữ liệu lớn.

🏗 2. Kiến trúc hệ thống
Dự án được chia thành 3 lớp riêng biệt để đảm bảo tính module hóa:

Database (Elasticsearch): Lưu trữ và đánh chỉ mục (indexing) metadata của sách.

Backend (Node.js/Python): Cầu nối xử lý logic, xây dựng Query DSL và đảm bảo không sử dụng cache khi truy vấn.

Frontend (React/Vue): Giao diện người dùng, xử lý Debounce và hiển thị kết quả trực quan.

📁 3. Cấu trúc thư mục
Plaintext
.
├── database/     # Chứa script khởi tạo Index, Mapping và file dữ liệu mẫu (.json)
├── backend/      # Mã nguồn server API và logic kết nối Elasticsearch
├── frontend/     # Mã nguồn giao diện Web UI
└── docker-compose.yml # (Nếu có) File khởi chạy nhanh toàn bộ môi trường
🚀 4. Hướng dẫn cài đặt (Setup)
Bước 1: Khởi động Elasticsearch
Đảm bảo bạn đã cài đặt Elasticsearch (phiên bản 7.x hoặc 8.x). Cách nhanh nhất là dùng Docker:

Bash
docker run -p 9200:9200 -e "discovery.type=single-node" elasticsearch:8.10.0
Bước 2: Thiết lập Database & Import dữ liệu
Di chuyển vào thư mục database.

Chạy script để tạo Mapping và đẩy dữ liệu sách vào ES:

Bash
cd database
npm install (hoặc pip install -r requirements.txt)
node import-data.js (hoặc python import_data.py)
Bước 3: Chạy Backend
Di chuyển vào thư mục backend.

Cấu hình file .env (trỏ đến localhost:9200).

Khởi động server:

Bash
cd backend
npm start
Bước 4: Chạy Frontend
Di chuyển vào thư mục frontend.

Khởi động ứng dụng Web:

Bash
cd frontend
npm start
Truy cập http://localhost:3000 để trải nghiệm.

⏱ 5. Đo lường hiệu năng (No Cache)
Hệ thống được thiết lập để vượt qua các tầng lưu trữ đệm:

Tại Backend, các request gửi đến Elasticsearch được gắn tham số request_cache=false.

Tại Frontend, thời gian phản hồi thực tế (từ lúc gửi request đến lúc nhận kết quả) được hiển thị công khai trên giao diện để chứng minh tốc độ xử lý của hệ thống.