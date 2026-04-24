# This is guide to connect with the frontend


Dưới đây là nội dung file README.md dành cho thư mục Frontend. File này tập trung vào trải nghiệm người dùng (UX), cách xử lý sự kiện để tối ưu hiệu năng tìm kiếm và các thành phần giao diện chính.

🎨 Book Search Engine - Frontend UI
Thư mục này chứa mã nguồn giao diện người dùng (Web Interface) của hệ thống tìm kiếm sách. Giao diện được thiết kế tập trung vào tốc độ phản hồi, sự trực quan và minh chứng cho sức mạnh xử lý của Elasticsearch.

🌟 1. Các Chức năng Chính
1.1. Search Bar Thông minh (Type-ahead)
Autocomplete: Gợi ý danh sách tên sách/từ khóa ngay khi người dùng đang nhập liệu.

Debounce Logic: Tích hợp kỹ thuật Debounce (trễ khoảng 300ms) để giảm thiểu số lượng request gửi về Backend, tránh gây nghẽn hệ thống khi người dùng gõ nhanh.

Phím tắt: Hỗ trợ điều hướng kết quả gợi ý bằng phím mũi tên và phím Enter.

1.2. Danh sách kết quả (Search Results)
Sắp xếp theo độ liên quan: Hiển thị kết quả từ Elasticsearch theo thứ tự điểm số (Score) cao nhất.

Highlighting: Hiển thị các đoạn văn bản có chứa từ khóa tìm kiếm đã được tô đậm (Sử dụng thẻ <mark> hoặc <strong>) để người dùng dễ dàng nhận diện lý do kết quả được trả về.

Thông tin sách: Hiển thị đầy đủ ảnh bìa, tên sách, tác giả và một phần mô tả ngắn.

1.3. Bảng chỉ số Hiệu năng (Performance Metrics)
Thời gian phản hồi (Response Time): Hiển thị chỉ số took lấy từ Elasticsearch để chứng minh tốc độ tìm kiếm dưới 100ms ngay cả khi hệ thống đã tắt cache.

Số lượng kết quả: Hiển thị tổng số bản ghi tìm thấy trong toàn bộ database.

1.4. Xử lý lỗi & Trạng thái (UI States)
Loading State: Hiệu ứng skeleton hoặc spinner khi chờ kết quả từ API.

No Results: Giao diện thông báo thân thiện khi không tìm thấy kết quả phù hợp.

Error Toast: Thông báo lỗi nếu Backend hoặc Elasticsearch gặp sự cố.

🛠 2. Công nghệ sử dụng
Framework: [Ví dụ: React.js / Vue.js / Next.js]

Styling: [Ví dụ: Tailwind CSS / Bootstrap]

HTTP Client: [Ví dụ: Axios / Fetch API]

🔌 3. Kết nối với Backend
Frontend kết nối với Backend thông qua các biến môi trường được cấu hình trong file .env:

VITE_API_BASE_URL (hoặc REACT_APP_API_URL): Địa chỉ của Backend Server.

📂 4. Cấu trúc thư mục
/components: Chứa các thành phần UI như SearchBar, BookCard, ResultList.

/hooks hoặc /services: Chứa logic gọi API và xử lý Debounce.

/assets: Chứa hình ảnh và các tệp tĩnh.

🚀 5. Hướng dẫn khởi chạy
Cài đặt dependencies: npm install hoặc yarn install.

Cấu hình file .env trỏ về địa chỉ của Backend.

Chạy ứng dụng ở chế độ phát triển: npm run dev hoặc npm start.