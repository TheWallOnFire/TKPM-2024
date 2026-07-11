# Research: ticketbox-system-tests

## Tech Stack Selection for Load Testing

- **Decision**: Use `k6` cho các bài kiểm thử tải (Load test: Vấn đề 2, 7).
- **Rationale**: `k6` được viết bằng Go, có hiệu năng sinh tải cực cao trên một máy duy nhất, phù hợp để tạo 80.000 requests/5 phút. Kịch bản được viết bằng JavaScript (ES6) dễ học, có các module cho p95 response time, error rates, và hỗ trợ metrics tốt.
- **Alternatives considered**: `Artillery` (Node.js-based, hiệu năng sinh tải thấp hơn k6 trên cùng một phần cứng) và `JMeter` (nặng nề, dùng XML/GUI khó cho vào source control).

## Tech Stack Selection for Concurrency & Integration Testing

- **Decision**: Sử dụng `Jest` kết hợp với `axios` (hoặc `supertest`). Cho test đồng thời (Concurrency: Vấn đề 1, 6), dùng `Promise.all`. Cho các test tích hợp (Integration: Vấn đề 4, 5) và Resilience (Vấn đề 3), dùng `nock` để giả lập network.
- **Rationale**: `Jest` là test runner tiêu chuẩn trong hệ sinh thái Node.js/React. `Promise.all` đủ để bắn hàng trăm request cùng lúc trong Node.js event loop mà không cần `worker_threads` trừ khi việc sinh payload tốn nhiều CPU. `nock` rất mạnh mẽ để chặn và giả lập các HTTP request tới cổng thanh toán (VNPAY/MoMo).
- **Alternatives considered**: `Mocha`/`Chai` (cần cài đặt nhiều thư viện rời rạc), `worker_threads` (hơi phức tạp so với `Promise.all` trong việc chia sẻ kết quả request, nhưng vẫn là phương án dự phòng nếu `Promise.all` bị nghẽn Event Loop).

## Mock Payment Gateway

- **Decision**: Để test Circuit Breaker và Idempotency (Vấn đề 3), chúng ta sẽ sử dụng thư viện `nock` trong quá trình chạy test để chặn request HTTP từ backend gọi sang Payment Provider, và ép nó trả về `socket timeout` hoặc `HTTP 504`.
- **Rationale**: Giúp kiểm soát hoàn toàn thời gian phản hồi và các kịch bản lỗi mạng mà không phụ thuộc vào Mock Gateway container (vốn chỉ là giả lập logic, không giả lập lỗi mạng tốt bằng chặn cấp độ HTTP client).
