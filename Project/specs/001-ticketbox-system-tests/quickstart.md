# Quickstart Validation Guide: ticketbox-system-tests

Hướng dẫn chạy các kịch bản kiểm thử hệ thống cho các vấn đề kỹ thuật của TicketBox.

## 1. Môi trường chuẩn bị
Yêu cầu hệ thống Backend đang chạy cục bộ (kèm PostgreSQL và Redis).

```bash
# Khởi động Backend và DB (từ thư mục src/)
docker compose up -d redis postgres worker
npm run dev # Chạy backend ở chế độ dev
```

## 2. Cài đặt Dependencies Test
```bash
# Trong thư mục src/backend/
npm install --save-dev jest axios k6 nock
```

## 3. Chạy Concurrency & Resilience Tests
Sử dụng Jest để thực thi các nhóm test đảm bảo dữ liệu nguyên vẹn dưới tranh chấp và lỗi dịch vụ.

```bash
# Chạy tất cả test tranh chấp
npx jest src/tests/concurrency/

# Chạy test kiểm chứng chịu lỗi thanh toán (Graceful Degradation)
npx jest src/tests/resilience/
```

**Kỳ vọng:** Tất cả test xanh (Pass). Test `ticket_contention` sẽ tạo ra 500 requests đồng thời nhưng chỉ chính xác 200 đơn hàng được tạo.

## 4. Chạy Load Test với K6
K6 sẽ giả lập 80.000 requests tới API backend.

```bash
# Chạy K6 script
k6 run src/tests/load/burst_load.js
```

**Kỳ vọng:** Output của K6 sẽ báo cáo:
- `http_req_failed`: ~0% cho các request hợp lệ, ~100% cho các request bị chặn.
- `http_req_duration`: p(95) < 2000ms.
- 100% các request vượt 100 req/min/IP sẽ nhận mã lỗi 429.
