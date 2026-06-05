Tích hợp cổng thanh toán (như VNPAY, MoMo, ZaloPay) nhìn chung đều tuân theo một tiêu chuẩn luồng giao tiếp khá giống nhau. Bí quyết để tích hợp thành công không nằm ở việc gọi API, mà nằm ở **cách bạn mã hóa dữ liệu (Tạo chữ ký)** và **cách bạn xử lý bất đồng bộ (Webhook)**.

Dưới đây là 5 bước chuẩn hóa để tích hợp bất kỳ cổng thanh toán nào vào hệ thống của bạn:

### Bước 1: Chuẩn bị môi trường (Sandbox)

Đừng bao giờ code thẳng bằng tài khoản thật. Các cổng thanh toán đều cung cấp môi trường Sandbox (thử nghiệm) cho Developer.

1. Đăng ký tài khoản Developer trên portal của VNPAY/MoMo.
2. Lấy bộ khóa bảo mật (API Keys), thường bao gồm:
* `PartnerCode` (hoặc `TmnCode`): Mã định danh doanh nghiệp của bạn.
* `AccessKey`: Khóa công khai để định danh request.
* `SecretKey` (hoặc `HashSecret`): Khóa bí mật dùng để mã hóa dữ liệu. **Tuyệt đối không để lọt khóa này ra Frontend hoặc đẩy lên GitHub.**



---

### Bước 2: Khởi tạo URL Thanh toán (Create Payment)

Đây là bước Backend của bạn nói chuyện với VNPAY/MoMo để xin một đường link tính tiền cho khách.

1. **Thu thập dữ liệu:** Backend gom các thông tin của đơn hàng: `Mã đơn (orderId)`, `Số tiền (amount)`, `Nội dung (orderInfo)`.
2. **Cài đặt điểm rơi:** Bạn phải khai báo 2 đường link quan trọng:
* `returnUrl`: Link để đẩy khách về Frontend sau khi thanh toán xong (Ví dụ: `https://domain.com/payment/success`).
* `notifyUrl` (hoặc `ipnUrl`): Link API Backend để cổng thanh toán "bắn" Webhook về (Ví dụ: `https://api.domain.com/v1/payments/webhook`).


3. **Tạo chữ ký (Signature):** Đây là bước hay bị lỗi nhất. Bạn phải gom tất cả các tham số trên, sắp xếp theo thứ tự bảng chữ cái (Alpha-bet), ghép thành một chuỗi (query string), rồi dùng `SecretKey` băm (Hash) chuỗi đó bằng thuật toán `HMAC_SHA256` hoặc `SHA256`.
4. **Gửi Request:** Backend đóng gói cục dữ liệu (kèm chữ ký) gửi sang API của cổng thanh toán. Cổng sẽ trả về một `payment_url`.
5. **Redirect:** Backend ném `payment_url` này cho Frontend, Frontend sẽ tự động mở trang web của VNPAY/MoMo để khách quét mã.

---

### Bước 3: Đón khách về nhà (Xử lý Return URL)

Khách nhập mã PIN trên app MoMo xong, MoMo sẽ tự động đẩy trình duyệt của khách về cái `returnUrl` mà bạn đã đăng ký ở Bước 2.

* Trên URL này, MoMo/VNPAY sẽ đính kèm vài tham số báo trạng thái cơ bản: `?orderId=123&resultCode=0`.
* **Nhiệm vụ của Frontend:** Lấy tham số này để hiện giao diện (Ví dụ: Chữ màu xanh "Giao dịch đang được xử lý").
* **Nhiệm vụ của Backend:** Không làm gì cả. **Tuyệt đối không dùng luồng này để cập nhật Database sang Đã thanh toán (PAID)** vì khách có thể giả mạo URL này cực kỳ dễ dàng.

---

### Bước 4: Xử lý nguồn chân lý (Lập trình Webhook / IPN)

Đây là "trái tim" của hệ thống thanh toán. Backend của bạn phải mở một API công khai (Public API) để nhận tin nhắn ngầm từ máy chủ của VNPAY/MoMo.

1. **Nhận dữ liệu:** API của bạn nhận một cục JSON (MoMo) hoặc Query String (VNPAY) chứa trạng thái thực sự của đơn hàng.
2. **Xác thực chữ ký (Verify Signature):** Giống hệt Bước 2, bạn lấy các dữ liệu nhận được, tự băm bằng `SecretKey` của mình. Nếu chữ ký bạn tự băm **khớp** với chữ ký VNPAY/MoMo gửi kèm $\rightarrow$ Dữ liệu chuẩn, không bị hacker dọc đường sửa đổi.
3. **Kiểm tra luỹ đẳng (Idempotency):** Check xem `orderId` này đã được cập nhật thành `PAID` chưa. Nếu rồi thì bỏ qua.
4. **Cập nhật hệ thống:** Trừ vé, đổi trạng thái đơn hàng, gửi email cho khách.
5. **Trả lời cổng thanh toán:** API Webhook của bạn **bắt buộc** phải trả về một HTTP Code `200 OK` (hoặc format JSON đúng chuẩn tài liệu yêu cầu). Nếu bạn không trả về chuẩn, VNPAY/MoMo sẽ tưởng hệ thống bạn bị sập và sẽ "bắn" Webhook lại liên tục trong nhiều giờ.

---

### Bước 5: Truy vấn trạng thái (Query/Check Status API)

Không phải lúc nào Bước 4 cũng suôn sẻ (do đứt cáp, server bạn bảo trì lúc khách thanh toán...). Bạn cần làm thêm một hàm ở Backend gọi sang API `Check Transaction Status` của VNPAY/MoMo.

* Hàm này dùng để **kiểm tra chéo (Cross-check)** trong các trường hợp: Đơn hàng quá 10 phút chưa thấy Webhook về (Worker tự động gọi hàm này để xem khách đã trả tiền chưa trước khi hủy vé).

---

### Kỹ thuật Tạo chữ ký (HMAC SHA256)

Đây là ví dụ mã hóa bằng Node.js khi tạo chữ ký gửi cho MoMo/VNPAY:

```javascript
const crypto = require('crypto');

function createSignature(dataObj, secretKey) {
  // 1. Sắp xếp key theo thứ tự bảng chữ cái
  const sortedKeys = Object.keys(dataObj).sort();
  
  // 2. Nối chuỗi định dạng key=value&key2=value2
  const signData = sortedKeys.map(key => `${key}=${dataObj[key]}`).join('&');
  
  // 3. Băm chuỗi bằng HMAC_SHA256
  const hmac = crypto.createHmac('sha256', secretKey);
  const signature = hmac.update(Buffer.from(signData, 'utf-8')).digest('hex');
  
  return signature;
}
```

Luôn đảm bảo bạn sử dụng đúng `SecretKey` được cấp và kiểm tra lại tài liệu của từng cổng thanh toán để biết chính xác các trường dữ liệu nào cần được đưa vào thuật toán băm.