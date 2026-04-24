# This is guide how to setup backend and how backend connect with DB and Frontend

🚀 Book Search Service - Backend API
Thư mục này chứa mã nguồn Backend cho hệ thống Tìm kiếm thông tin sách. Backend được xây dựng để giao tiếp với Elasticsearch, xử lý logic nghiệp vụ và cung cấp API cho Frontend.

🛠 1. Cơ chế kết nối Database (Elasticsearch)
Backend kết nối với Elasticsearch thông qua giao thức HTTP/REST.

Host mặc định: http://localhost:9200

Thư viện sử dụng: [Tên thư viện, ví dụ: @elastic/elasticsearch cho Node.js hoặc elasticsearch-py cho Python].

Cấu hình kết nối: Các tham số kết nối (Host, Port, API Key nếu có) được quản lý trong file .env.

Luồng xử lý:
Frontend gửi yêu cầu tìm kiếm kèm keyword.

Backend tiếp nhận, xây dựng câu truy vấn Elasticsearch Query DSL.

Backend gửi request tới Elasticsearch kèm tham số request_cache=false (theo yêu cầu bài tập).

Backend nhận kết quả, lọc bỏ các thông tin dư thừa và trả về JSON tinh gọn cho Frontend.

🛣 2. Danh sách các Endpoints (API)
Tất cả các kết quả trả về đều ở định dạng application/json.

2.1. Tìm kiếm toàn văn (Full-text Search)
Dùng để tìm kiếm sách theo từ khóa bất kỳ trong tiêu đề hoặc mô tả.

Endpoint: GET /api/v1/books/search

Params: q (keyword)

Logic: Thực hiện multi_match query kèm tính năng highlight.

Response:

JSON
{
  "took": 15, // Thời gian xử lý từ ES (ms)
  "total": 120,
  "results": [
    {
      "id": "1",
      "title": "Harry Potter",
      "highlight": "...nhân vật <strong>Harry</strong>...",
      "score": 12.5
    }
  ]
}
2.2. Gợi ý từ khóa (Type-ahead / Autocomplete)
Trả về danh sách các từ khóa gợi ý ngay khi người dùng đang nhập.

Endpoint: GET /api/v1/books/suggest

Params: q (từ khóa đang gõ dở)

Logic: Truy vấn vào field title.suggest với type bool_prefix.

Response: Danh sách mảng các tiêu đề sách hoặc từ khóa liên quan.

2.3. Chi tiết sách (Book Details)
Lấy thông tin chi tiết của một cuốn sách theo ID.

Endpoint: GET /api/v1/books/:id

Response: Toàn bộ thông tin trong trường _source của Elasticsearch.

⚙️ 3. Cấu hình "No Cache" (Yêu cầu kỹ thuật)
Để đảm bảo hệ thống không sử dụng cache nhằm đo lường hiệu năng thực tế, Backend đã được cấu hình:

Thêm tham số ?request_cache=false vào mọi request gửi đến Elasticsearch.

Header của API trả về cho Frontend chứa: Cache-Control: no-store, no-cache, must-revalidate.

🏃 4. Cách khởi chạy
Cài đặt môi trường: npm install hoặc pip install -r requirements.txt.

Cấu hình biến môi trường: Tạo file .env và điền ELASTICSEARCH_URL.

Chạy server: npm start hoặc python main.py.

🛡 5. Xử lý lỗi (Error Handling)
404 Not Found: Trả về khi không tìm thấy sách theo ID.

500 Internal Server Error: Trả về khi Elasticsearch Cluster bị sập hoặc lỗi logic kết nối.

Timeout: Nếu Elasticsearch phản hồi quá lâu (trên 5s).