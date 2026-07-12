Searched for "order-creation-queue"
Searched for "order-creation"
Viewed index.js:1-100

Chào bạn, đây là kịch bản demo (có kèm lời thoại và các điểm cần "chỉ tay" trên màn hình IDE) để bạn thuyết trình cho **Phần 1: Tranh chấp vé (High Concurrency)** một cách mượt mà và thuyết phục nhất!

---

### Kịch bản Demo: "Giải quyết bài toán 80.000 người tranh mua 200 vé SVIP"

#### 1. Xử lý "Nguyên tử" (Atomic Processing) với Redis Lua Script
* **Mở file:** `src/backend/src/modules/order/order.controller.js`
* **Cuộn đến dòng:** `11 - 46` (`LUA_SCRIPT_RESERVE_TICKET`)
* **Hành động:** Bôi đen đoạn script Lua.
* **Lời thoại:** 
> "Để giải quyết bài toán hàng chục nghìn người cùng click mua vé cuối cùng trong cùng 1 mili-giây, nếu dùng Database SQL để check số lượng sẽ gây ra lỗi Overbooking (Bán lố vé) vì lệnh chưa kịp khóa (lock) dữ liệu.
> Do đó, em đã chuyển toàn bộ logic kiểm tra số lượng và trừ vé vào một đoạn **Lua Script** chạy nguyên tử (Atomic) trực tiếp trên Redis (chỉ vào dòng 11). 
> Nhờ cơ chế single-thread của Redis, khi 10.000 người lao vào mua 1 vé, Redis sẽ tự động bắt tất cả phải xếp hàng. Người nhanh nhất sẽ lấy được vé, đoạn Lua này ngay lập tức trừ vé về 0 (chỉ vào lệnh `DECRBY` ở dòng 42). 9.999 người còn lại sẽ bị đoạn code này (chỉ vào dòng 27: `if currentStock < quantity`) đá văng ra ngoài với mã `-1` mà không làm sập Database."

#### 2. Giới hạn số lượng mua nghiêm ngặt (Per-User Limit)
* **Vẫn ở file:** `src/backend/src/modules/order/order.controller.js`
* **Cuộn đến dòng:** `38 - 40` (Bên trong Lua Script)
* **Hành động:** Trỏ chuột vào `currentUserCount + quantity > maxPerUser`.
* **Lời thoại:**
> "Không chỉ khóa chống bán lố, đoạn Lua Script này còn đồng thời giải quyết bài toán Giới hạn mua của mỗi User. (Chỉ vào dòng 38). Dù một người dùng cố tình dùng Tool bắn nhiều request song song (multi-thread) để lách luật, Redis vẫn tính toán được chính xác tổng số vé họ đã mua và đang định mua. Nếu lố giới hạn (chẳng hạn 2 vé/người), nó sẽ lập tức trả về mã lỗi `-2` để từ chối."

#### 3. Offload Database bằng Message Queue (BullMQ)
* **Vẫn ở file:** `src/backend/src/modules/order/order.controller.js`
* **Cuộn đến dòng:** `271 - 274` (`await orderCreationQueue.add(...)`)
* **Hành động:** Bôi đen đoạn đẩy vào Queue.
* **Lời thoại:**
> "Sau khi giành được vé trên Redis thành công, nếu ghi ngay xuống PostgreSQL thì DB cũng sẽ sập vì quá tải lệnh `INSERT`. Vì vậy, ở đây (chỉ vào dòng 272), API không hề gọi `Order.create` mà chỉ đẩy một gói dữ liệu vào Message Queue tên là `order-creation-queue` rồi báo Thành công cho người dùng ngay lập tức."

* **Mở file mới:** `src/backend/src/workers/index.js`
* **Cuộn đến dòng:** `43 - 70` (`const orderCreationWorker = new Worker(...)`)
* **Hành động:** Bôi đen đoạn `Order.create` bên trong Worker.
* **Lời thoại:**
> "Và đây là Worker chạy ngầm ở một tiểu trình khác (chỉ vào file index.js). Nó sẽ bình tĩnh lấy từng đơn hàng ra khỏi Queue và từ từ thực hiện lệnh `INSERT` xuống Database (chỉ vào dòng 50) trong một Transaction an toàn. Nhờ vậy, Database được cách ly hoàn toàn khỏi cơn bão traffic từ người dùng."

#### 4. Khóa định danh chống đúp đơn (Idempotency Key)
* **Quay lại file:** `src/backend/src/modules/order/order.controller.js`
* **Cuộn đến dòng:** `73 - 82` (`const existingOrder = await Order.findOne...`)
* **Hành động:** Bôi đen đoạn kiểm tra `idempotencyKey`.
* **Lời thoại:**
> "Cuối cùng, để phòng hờ trường hợp người dùng bị lag mạng và bấm nút Thanh toán liên tục 3 4 lần, frontend sẽ sinh ra một mã định danh duy nhất (Idempotency Key) đính kèm vào mỗi request. (Chỉ vào dòng 73). Backend sẽ kiểm tra mã này, nếu thấy trùng lập tức trả về đơn hàng cũ thay vì tạo mới. Đảm bảo người dùng sẽ không bao giờ bị mất tiền oan 2 lần cho 1 cú click đúp."

---
*Mẹo khi demo: Đừng đọc thuộc lòng, hãy vừa nói vừa di chuột vào đúng các từ khóa trong code như `LUA_SCRIPT_RESERVE_TICKET`, `DECRBY`, `orderCreationQueue`, và `idempotencyKey`. Chúc bạn demo thật bùng nổ!*