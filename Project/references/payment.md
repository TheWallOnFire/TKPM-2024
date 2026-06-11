# Quy trình thanh toán một cách chi tiết

## Giai đoạn thanh toán + Hướng thiết kế + Vấn đề

### Giai đoạn tạo yêu cầu tại frontend
- Trang chủ và trang chi tiết concert bị quá tải: Trang danh sách concert và trang chi tiết từng concert bị đọc với tần suất rất cao (hàng nghìn lần/giây trong giờ cao điểm) nhưng dữ liệu thay đổi không thường xuyên. Nếu mỗi request đều truy vấn thẳng vào database, hệ thống sẽ không chịu được tải. Cần có chiến lược cache hợp lý để giảm tải cho database mà vẫn đảm bảo dữ liệu đủ cập nhật (ví dụ: số vé còn lại phải phản ánh gần đúng thực tế).
    - Lớp ngoài cùng (Bảo vệ tĩnh): Toàn bộ thông tin hiển thị của vé SVIP (giá, sơ đồ) phải được Cache trên CDN (Content Delivery Network). Hàng vạn người F5 trang web sẽ chỉ lấy dữ liệu từ CDN, không ảnh hưởng đến Server.
    - Lớp trong: 
#### Đặt vé ở frontend

- Người dùng chọn loại vé, số lượng vé cần mua, sau đó thêm vào giỏ hàng
    - Người dùng chọn concert hiện đang bán vé
    - Người dùng vào trang loại vé, và chọn loại vé cần mua
    - Trong tab thêm vé vào giỏ, người dùng cần xem được loại vé đang được chọn, giá tiền của một vé, số lượng đang mua (có thể thay đổi), tổng giá tiền, nút thêm vào giỏ hàng và nút thanh toán ngay
- Trong bước thêm vé vào giỏ hàng:
    - Điều kiện để được thêm vào giỏ hàng:
        - Vé phải thuộc concert đang mở bán vé, và loại vé phải thuộc về concert đó
        - Số vé tối đa của mỗi loại không có giới hạn, chỉ khi đến bước thanh toán giỏ hàng mới kiểm tra giới hạn.

- Trong bước quản lý giỏ hàng:
    - Người dùng có thể thay đổi số lượng vé, xóa vé trực tiếp trên giao diện giỏ hàng
    - Các loại vé của cùng một concert cần được gom thành 1 khối. Và bên cạnh có toggle chọn vé để thanh toán (người dùng có thể specify loại vé mà người dùng muốn thanh toán - mặc định là không chọn gì hết)
    - Hiển thị số vé của loại này trong giỏ hàng và số lượng mà người dùng có thể mua tối đa
        - số lượng vé của loại có thể mua = min(số vé đang mở, số vé tối đa có thể mua hiện tại)
        - Số vé đang mở = số vé tối đa của loại vé đó - số vé đã bán ra - số vé đang được giữ bởi người khác
        - Số vé tối đa có thể mua hiện tại = giới hạn số vé cho mỗi người - số vé loại này mà người dùng đã mua trong quá khứ
    - Đảm bảo không có các tính năng sau:
        - Hiển thị thời gian cho từng loại vé, sau đó tự động xóa vé khỏi cửa hàng, điều này khiến cho code phức tạp, khó kiểm soát và dễ lỗi.
        - Hiển thị ID loại vé, điều này không cần thiết cho người dùng
    - Trong tab bên cạnh, hiện thông tin đơn hàng của các vé đang được chọn:
        - Tổng số vé cần mua
        - Số các sự kiện tương ứng
        - Phí giao dịch: thường miễn phí
        - Tổng tiền cần trả
        - Tạo 1 nút "Tạo đơn hàng"

#### Tạo đơn hàng
- Người dùng nhấn nút "Tạo đơn hàng": frontend gọi api tạo đơn hàng
    - Frontend: gửi danh sách vé cần thanh toán về server và chờ phản hồi:
        - Tạo 1 object chứa danh sách vé cần thanh toán, mỗi loại vé chứa id, số lượng và giá tiền tương ứng
        - Gửi dữ liệu trên về backend để xử lý và phản hồi.
        - Nếu thành công: Chuyển sang trang thanh toán để hoàn tất thủ tục: chỉnh sửa thông tin cá nhân, chọn cổng thanh toán và voucher (tùy chọn)
        - Nếu thất bại: Phản hồi lỗi cho frontend để người dùng biết vấn đề.
        - Áp dụng Rate Limiting chặt chẽ. Nếu một IP gửi 50 request mua vé trong 1 giây, khóa IP đó ngay lập tức.
        - Chống trừ tiền hai lần: Làm thế nào để đảm bảo một giao dịch mua vé chỉ được thực hiện đúng một lần dù khán giả bấm mua nhiều lần hoặc mạng bị ngắt giữa chừng? (gợi ý: Idempotency Key — cơ chế sinh key, nơi lưu trữ, cách kiểm tra trùng lặp, thời gian hết hạn)
    - Backend:
        - Nhận dữ liệu từ frontend, đưa vào middleware xử lý, validation các thông tin như tài khoản, loại vé, số vé,...
            - Xác thực loại vé và số vé dựa trên các điều kiện được nêu ở phần quản lý giỏ hàng ở server để đảm bảo tính đúng đắn của dữ liệu
            - Giới hạn vé per-user khó enforce dưới tải cao: Khi hàng chục nghìn người mua vé cùng lúc, cần đảm bảo giới hạn số vé mỗi tài khoản được áp dụng chính xác — không để một người mua vượt quá giới hạn dù gửi nhiều request đồng thời. Đây là bài toán tương tự tranh chấp chỗ ngồi nhưng ở phạm vi per-user thay vì toàn hệ thống. 
            - Kết hợp:
              - Redis + CSDL: Dùng Redis + CSDL để lưu trữ thông tin người dùng đã mua bao nhiêu vé mỗi loại, nếu vượt quá giới hạn thì phản hồi lỗi cho frontend
              - Message Queue: Sử dụng hàng đợi tin nhắn để xử lý các yêu cầu đặt vé sau khi vượt qua Redis
            - Nếu ko hợp lệ thì phản hồi lỗi cho frontend
        - Thực hiện việc giữ vé phải đảm bảo các yêu cầu sau:
            - Tranh chấp vé: khi đơn hàng tới server phải đảm bảo việc không có hai khán giả nào cùng nhận được vé cuối cùng.
                - Trong môi trường backend hiện đại sử dụng Node.js, TypeScript và PostgreSQL, sự kết hợp giữa Redis (ioredis) và một Message Queue (như BullMQ hoặc RabbitMQ) sẽ tạo ra một luồng xử lý cực kỳ mượt mà.
                - Khi redis bắt đầu chạy, Nạp kho (Pre-warming): Hệ thống cấu hình trước toàn bộ số lượng vé lên RAM Redis trước giờ mở bán. Đối tượng là concert sắp diễn ra (trong vòng 24h), lúc đó sẽ load số vé của từng loại vé (hiện tại) trong database vào redis để xử lý. Lặp lại việc cập nhật mỗi 24h.
                - Mỗi request tới server, đối với các concert chưa diễn ra thì truy vấn trực tiếp CSDL, với các concert sắp diễn ra thì sẽ truy vấn trên Redis trước rồi tới CSDL. Điều này giúp đảm bảo việc kiểm soát số lượng vé diễn ra nhanh chóng, tránh nghẽn vào giờ cao điểm.
                - Áp dụng message queue để xử lý các yêu cầu giữ vé của người dùng sau khi vượt qua Redis, Các Worker chạy ngầm sẽ nhặt tin nhắn này ra và thực hiện lệnh INSERT vào Database để tạo đơn hàng ở trạng thái PENDING (Chờ thanh toán) cùng với thời gian hết hạn (15 phút).
                - Chặn đứng request rác (Fast-Failure): Tất cả request đến sau khi kho vé chạm mốc 0 sẽ bị lớp Redis từ chối lập tức mà không chạm vào Database.
                - Dữ liệu trên Redis được cập nhật mỗi 15p từ CSDL, do đó sẽ có độ trễ nhỏ so với dữ liệu trên CSDL.
                - Hoàn tác tự động (Rollback): Cronjob quét và hủy các đơn hàng quá hạn 15 phút không thanh toán trong Database
            - Tải trọng đột biến: Hệ thống cần có cơ chế bảo vệ backend API khỏi bị quá tải, ngăn chặn bot và client gửi request liên tục, đồng thời đảm bảo tính công bằng giữa các khán giả thật. Giải pháp là áp dụng cơ chế Queue Tắt Dần (Rate Limiting & Load Shedding):
                - Web Application Firewall (WAF): Cấu hình WAF chặn các IP độc hại hoặc các user agent đáng ngờ trước khi chạm vào Load Balancer.
                - Rate Limiting Tầng 1 (Entry Level): Sử dụng Load Balancer (Nginx/HAProxy) để giới hạn số lượng request tối đa từ một IP trong một khoảng thời gian.
                - Rate Limiting Tầng 2 (Application Level): Sử dụng Redis để theo dõi tần suất request của từng người dùng. Nếu vượt ngưỡng, trả về lỗi 429 (Too Many Requests) ngay lập tức.
                - Load Shedding (Hy sinh tính năng): Nếu hệ thống quá tải nghiêm trọng (vượt ngưỡng an toàn), tạm thời vô hiệu hóa các tính năng ít quan trọng (ví dụ: gợi ý, thống kê) để ưu tiên xử lý giao dịch cốt lõi (mua vé).
                - Fixed Window
                - Sliding Window
                - Token Bucket
                - Leaky Bucket
    - Tạo đơn hàng:
      - Sau khi giữ vé, server sẽ ghi nhận yêu cầu và khởi tạo thông tin đơn hàng.
        - Các thông tin cơ bản như mã đơn hàng, số tiền, thời gian hết hạn,
        - Thời gian hết hạn thanh toán sẽ được tính là thời gian hiện tại + với thời gian giữ vé là 15phut
        - Cứ mỗi 15 phút, hệ thống sẽ kiểm tra lại bằng worker, nếu thời gian giữ vé đã hết thì sẽ huỷ đơn hàng, và nhả vé đã giữ vào lại kho.
        - Thời gian hiển thị thời gian còn lại cho người dùng (tức là thời gian giữ vé còn lại) là một bộ đếm thời gian hiện trên trang checkout của frontend.
        - Khi người dùng gửi request liên quan tới đơn hàng nhưng trong server đã bị quá hạn thì báo lỗi về người dùng.
        - Đơn hàng sẽ được ghi nhận là đang thanh toán
      - Frontend nhận được response success sẽ chuyển vào bước tiếp theo là trang checkout

#### Cung cấp thông tin thanh toán ở frontend
  - Hiện thông tin giỏ hàng: Các loại vé cần thanh toán, giá tiền mỗi loại, thời gian thanh toán.
  - Kiểm tra lại thông tin cá nhân: trang checkout hiện các thông tin cá nhân cần thiết cho việc thanh toán, và yêu cầu người dùng bổ sung đầy đủ hoặc thay đổi nếu cần 
  - Chọn cổng thanh toán: trang checkout hiện các cổng thanh toán có thể lựa chọn, người dùng chọn cổng thanh toán muốn sử dụng từ dialog chứa các cổng thanh toán. Các cổng thanh toán tuân theo thiết kế strategy pattern ở frontend, có interface chung, và phải trả thông tin về server theo đúng interface đã định nghĩa ở backend:
    - Cổng default: Cổng test
    - Cổng của VNPAY
    - Cổng của MoMo
    - Cổng của ZaloPay
    - Cổng của BTC
    - ... 
  - Chọn voucher: Không cài đặt tính năng này, nhưng cần có placeholder để đại diện. 
  - Nút "Thanh toán" trong trang payment gateway sẽ gửi dữ liệu trên tới server để xử lý, frontend sẽ vào trang process. Nút "Hủy thanh toán" để gửi yêu cầu hủy thanh toán tới Server. Nếu hết thời gian thanh toán sẽ tự hủy thanh toán, frontend sẽ hiển thị thông báo hủy thanh toán.

#### Tiếp nhận cổng thanh toán ở server
- Backend tiếp nhận thông tin;
  - Kiểm tra lại thời hạn giữ vé. Nếu đã hết hạn thì báo lỗi. Nếu chưa hết hạn thì tiếp tục, (ko giữ vé do đã giữ vé từ trước nên ko có bước này).
  - Thiết kế cổng thanh toán:
    - Cổng thanh toán sẽ được quản lý ở phần admin, để kiểm soát cổng thanh toán được phép sử dụng và cổng nào không.
    - Cách thiết kế ở backend: Giải pháp tối ưu là áp dụng Strategy Pattern (đảm bảo nguyên tắc Open/Closed trong SOLID).
      - Định nghĩa Interface chung: Tạo một interface IPaymentGateway bắt buộc phải có hàm createPaymentUrl(orderData).
      - Triển khai các Strategy: Tạo các class riêng biệt như MoMoStrategy và VNPayStrategy implement interface trên. Mỗi class sẽ tự chứa logic mã hóa và cấu hình riêng của cổng đó.
      - Thực thi (Context): Dựa vào tham số payment_method = 'momo' từ request của người dùng, server sẽ khởi tạo MoMoStrategy tương ứng để xử lý, giúp code rất gọn gàng và sau này muốn thêm ZaloPay, bạn chỉ cần tạo thêm class ZaloPayStrategy mà không cần sửa code cũ.
    - Cổng thanh toán mẫu:
      - Cổng thanh toán mẫu là một trang web giả lập quy trình thanh toán, hoạt động như sau:
        - Nằm độc lập với frontend, khi chạy docker thì docker khởi chạy cổng thanh toán ở port mới.
        - Giao diện của cổng thanh toán demo bao gồm các thông tin:
          - Hiển thị giao diện về cổng thanh toán, với demo các quy trình như tạo link thanh toán, giả lập thanh toán qua button thay vì thực sự thanh toán, phản hồi kết quả thành công hay thất bại về cho frontend, và các thông tin giao dịch tương ứng với kết quả.
          - Khi bấm nút "Giả lập thanh toán thành công" trên UI của Mock Gateway, nó phải thực hiện 2 việc song song:
            - Chuyển hướng trình duyệt về lại Frontend.
            - Bắn một API request về cấu hình Webhook URL của Backend bán vé.
        - Backend nhận webhook từ Mock Gateway để cập nhật trạng thái đơn hàng, xử lý vé, và gửi email. Tương tự một cổng thanh toán thật. Hãy nhớ áp dụng design pattern Strategy cho cấu hình.
        - Bạn nên làm thêm một giao diện nhỏ trên Mock Gateway để xem lịch sử (log) các Webhook đã bắn đi kèm mã phản hồi (HTTP 200, 400, 500) từ Backend trả về.
    - Cổng thanh toán mẫu được cài đặt làm cổng thanh toán mặc định payment_method = 'default'. Cài đặt của cổng thanh toán mẫu trong server phải tuân theo thiết kế chung design pattern strategy và interface của cổng thanh toán đã được định nghĩa trong backend. Các cổng thanh toán khác sẽ cài đặt tương tự (VNPAY, MoMo, ZaloPay, ...), và cổng thanh toán sẽ được chọn dựa vào tham số payment_method truyền lên.
  - Ký bảo mật dữ liệu (Data Hashing)
      - Đây là bước bắt buộc của mọi cổng thanh toán. Backend sẽ gom các thông tin: OrderID, Amount (Tổng tiền), ReturnURL (Đường link trả về sau khi thanh toán xong) thành một chuỗi văn bản. Sau đó, backend sử dụng Secret Key (được cấp bởi cổng thanh toán, lưu trong biến môi trường .env) kết hợp với thuật toán mã hóa (như HMAC-SHA256 hoặc SHA512) để băm chuỗi văn bản đó thành một chuỗi chữ ký (Signature).
      - Chuỗi chữ ký này sẽ được đính kèm vào payload gửi đi, giúp cổng thanh toán nhận diện được "request này do hệ thống của mình tạo ra, không phải do hacker tự chế".
  - Tạo Payment URL cho Client
    - Cuối cùng, Backend sẽ kết hợp URL gốc của cổng thanh toán với các tham số payload và chữ ký vừa tạo để tạo thành một đường link hoàn chỉnh (Payment URL).
    - Ví dụ response:
        {
          "status": "success",
          "orderId": "1024",
          "paymentUrl": "https://test-payment.momo.vn/v2/gateway/api/create?amount=5000000&orderId=1024&signature=abc123xyz..."
        }
    - Server sẽ đóng gói các thông tin này vào JSON gửi về cho frontend, frontend sẽ nhận được và chuyển hướng người dùng sang trang thanh toán của cổng thanh toán ở một tab mới.   

#### Thực hiện thanh toán ở cổng thanh toán
- Frontend sau khi nhận được paymentUrl từ server sẽ thực hiện chuyển hướng người dùng sang trang thanh toán của cổng thanh toán.
  - Trên Web: Frontend sẽ sang trang process, hiện giao diện của cổng thanh toán để người dùng thanh toán. (Trang này là cổng thanh toán được hiển thị trực tiếp trên trang web này, không phải chuyển sang 1 trang web của cổng thanh toán)
    - Mock gateway: Mock gateway là một trang web demo cổng thanh toán, hoạt động như sau:
      - Nằm độc lập với frontend, khi chạy docker thì docker khởi chạy cổng thanh toán ở port mới.
      - Giao diện của cổng thanh toán demo bao gồm các thông tin:
        - Hiển thị giao diện về cổng thanh toán, với demo các quy trình như tạo link thanh toán, giả lập thanh toán qua button thay vì thực sự thanh toán, phản hồi kết quả thành công hay thất bại về cho frontend, và các thông tin giao dịch tương ứng với kết quả.
        - Khi bấm nút "Giả lập thanh toán thành công" trên UI của Mock Gateway, nó phải thực hiện 2 việc song song:
          - Chuyển hướng trình duyệt về lại Frontend.
          - Bắn một API request về cấu hình Webhook URL của Backend bán vé.
      - Backend nhận webhook từ Mock Gateway để cập nhật trạng thái đơn hàng, xử lý vé, và gửi email. Tương tự một cổng thanh toán thật. Hãy nhớ áp dụng design pattern Strategy cho cấu hình.
      - Bạn nên làm thêm một giao diện nhỏ trên Mock Gateway để xem lịch sử (log) các Webhook đã bắn đi kèm mã phản hồi (HTTP 200, 400, 500) từ Backend trả về.
    - Các cổng khác thì vẫn như cũ, chỉ là frontend chuyển hướng sang trang web tương ứng với cổng thanh toán.
    - Từ giây phút này, Frontend của bạn tạm thời "ngủ đông". Người dùng hoàn toàn thao tác trên giao diện của cổng thanh toán.

#### Đón người dùng quay lại (Handle Return URL)
- Sau khi khách hàng quét mặt, nhập mã OTP và thanh toán xong (hoặc bấm nút "Hủy giao dịch"), cổng thanh toán sẽ lập tức chuyển hướng trình duyệt của họ quay ngược trở lại một đường link của Frontend mà bạn đã cấu hình trước đó (thường gọi là Return URL).
- Khi nhận được Return URL, Frontend sẽ tiến hành trích xuất (parse) các tham số trên URL (Query Parameters) để lấy orderId và resultCode.
- Trạng thái giao dịch lúc này sẽ là "Validation", và server sẽ thực hiện validation với giao dịch
- Cách xác thực giao dich ở server:
  - Khi khán giả thanh toán xong, cổng thanh toán sẽ chuyển hướng họ về lại Frontend kèm theo các tham số kết quả trên URL (ví dụ: ?orderId=1024&resultCode=0&amount=5000000&signature=abc...). Nếu Frontend chỉ đơn giản gửi chữ resultCode=0 xuống báo Server tạo vé, hacker có thể dễ dàng sửa URL trên trình duyệt để nhận vé miễn phí. Để "Double Check" (Xác thực chéo) dữ liệu này một cách an toàn tuyệt đối khi Frontend gọi xuống, Server của bạn phải thực hiện 3 lớp kiểm tra sau:
    - Lớp 1: Xác thực chữ ký (Signature Verification)
      - Cổng thanh toán sẽ không gửi riêng chữ ký, mà sẽ gộp chung vào chuỗi URL. Khi Frontend gửi về, Backend phải lấy chuỗi parameters đó, kết hợp với Secret Key của mình để tự tính toán lại chuỗi chữ ký (hash). Nếu kết quả hash tự tính này khớp y chang với chuỗi chữ ký mà cổng thanh toán gửi tới -> Chứng tỏ dữ liệu không bị ai chỉnh sửa trên đường đi.
    - Lớp 2: Truy vấn trạng thái trực tiếp với cổng thanh toán (Check Payment Status)
      - Dù cổng thanh toán báo resultCode=0 trên URL, Server của bạn vẫn nên gọi API riêng của cổng thanh toán để hỏi: "Hệ thống của anh có xác nhận lệnh 1024 này đã thanh toán chưa?". Đây là cách chắc chắn nhất để tránh trường hợp người dùng "troll" bằng cách edit URL.
    - Lớp 3: Kiểm tra trong database (Database Integrity Check)
      - Lấy dữ liệu từ Database ra so sánh:
        - orderId có tồn tại không?
        - Số tiền trong Database có khớp với số tiền người dùng vừa thanh toán không?
        - Số tiền trên URL có khớp với số tiền trong Database không?

  - Xử lý giao dịch thất bại/lỗi/không hợp lệ:
    - Giao dịch drop trong quá trình xác thực với server?
    - Giao dịch bị cổng thanh toán từ chối? 

  - Xác thực thành công: 
    - Đổi trạng thái bảng orders từ VALIDATING sang PAID.


#### Gửi vé cho người dùng
- Sau khi xác thực thành công, Server ghi nhận lại và hoàn thiện bước xử lý vé:
  - Bước "Hoàn thiện xử lý vé" (Ticket Fulfillment) là chặng cuối cùng để giao sản phẩm tận tay khách hàng. Lúc này, áp lực về việc tranh chấp vé không còn nữa, mục tiêu tối thượng chuyển sang tính toàn vẹn dữ liệu và trải nghiệm người dùng.
    - Ghi nhận Database (ACID Transaction): Sau khi "Double Check" cổng thanh toán trả về kết quả thành công, Server lập tức mở một giao dịch cơ sở dữ liệu (Transaction) với PostgreSQL để chốt hạ quyền sở hữu vé.
    - Các vé sẽ lưu theo loại vé và số lượng đã mua của mỗi loại. Dữ liệu này là thống kê số vé mua, không phải là từng vé cụ thể. Ví dụ: Mua 5 vé, thì lưu "5" vào cột quantity.
    - Có Bảng Using_tickets để lưu trữ thông tin vé đã sử dụng. Bảng này sẽ lưu trữ từng vé cụ thể, có mã QR. Khi vé được sử dụng thì sẽ update lại using_status.
      - Người dùng gửi yêu cầu tạo vé: Trong trang quản lý vé hiện tất cả vé đã mua của người dùng dựa trên bảng Vé đã mua. Mỗi khi cần 1 vé, người dùng sẽ chọn 1 vé trong danh sách và chọn nút "tạo vé"
      - Lúc này frontend sẽ gửi request tạo vé tương ứng tới server, server sẽ double check request một lần nữa (kiểm tra số vé mua có đủ không = số vé đã mua - tổng số vé đã sử dụng). Nếu đủ thì server tạo 1 vé tương ứng và thêm vào bảng using_tickets.
      - Dữ liệu vé tạo ra như id, mã QR, số seat, price, name, đã dùng,... sẽ được ghi trong bảng using_tickets. Server sẽ gửi lại người dùng thông tin cơ bản của vé như id về người dùng
      - Frontend sẽ sang trang chi tiết vé tương ứng dựa trên id của vé. Lúc này server sẽ gửi các thông tin cụ thể của vé như mã QR, số seat, price, name,... cho frontend, frontend sẽ hiển thị cho người dùng thông qua trang chi tiết vé
      - Trong trang chi tiết vé có nút "Tải vé" để tải vé về máy dưới dạng pdf. Có nút "Chia sẻ" để chia sẻ vé (share link)
      - Nếu vé đã được sử dụng thì không hiện mã QR và thay thế bằng một ảnh thông báo đã sử dụng.


#### Xem danh sách vé
- Người dùng xem danh sách vé bằng cách truy cập: /tickets
- Chỉ có các vé của đơn hàng trong DB có trạng thái PAID mới hiện.
- Khi muốn dùng vé, ấn chọn loại vé tương ứng rồi ấn tạo mã QR, server sẽ double check request một lần nữa (kiểm tra số vé mua có đủ không = số vé đã mua - tổng số vé đã sử dụng). Nếu đủ thì server tạo 1 vé tương ứng và thêm vào bảng using_tickets. Sau đó chuyển đến trang chi tiết vé.
  - Trong trang chi tiết vé sẽ hiển thị mã QR và các thông tin của vé như id, mã QR, số seat, price, name, đã dùng,...


#### Xem lịch sử giao dịch
- Luồng trạng thái đơn hàng:
  - Từ tạo đơn hàng: "PENDING" -> "PROCESSING" -> "VALIDATING" -> "PAID"
    - PENDING: Đang tạo đơn hàng và xử lý các bước như chọn cổng thanh toán...
    - PROCESSING: Đang xử lý giao dịch như chờ thanh toán tại cổng,...
    - VALIDATING: Đang xác thực giao dịch ở server
    - PAID: Đã xác thực xong thanh toán