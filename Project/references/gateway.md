Lựa chọn kết hợp Strategy Pattern (Mẫu Chiến lược) và Adapter Pattern (Mẫu Bộ chuyển đổi) cho hệ thống thanh toán là một quyết định kiến trúc cực kỳ xuất sắc.

Trong Node.js, vì không có khái niệm Interface nghiêm ngặt như Java hay C#, chúng ta sẽ dùng một Base Class (Lớp cơ sở) đóng vai trò như một "Bản hợp đồng chung". Các cổng thanh toán (Mock, MoMo, ZaloPay...) sẽ kế thừa lớp này và bắt buộc phải tuân thủ hợp đồng đó (đây chính là các Adapter).

Dưới đây là cấu trúc thư mục và bộ code khung (boilerplate) chuẩn xác nhất để bạn áp dụng:

1. Cấu trúc thư mục (Folder Structure)
Hãy tạo thư mục payment bên trong src/services/ (hoặc src/modules/) của bạn:

Plaintext
src/
 └── services/
      └── payment/
           ├── payment.manager.js      # Trạm điều phối (Context/Factory)
           ├── base.payment.js         # Bản hợp đồng chung (Strategy Interface)
           └── adapters/               # Các lõi thanh toán (Adapters)
                ├── mock.adapter.js    # Cổng giả lập (Đang dùng)
                ├── momo.adapter.js    # Ví MoMo (Chưa làm)
                ├── zalopay.adapter.js # Ví ZaloPay (Chưa làm)
                └── vnpay.adapter.js   # Cổng VNPay (Chưa làm)
2. Định nghĩa "Bản Hợp Đồng Chung" (Base Strategy)
Tạo file base.payment.js. Bất kỳ cổng thanh toán nào muốn "cắm" vào hệ thống của bạn đều phải kế thừa class này và viết lại (override) 3 hàm cơ bản. Nếu không viết lại, hệ thống sẽ báo lỗi ngay lập tức.

JavaScript
// src/services/payment/base.payment.js

class BasePaymentStrategy {
  constructor(providerName) {
    this.providerName = providerName;
  }

  /**
   * Bước 1: Khởi tạo thanh toán, trả về Link/Mã QR cho Client
   */
  async createPaymentUrl(orderId, amount, orderInfo) {
    throw new Error(`[${this.providerName}] Phương thức createPaymentUrl() chưa được xây dựng.`);
  }

  /**
   * Bước 2: Xác minh tính hợp lệ của Webhook (Chữ ký bảo mật)
   */
  verifyWebhookSignature(payload) {
    throw new Error(`[${this.providerName}] Phương thức verifyWebhookSignature() chưa được xây dựng.`);
  }

  /**
   * Bước 3: (Tùy chọn) Chủ động gọi sang cổng thanh toán để hỏi trạng thái đơn
   */
  async checkPaymentStatus(orderId) {
    throw new Error(`[${this.providerName}] Phương thức checkPaymentStatus() chưa được xây dựng.`);
  }
}

module.exports = BasePaymentStrategy;
3. Xây dựng các Lõi Thanh Toán (The Adapters)
A. Lõi Giả Lập (Mock Adapter)
Tạo file mock.adapter.js. File này sẽ thực thi hợp đồng chung bằng các logic giả.

JavaScript
// src/services/payment/adapters/mock.adapter.js
const BasePaymentStrategy = require('../base.payment');
const crypto = require('crypto');

class MockPaymentAdapter extends BasePaymentStrategy {
  constructor() {
    super('MOCK_GATEWAY');
    this.secretKey = process.env.MOCK_WEBHOOK_SECRET || 'mock_secret_key';
  }

  async createPaymentUrl(orderId, amount, orderInfo) {
    console.log(`[Mock] Đang tạo link thanh toán cho đơn hàng ${orderId} (Giá trị: ${amount})`);
    // Trả về một link trỏ thẳng về frontend của bạn để test UI
    return {
      paymentUrl: `http://localhost:3000/mock-bank?orderId=${orderId}&amount=${amount}`,
      qrCode: "mock_qr_string_data"
    };
  }

  verifyWebhookSignature(payload) {
    // Giả lập logic kiểm tra chữ ký
    const { data, signature } = payload;
    const expectedSignature = crypto
      .createHmac('sha256', this.secretKey)
      .update(JSON.stringify(data))
      .digest('hex');

    if (signature !== expectedSignature) {
      throw new Error("Mock Webhook Signature Invalid!");
    }
    return true; // Hợp lệ
  }

  async checkPaymentStatus(orderId) {
    // Luôn trả về giả lập là đã thanh toán khi check ngầm
    return { status: 'PAID', transactionId: `mock_txn_${Date.now()}` };
  }
}

module.exports = MockPaymentAdapter;
B. Đặt chỗ trống cho các cổng thực tế (Ví dụ: MoMo)
Tạo file momo.adapter.js. Hiện tại bạn chưa code, nhưng cấu trúc đã sẵn sàng.

JavaScript
// src/services/payment/adapters/momo.adapter.js
const BasePaymentStrategy = require('../base.payment');

class MoMoPaymentAdapter extends BasePaymentStrategy {
  constructor() {
    super('MOMO_GATEWAY');
    // Nơi load API Key, Secret Key của MoMo từ process.env
  }

  async createPaymentUrl(orderId, amount, orderInfo) {
    // TODO: Viết logic gọi API /v2/gateway/api/create của MoMo ở đây
    console.log("Đang gọi API MoMo...");
    return { paymentUrl: "https://momo.vn/pay/..." };
  }

  verifyWebhookSignature(payload) {
    // TODO: Viết thuật toán HMAC SHA256 chuẩn của MoMo
  }
}

module.exports = MoMoPaymentAdapter;
(Bạn làm tương tự cho file zalopay.adapter.js và vnpay.adapter.js)

4. Thiết lập Trạm Điều Phối (Payment Manager)
File này sẽ đóng vai trò quyết định xem lúc chạy ứng dụng, nó sẽ lôi cái Adapter nào ra để dùng.

JavaScript
// src/services/payment/payment.manager.js
const MockAdapter = require('./adapters/mock.adapter');
const MoMoAdapter = require('./adapters/momo.adapter');
// const ZaloPayAdapter = require('./adapters/zalopay.adapter');
// const VNPayAdapter = require('./adapters/vnpay.adapter');

class PaymentManager {
  constructor() {
    this.strategies = {
      mock: new MockAdapter(),
      momo: new MoMoAdapter(),
      // zalopay: new ZaloPayAdapter(),
      // vnpay: new VNPayAdapter()
    };
  }

  /**
   * Lấy ra cổng thanh toán dựa theo cấu hình
   * @param {string} providerName - 'mock', 'momo', 'vnpay'...
   */
  getProvider(providerName) {
    // Nếu không truyền gì, lấy mặc định từ biến môi trường
    const provider = providerName || process.env.PAYMENT_PROVIDER || 'mock';
    
    const strategy = this.strategies[provider.toLowerCase()];
    if (!strategy) {
      throw new Error(`Cổng thanh toán [${provider}] không được hỗ trợ!`);
    }
    
    return strategy;
  }
}

// Export một instance duy nhất (Singleton)
module.exports = new PaymentManager();
Cách hệ thống của bạn sẽ sử dụng nó (Ví dụ cực ngắn)
Bây giờ, tại Controller tạo đơn hàng của bạn, code sẽ thanh thoát như thế này:

JavaScript
const paymentManager = require('../../services/payment/payment.manager');

exports.checkout = async (req, res) => {
  const { orderId, amount, paymentMethod } = req.body; 
  // paymentMethod khách chọn: 'momo', 'vnpay', hoặc để trống sẽ lấy 'mock' từ .env

  try {
    // 1. Lấy đúng lõi thanh toán
    const paymentProvider = paymentManager.getProvider(paymentMethod);

    // 2. Gọi hàm chung không cần biết bên dưới là MoMo hay Mock
    const paymentData = await paymentProvider.createPaymentUrl(orderId, amount, "Thanh toán vé");

    res.json({ success: true, url: paymentData.paymentUrl });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
}
Kiến trúc đã thiết lập xong, vững chãi và cực kỳ dễ bảo trì. Bạn có muốn đi tiếp sang việc thiết lập mã Controller thực tế và tích hợp Prisma Database cho Bước 3 (Khởi tạo đơn hàng) ngay bây giờ không?

Để hệ thống thanh toán hoạt động trơn tru và an toàn tuyệt đối (không mất tiền của khách, không bị hacker nạp khống), chúng ta cần thiết kế chi tiết 3 luồng xử lý (Flows) và chuẩn bị kỹ lưỡng cấu trúc Cơ sở dữ liệu.

Dưới đây là bản thiết kế chi tiết cho từng thành phần trong hệ thống của bạn.

1. Thiết kế Cơ sở dữ liệu (Prisma Schema)
Cơ sở dữ liệu phải theo dõi được trạng thái của dòng tiền. Trong file schema.prisma, bảng Order (Đơn hàng) của bạn cần có các trường dữ liệu bắt buộc sau:

Đoạn mã
enum OrderStatus {
  PENDING    // Đang chờ thanh toán
  PAID       // Đã thanh toán thành công
  CANCELLED  // Đã hủy (Do hết hạn hoặc khách tự hủy)
  FAILED     // Thanh toán thất bại (Thẻ lỗi, không đủ tiền)
}

model Order {
  id            String      @id @default(uuid())
  userId        String
  totalAmount   Int         // Tổng tiền (VNĐ)
  status        OrderStatus @default(PENDING)
  paymentMethod String      // Lưu cổng khách chọn: 'MOCK', 'MOMO', 'VNPAY'...
  transactionId String?     // Mã giao dịch từ phía ngân hàng/cổng thanh toán trả về
  expiresAt     DateTime    // Thời điểm đơn hàng hết hạn (VD: 15 phút sau khi tạo)
  createdAt     DateTime    @default(now())
  updatedAt     DateTime    @updatedAt
  
  // Các quan hệ khác như User, Ticket...
}
2. Luồng 1: Khởi tạo thanh toán (Checkout API)
Đây là lúc khách hàng bấm nút "Thanh toán" trên ứng dụng. API này (POST /api/orders) sẽ làm nhiệm vụ tạo đơn và trả mã QR về.

Các bước logic thiết kế:

Kiểm tra nghiệp vụ (Validation): Kiểm tra xem vé khách muốn mua còn trống không. Nếu còn, tạm thời "giữ chỗ" (Lock vé).

Tạo đơn hàng PENDING: Lưu thông tin vào CSDL với trạng thái PENDING và hẹn giờ expiresAt là hiện tại + 15 phút.

Gọi Trạm Điều Phối (Payment Manager): Dựa vào paymentMethod khách truyền lên, lấy đúng Adapter (Mock, MoMo, VNPay...) để sinh ra paymentUrl (Link thanh toán) hoặc dữ liệu QR.

Hẹn giờ hủy đơn (BullMQ): Ném ID của đơn hàng vừa tạo vào hàng đợi order-expiry-queue của BullMQ. Thiết lập độ trễ (Delay) đúng bằng 15 phút.

Phản hồi Client: Trả paymentUrl về cho Client để hiển thị mã QR. Lúc này, Client bắt đầu mở kết nối Socket.IO tham gia vào phòng (room) mang tên ID đơn hàng.

3. Luồng 2: Xác nhận qua Webhook (Xử lý Bất đồng bộ)
Khi người dùng quét mã và chuyển tiền xong, Ngân hàng/Gateway sẽ âm thầm gọi một API (Webhook) của bạn, ví dụ: POST /api/webhooks/payment. Đây là trái tim của hệ thống thanh toán.

Các bước logic thiết kế (Cực kỳ nghiêm ngặt):

Xác minh chữ ký (Verify Signature): Ném toàn bộ payload (dữ liệu gửi đến) vào hàm verifyWebhookSignature của Adapter tương ứng để kiểm tra xem có đúng ngân hàng gửi không. Nếu sai chữ ký -> Chặn ngay lập tức (Hacker đang tấn công).

Tính lũy đẳng (Idempotency): * Truy vấn DB tìm đơn hàng bằng ID.

Nếu trạng thái đơn hàng đã là PAID -> Bỏ qua và trả về HTTP 200 (Gateway thường gửi Webhook 2-3 lần cho chắc ăn, nếu bạn không kiểm tra bước này, hệ thống có thể sẽ gửi vé 2 lần cho khách).

Cập nhật CSDL: Đổi trạng thái Order từ PENDING thành PAID. Lưu transactionId của ngân hàng lại để sau này đối soát.

Cấp phát vé: Tạo mã vé (Ticket) thật sự trong DB gửi cho user.

Kích hoạt Real-time (Socket.IO): Dùng lệnh io.to(orderId).emit('payment_success', data) để báo cho màn hình điện thoại của khách biết là tiền đã vào, tự động chuyển sang trang thành công.

4. Luồng 3: Quản lý Rủi ro & Hết hạn (Background Worker)
Sẽ có 2 trường hợp lỗi thực tế xảy ra:

Khách tạo đơn xong đi ngủ, không thanh toán.

Khách trả tiền rồi, nhưng đúng lúc đó Cáp quang biển đứt, Webhook của ngân hàng không bắn về Server của bạn được. Tiền đã mất nhưng app vẫn báo PENDING.

Đó là lý do ta cần BullMQ Worker xử lý cái Job đã hẹn giờ ở Luồng 1 (15 phút sau khi tạo đơn).

Các bước logic thiết kế của Worker:

Gắp Job ra xử lý: Worker nhận được Job chứa orderId.

Kiểm tra DB: Truy vấn xem đơn này đang ở trạng thái nào. Nếu đã PAID -> Hoàn thành Job, không làm gì cả.

Nếu vẫn PENDING (Bước quan trọng): Worker không được hủy đơn ngay. Nó phải gọi hàm checkPaymentStatus(orderId) từ Adapter của cổng thanh toán để "hỏi chéo" lại ngân hàng xem thực sự đơn này đã có tiền vào chưa (Fallback Mechanism).

Quyết định cuối cùng:

Nếu ngân hàng báo "Đã thanh toán" -> Server bị rớt Webhook. Worker sẽ cập nhật DB thành PAID và cấp vé (Khắc phục sự cố tự động).

Nếu ngân hàng báo "Chưa thanh toán" -> Cập nhật DB thành CANCELLED. Nhả vé (Unlock) để người khác có thể mua.

Với 3 luồng thiết kế này, hệ thống của bạn có thể hoạt động 24/7 một cách tự động, bảo mật và không sợ thất thoát dữ liệu ngay cả khi mạng bị lỗi.