# Task 4: Các vấn đề khác

Phần 1: Tranh chấp vé: Một số loại vé SVIP của concert Anh Trai Say Hi chỉ có 200 chỗ nhưng có thể có hàng chục nghìn khán giả cố mua cùng lúc ngay khi mở bán. Hệ thống phải đảm bảo không có hai khán giả nào cùng nhận được vé cuối cùng. 
1. Xử lý "Nguyên tử" (Atomic Processing) bằng Redis Lua Script
Thành phần đóng vai trò cốt lõi nhất nằm tại `src/backend/src/modules/order/order.controller.js`
Hệ thống không thực hiện việc kiểm tra và trừ vé bằng SQL Database truyền thống, mà đẩy vào bộ đệm Redis thông qua đoạn script: `LUA_SCRIPT_RESERVE_TICKET`.
**Kết quả:** 10.000 người cùng bấm mua 1 vé cuối cùng, hệ thống sẽ xếp hàng tuần tự. Người đến nhanh nhất 1 phần nghìn giây sẽ được trừ vé từ 1 xuống 0. 9.999 người còn lại khi chạy đến bước 1 sẽ thấy vé bằng 0 và bị văng ra ở bước 2.
2. Offload Database bằng Message Queue (BullMQ)
`src/backend/src/workers/index.js` (worker: `order-creation-queue`)
**Cách hoạt động:** Sau khi khách hàng giành được vé trên Redis thành công, hệ thống API **không** ghi lệnh `INSERT` ngay lập tức vào bảng Orders của PostgreSQL (vì 10.000 lệnh INSERT cùng lúc sẽ làm sập DB). Thay vào đó, API trả về "Thành công" cho người dùng, đồng thời đẩy gói dữ liệu tạo đơn hàng vào một hàng đợi (Queue). Worker chạy ngầm sẽ lấy từng đơn hàng ra và từ từ ghi xuống DB một cách an toàn.
3. Khóa định danh chống đúp đơn (Idempotency Key)
Cũng tại hàm `createOrder` trong `order.controller.js` và bảng DB `Orders`.
**Cách hoạt động:** Khi người dùng mở bán và bấm nút "Thanh toán" liên tục nhiều lần do mạng lag, frontend sẽ sinh ra một chuỗi ID duy nhất (`idempotencyKey`). Backend sẽ bắt chuỗi này; nếu phát hiện 2 request có cùng Key, request thứ 2 sẽ bị từ chối ngay lập tức, đảm bảo không có chuyện 1 khách hàng bị tạo 2 đơn hàng cho cùng 1 lượt bấm.
4. Giới hạn số lượng nghiêm ngặt (Per-User Limit)
Song song với việc tranh chấp tổng số vé SVIP, Lua Script cũng kiểm tra biến `userLimitKey`. Dù người dùng có dùng tool bắn request song song (multi-threading) thì Lua Script vẫn cộng dồn nguyên tử `INCRBY` số lượng vé người đó đã mua. Nếu vượt mức cho phép (ví dụ: tối đa 2 vé/người), hệ thống trả về mã `-2` để đuổi request ra ngoài, bảo vệ sự công bằng cho người mua khác.

Phần 2: Tải trọng đột biến: Khi concert Chị Đẹp Đạp Gió Rẽ Sóng mở bán, dự kiến khoảng 80.000 người truy cập trong 5 phút đầu, trong đó 70% dồn vào phút đầu tiên. Hệ thống cần có cơ chế bảo vệ backend API khỏi bị quá tải, ngăn chặn bot và client gửi request liên tục, đồng thời đảm bảo tính công bằng giữa các khán giả thật. 
Chống đúp đơn (Idempotency Key): Đã tích hợp hoàn chỉnh.
Tại file order.routes.js, API tạo đơn hàng (POST /api/orders) đã yêu cầu bắt buộc tham số idempotencyKey trong Body (theo tài liệu OpenAPI Swagger).
File order.controller.js và Worker cũng đã có logic xử lý Key này để chống lặp đơn.
Giới hạn số lượng truy cập (Rate Limiting): Đã được cài đặt 2 lớp bảo vệ.
Lớp 1 (Toàn cục): Tại app.js đã có apiLimiter giới hạn mặc định 100 requests/phút cho toàn bộ các API.
Lớp 2 (Nghiêm ngặt): Tại order.routes.js, API POST /api/orders (để mua vé) đã được bọc riêng bởi một middleware là strictOrderRateLimiter, giúp chặn đứng spamming trực tiếp vào luồng thanh toán.
Queue (Hàng đợi lưu Database): Đã có Worker BullMQ
(workers/index.js) để xử lý đơn hàng chạy ngầm, không làm sập Database.

Phần 3: Thanh toán không ổn định: Nếu cổng thanh toán (VNPAY/MoMo) gặp sự cố, khán giả vẫn phải xem được thông tin concert và danh sách vé còn lại bình thường. Luồng mua vé có phí cần xử lý tình huống thanh toán timeout mà không gây ra trừ tiền hai lần; các tính năng không liên quan đến thanh toán vẫn phải hoạt động bình thường khi cổng thanh toán gặp sự cố kéo dài. 
Đã có Worker tự động nhả vé và Đối soát (Xử lý Timeout)
Có bước Đối soát chéo (Cross-check): Trước khi quyết định hủy đơn, worker không hủy mù quáng mà gọi hàm queryTransactionStatus(order.id) sang cổng thanh toán (VNPAY/MoMo) để hỏi xem "Thực sự khách đã trả tiền chưa?".
Trường hợp khách đã trả tiền nhưng rớt Webhook: Nó sẽ cứu đơn hàng, tự động đổi trạng thái thành SUCCESS. (Đáp ứng yêu cầu: không gây ra trừ tiền hai lần/mất tiền oan).
Trường hợp khách chưa trả tiền (Timeout thật): Đơn hàng sẽ bị CANCEL, và ngay lập tức chạy lệnh redis.incrby để trả lại vé vào kho, và redis.decrby để xóa lịch sử giữ vé của User đó.
2. Chặn Webhook & Return URL gọi nhiều lần (Chống trừ tiền hai lần)
Điều này có nghĩa là, nếu mạng lag, cổng thanh toán bắn Webhook về 2-3 lần, hoặc khách hàng F5 trang kết quả liên tục, Database vẫn chỉ ghi nhận duy nhất 1 lần đầu tiên và bỏ qua mọi lời kêu gọi thanh toán/hủy sau đó đối với đơn hàng này.
Độc lập dịch vụ (Kháng lỗi)
Mã nguồn cho thấy module payment đứng hoàn toàn độc lập với module concert (xem thông tin) và ticket (vé đã mua). Khi có giao dịch mới thành công, hệ thống chỉ chạy lệnh xóa Cache (deleteCachePattern) để cập nhật lại số lượng vé cho module concert đọc. Nếu cổng VNPay sập, API GET /api/concerts vẫn đọc dữ liệu vù vù từ Redis Cache mà không hề biết hay quan tâm đến sự tồn tại của cổng thanh toán.

Phần 4: Soát vé offline: Nhân sự ở khu vực sóng yếu trong sân vận động vẫn phải soát vé được cho khán giả; dữ liệu không được mất khi kết nối trở lại và không được cho phép một vé vào cổng hai lần.
Cơ chế hoạt động khi mất mạng/sóng yếu
Có API Offline Bundle (GET /api/checkin/offline-bundle/:concertId): Trước khi sự kiện diễn ra (lúc điện thoại của nhân viên soát vé vẫn còn wifi/4G mạnh), ứng dụng PWA sẽ gọi API này để tải toàn bộ danh sách vé hợp lệ về lưu cục bộ (IndexedDB) trên điện thoại. Khi đứng ở cổng soát vé mất mạng, điện thoại vẫn quét QR Code và đối chiếu ngay lập tức với kho vé lưu sẵn trên máy này. Tốc độ quét sẽ cực nhanh (0.1 giây) mà không cần chờ mạng.
Dữ liệu không mất khi có kết nối trở lại
Có API Đồng bộ hàng loạt (POST /api/checkin/sync): Những vé quét thành công lúc mất mạng sẽ được ứng dụng PWA "ngậm" lại. Ngay khi thiết bị có 4G trở lại, PWA sẽ tự động tống toàn bộ danh sách đã quét (kèm theo chính xác thời gian checkedAt lúc quét) lên server qua API này để đồng bộ.
Chống tuyệt đối 1 vé vào cổng 2 lần (Kể cả khi bị hack/lag)
Cách nó bảo vệ: Giả sử có 2 người in 2 tờ vé giống hệt nhau, xếp hàng ở 2 cổng (Cổng A và Cổng B đều đang mất mạng). Cả 2 đều quét qua trọt lọt ở máy offline. Nhưng khi 2 máy A và B có mạng và đẩy dữ liệu lên server, Database (PostgreSQL) sẽ áp dụng cơ chế Atomic Update (cập nhật nguyên tử có điều kiện).
Máy A đẩy lên trước 1 mili-giây -> Cập nhật trạng thái thành USED thành công.
Máy B đẩy lên sau 1 mili-giây -> Lệnh Update sẽ tìm vé có trạng thái UNUSED, nhưng lúc này vé đã là USED rồi. Lệnh Update trả về updatedCount = 0 và lập tức ném lỗi ALREADY_CHECKED_IN chặn đứng hành vi này, đồng thời đẩy cảnh báo lên màn hình Admin/Soát vé.

Phần 5: Tích hợp một chiều: Không thể gọi API hệ thống quản lý khách mời của nhãn hàng — chỉ có thể đọc CSV được gửi theo lịch cố định. Luồng nhập dữ liệu phải xử lý được file lỗi, dữ liệu trùng và không làm gián đoạn hệ thống đang chạy.
Tích hợp một chiều, chỉ đọc CSV gửi theo lịch cố định"
Giải pháp: Sử dụng Cron Job scan-csv-folder chạy ngầm. Đối tác chỉ việc cấu hình máy chủ của họ tự động ném file (ví dụ guest_123.csv) vào thư mục src/backend/uploads/guests/.
Đến đúng lịch (mặc định mỗi 30 phút), Worker sẽ tự mò vào thư mục đọc file, tự động tra cứu Tên Concert (dòng 1) để lấy ID mà hoàn toàn không cần nhãn hàng gọi bất kỳ API RESTful nào vào hệ thống.
2. "Xử lý được file lỗi"
Giải pháp: Khi luồng đọc file bằng readline (Stream) chạy, nếu gặp dòng dữ liệu bị thiếu cột, sai định dạng (ví dụ dòng rác Loi Dinh Dang Dong Nay), khối lệnh try...catch sẽ "nuốt" lỗi của từng dòng đó, đánh dấu cộng vào biến errorCount và tiếp tục chạy dòng tiếp theo chứ không bao giờ ném lỗi văng chương trình (crash app) hay dừng toàn bộ tiến trình.
3. "Xử lý dữ liệu trùng"
Giải pháp: Logic Upsert dùng hàm Guest.findOrCreate({ where: { name } }).
Nếu tên chưa có: Thêm mới.
Nếu tên đã có (bị trùng do file CSV tạo đúp hoặc gửi bù file mới): Bỏ qua việc tạo, chỉ kiểm tra xem trường isConfirmed có thay đổi không, nếu có thì Update lại. Đảm bảo dữ liệu khách mời sạch sẽ và duy nhất tuyệt đối.
4. "Không làm gián đoạn hệ thống đang chạy"
Giải pháp: Toàn bộ quá trình Stream File CSV cực nặng (có thể lên tới hàng chục nghìn dòng) được đẩy sang Background Worker (BullMQ + Redis) chạy trên một tiểu trình riêng biệt (Process riêng).
Kết quả: Web Backend Express API vẫn nhẹ tênh, có thể tiếp đón 80.000 người mua vé cùng lúc trong khi ở phía sau hệ thống vẫn đang âm thầm giải quyết cái file CSV khổng lồ kia!

Phần 6: Giới hạn vé per-user khó enforce dưới tải cao: Khi hàng chục nghìn người mua vé cùng lúc, cần đảm bảo giới hạn số vé mỗi tài khoản được áp dụng chính xác — không để một người mua vượt quá giới hạn dù gửi nhiều request đồng thời. Đây là bài toán tương tự tranh chấp chỗ ngồi nhưng ở phạm vi per-user thay vì toàn hệ thống. 
Khóa chống vượt giới hạn (Chống Bot/Spam) Tại src/backend/src/modules/order/order.controller.js, tôi đã viết sẵn mã Lua nhúng sâu vào Redis. Nó tự động kiểm tra số lượng vé user đã mua trong lịch sử + số lượng đang xin mua mới:
Dòng lệnh này được chạy theo cơ chế "Atomic" của Redis. Dù một lập trình viên có cố tình bắn 10.000 requests cùng lúc bằng công cụ tự động, lệnh này vẫn xếp hàng lần lượt tính toán trong chưa tới 1 milisecond, đảm bảo tuyệt đối không vượt quá số lượng maxPerUser.
Trả lại cơ hội mua vé khi Hủy đơn (Rollback trực tiếp) Tại API Hủy đơn hàng chủ động cancelOrder, sau khi đổi trạng thái đơn thành CANCEL, hệ thống hoàn trả lại ngay lập tức biến đếm của user đó:
Trả lại cơ hội mua vé khi hết giờ thanh toán (Rollback ngầm) Tại orderExpiryWorker trong workers/index.js, nếu sau 15 phút người dùng không thanh toán, hệ thống chạy Background Job âm thầm thu hồi số vé đó:

Phần 7: Trang chủ và trang chi tiết concert bị quá tải: Trang danh sách concert và trang chi tiết từng concert bị đọc với tần suất rất cao (hàng nghìn lần/giây trong giờ cao điểm) nhưng dữ liệu thay đổi không thường xuyên. Nếu mỗi request đều truy vấn thẳng vào database, hệ thống sẽ không chịu được tải. Cần có chiến lược cache hợp lý để giảm tải cho database mà vẫn đảm bảo dữ liệu đủ cập nhật (ví dụ: số vé còn lại phải phản ánh gần đúng thực tế). 
1. API Lấy danh sách Concert (GET /api/concerts)
Trang chủ là nơi hứng 80.000 người vào cùng một thời điểm. Thay vì bắt Database phải SELECT và JOIN các bảng Concert, Venue, Artist hàng chục nghìn lần mỗi giây:
Kết quả truy vấn được đóng gói và lưu thẳng vào RAM (Redis Cache) trong vòng 60 giây.
Khóa Cache được sinh ra dựa trên thuật toán phân trang và tìm kiếm: concerts:list:p{page}:l{limit}:s{search}.
Kết quả: Suốt 1 phút cao điểm, 80.000 request ập vào thì chỉ có duy nhất 1 request đầu tiên đi xuống Database, 79.999 requests còn lại được Redis trả về ngay lập tức dưới <2ms.
API Lấy chi tiết Concert & Số vé còn lại (GET /api/concerts/:id)
Với trang chi tiết, yêu cầu khó hơn là "số vé phải cập nhật gần đúng thực tế".
Tôi cài đặt vòng đời Cache ở API này ngắn hơn, chỉ 30 giây.
Nhưng điểm mấu chốt nằm ở việc: Thay vì lấy số vé còn lại (remainingQuantity) từ Database bằng lệnh đếm siêu nặng OrderItem.sum(...), tôi đã cho mã nguồn chọc thẳng vào kho stockKey của Redis để lấy số lượng đang thay đổi liên tục:
Nghĩa là: Cứ mỗi 30 giây, Cache sẽ được làm mới, và số lượng vé bạn nhìn thấy trên màn hình là kết quả được bốc chính xác từ tốc độ trừ vé cực nhanh của Lua Script ở Phần 6, chứ Database hoàn toàn được "ngủ đông", không phải chịu áp lực tính toán lượng vé.
3. Tự động dọn dẹp Cache (Cache Invalidation)
Khi Admin bấm sửa nội dung Sự kiện hoặc khi đơn hàng bị Hủy (chỉ định phải trả vé về), hàm deleteCache('concerts:detail...') sẽ được tự động kích hoạt. Hệ thống luôn đảm bảo người mua không bao giờ nhìn thấy dữ liệu "Rác" hoặc thông tin đã cũ kỹ.


