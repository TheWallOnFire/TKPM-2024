# AI bio flow

Luồng **AI Bio** (Tạo tiểu sử nghệ sĩ bằng AI) trong backend của hệ thống được thiết kế để tự động hóa việc tóm tắt và viết giới thiệu cho nghệ sĩ dựa trên file hồ sơ PDF (Press Kit). 

Luồng xử lý chính nằm tại `src/backend/src/services/aiBio.service.js`.

### 1. Trích xuất và làm sạch dữ liệu (Extraction & Cleaning)
* **Đọc PDF:** Nhận đường dẫn file PDF (`filePath`) và sử dụng thư viện `pdf-parse` để đọc và trích xuất toàn bộ văn bản thô bên trong.
* **Làm sạch văn bản (`cleanPdfText`):** Text thô thường chứa nhiều lỗi định dạng. Hệ thống sẽ chuẩn hóa các ký tự, xóa khoảng trắng thừa, sửa lỗi xuống dòng và **cắt ngắn nội dung tối đa 12.000 ký tự** để đảm bảo không vượt quá giới hạn token của AI.

### 2. Gọi AI để viết tiểu sử (Gemini API)
* **Tạo Prompt (`buildPrompt`):** Hệ thống đóng vai là một "biên tập viên concert" và yêu cầu AI (Google Gemini) viết một đoạn giới thiệu bằng **Tiếng Việt**, độ dài **tối đa 150 từ**, với văn phong chuyên nghiệp. 
* **Kiểm soát nội dung ảo (Hallucination):** Prompt ra lệnh rõ ràng cho AI chỉ được phép dùng thông tin có thật trong PDF, tuyệt đối không bịa đặt thêm giải thưởng hay số liệu.
* **Gửi Request (`generateWithGemini`):** Sử dụng model `gemini-2.5-flash` để xử lý. Nếu gặp lỗi mạng hoặc API quá tải, hệ thống sẽ tự động **thử lại (retry) tối đa 3 lần** trước khi bỏ cuộc.

### 3. Cơ chế dự phòng (Fallback Mechanism)
Nếu API của Gemini bị lỗi (do hết quota, sai API key, hoặc server Google lỗi), hệ thống sẽ không để trống Bio mà chuyển sang hàm `buildFallbackBio`:
* Trích xuất **60 từ đầu tiên** từ file PDF.
* Nối thêm dòng chữ cảnh báo: `[Giới thiệu tạo tự động] ... Vui lòng kiểm tra và chỉnh sửa lại...` để báo cho Admin biết quá trình dùng AI thất bại và đây chỉ là bản nháp cắt ghép tạm thời.

### 4. Cập nhật Database và Xóa Cache
* **Lưu DB:** Ghi đè cột `bio` mới tạo vào bảng `Artist` trong cơ sở dữ liệu.
* **Xóa Cache (Redis):** Vì thông tin nghệ sĩ thay đổi, backend sẽ tự động đi tìm tất cả các **Concert (Sự kiện)** mà nghệ sĩ này tham gia, sau đó xóa bộ nhớ đệm (Cache Invalidation) của chi tiết sự kiện (`concerts:detail:*`) và danh sách sự kiện (`concerts:list:*`). Điều này giúp frontend cập nhật ngay lập tức tiểu sử mới mà không bị dính data cũ.