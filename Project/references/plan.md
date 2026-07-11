Edited plan.md
Viewed task.md:12-18

Dựa vào mã nguồn của hệ thống, vấn đề **tranh chấp vé (Race Condition / Overbooking)** được giải quyết triệt để thông qua một luồng xử lý chặt chẽ. Dưới đây là danh sách liệt kê rõ ràng các kỹ thuật đã được áp dụng trong source code:

### 1. Xử lý "Nguyên tử" (Atomic Processing) bằng Redis Lua Script
Thành phần đóng vai trò cốt lõi nhất nằm tại `src/backend/src/modules/order/order.controller.js`. Hệ thống không thực hiện việc kiểm tra và trừ vé bằng SQL Database truyền thống, mà đẩy vào bộ đệm Redis thông qua đoạn script: `LUA_SCRIPT_RESERVE_TICKET`.

*   **Tính chất:** Redis chạy theo cơ chế đơn luồng (single-threaded). Lệnh `redis.eval(LUA_SCRIPT_RESERVE_TICKET, ...)` đảm bảo toàn bộ khối mã Lua không bao giờ bị gián đoạn hay bị một tác vụ khác xen ngang. 
*   **3 bước chạy nguyên tử trong mili-giây:**
    1.  **Kiểm tra tồn kho (`GET stockKey`):** Lấy số vé SVIP còn lại.
    2.  **Chặn đứng nếu hết vé (`return -1`):** Nếu `currentStock < quantity`, lập tức từ chối request.
    3.  **Trừ số lượng (`DECRBY`):** Nếu hợp lệ, hệ thống giảm trực tiếp số vé còn lại trên RAM và khóa số lượng vé đó cho người mua.

**Kết quả:** 10.000 người cùng bấm mua 1 vé cuối cùng, hệ thống sẽ xếp hàng tuần tự. Người đến nhanh nhất 1 phần nghìn giây sẽ được trừ vé từ 1 xuống 0. 9.999 người còn lại khi chạy đến bước 1 sẽ thấy vé bằng 0 và bị văng ra ở bước 2.

### 2. Offload Database bằng Message Queue (BullMQ)
*   **Vị trí mã nguồn:** `src/backend/src/workers/index.js` (worker: `order-creation-queue`)
*   **Cách hoạt động:** Sau khi khách hàng giành được vé trên Redis thành công, hệ thống API **không** ghi lệnh `INSERT` ngay lập tức vào bảng Orders của PostgreSQL (vì 10.000 lệnh INSERT cùng lúc sẽ làm sập DB). Thay vào đó, API trả về "Thành công" cho người dùng, đồng thời đẩy gói dữ liệu tạo đơn hàng vào một hàng đợi (Queue). Worker chạy ngầm sẽ lấy từng đơn hàng ra và từ từ ghi xuống DB một cách an toàn.

### 3. Khóa định danh chống đúp đơn (Idempotency Key)
*   **Vị trí mã nguồn:** Cũng tại hàm `createOrder` trong `order.controller.js` và bảng DB `Orders`.
*   **Cách hoạt động:** Khi người dùng mở bán và bấm nút "Thanh toán" liên tục nhiều lần do mạng lag, frontend sẽ sinh ra một chuỗi ID duy nhất (`idempotencyKey`). Backend sẽ bắt chuỗi này; nếu phát hiện 2 request có cùng Key, request thứ 2 sẽ bị từ chối ngay lập tức, đảm bảo không có chuyện 1 khách hàng bị tạo 2 đơn hàng cho cùng 1 lượt bấm.

### 4. Giới hạn số lượng nghiêm ngặt (Per-User Limit)
*   Song song với việc tranh chấp tổng số vé SVIP, Lua Script cũng kiểm tra biến `userLimitKey`. Dù người dùng có dùng tool bắn request song song (multi-threading) thì Lua Script vẫn cộng dồn nguyên tử `INCRBY` số lượng vé người đó đã mua. Nếu vượt mức cho phép (ví dụ: tối đa 2 vé/người), hệ thống trả về mã `-2` để đuổi request ra ngoài, bảo vệ sự công bằng cho người mua khác.

Đây là bộ giải pháp chuẩn mực để xử lý vé chịu tải siêu cao, giúp hệ thống không bao giờ bán vé vượt quá sức chứa (0 overbooking) dưới bất kỳ áp lực nào.