Đây là luồng thiết lập cực nhanh để bạn có thể test ngay lập tức trên local. Chúng ta sẽ đi từ cấu hình môi trường, setup app test, cho đến đoạn code TypeScript/Node.js để tạo link thanh toán.

### 1. Cấu hình biến môi trường (Backend)

Tạo file `.env` trong project của bạn và thêm bộ Public Key Sandbox mặc định của MoMo. Việc tách riêng ra `.env` giúp code tuân thủ nguyên tắc cấu hình độc lập (Configuration Independence), sau này đổi sang Production chỉ cần sửa ở đây:

```env
# MoMo Sandbox Config
MOMO_PARTNER_CODE=MOMOBKUN20180529
MOMO_ACCESS_KEY=klm05TvNCyPjzKEM
MOMO_SECRET_KEY=at67qH6mk8g5i1Peou6QDd2SQMdfqGlPTuv
MOMO_API_ENDPOINT=https://test-payment.momo.vn/v2/gateway/api/create

```

### 2. Chuẩn bị điện thoại đóng vai "Người mua"

1. **Cài đặt MoMo Test:** Truy cập `developers.momo.vn` > **Tài liệu** > **Tải ứng dụng**. Tải file APK (Android) hoặc qua TestFlight (iOS) và cài đặt. (Lưu ý gỡ app thật trước để tránh lỗi nhận diện deeplink).
2. **Tạo ví ảo:**
* Mở app, nhập một số điện thoại bất kỳ (VD: `0999999999`).
* Mã OTP ở môi trường Sandbox luôn là `000000`.
* Đặt mật khẩu và vào màn hình chính.


3. **Liên kết thẻ ảo:** Vào **Ví của tôi** > **Quản lý thẻ/tài khoản** > Thêm liên kết ngân hàng nội địa (VD: Agribank). Nhập số thẻ `9704 05XX XXXX XXXX` (bạn có thể nhập `9704 0512 3456 7890`). Sau đó nạp một ít tiền ảo vào ví.

### 3. Code logic tạo link thanh toán (TypeScript / Node.js)

Dưới đây là một Service nhỏ xử lý việc tạo mã băm (signature) và gọi API lên MoMo. Cấu trúc này giữ cho logic gọn gàng, tách biệt phần băm mã và phần gọi HTTP.

```typescript
import crypto from 'crypto';
import axios from 'axios';

// Định nghĩa interface cho Payload gọi lên MoMo
interface MoMoPaymentRequest {
    partnerCode: string;
    partnerName: string;
    storeId: string;
    requestId: string;
    amount: number;
    orderId: string;
    orderInfo: string;
    redirectUrl: string;
    ipnUrl: string;
    lang: string;
    requestType: string;
    signature: string;
    extraData: string;
}

export const createMoMoPayment = async (orderAmount: number, orderInfo: string) => {
    const partnerCode = process.env.MOMO_PARTNER_CODE as string;
    const accessKey = process.env.MOMO_ACCESS_KEY as string;
    const secretKey = process.env.MOMO_SECRET_KEY as string;
    const endpoint = process.env.MOMO_API_ENDPOINT as string;

    // Các thông số định danh đơn hàng (Nên dùng UUID hoặc timestamp để đảm bảo tính duy nhất)
    const orderId = `ORDER_${new Date().getTime()}`;
    const requestId = orderId; 
    
    // redirectUrl: Nơi MoMo trả user về sau khi thanh toán xong trên web/app
    const redirectUrl = "http://localhost:3000/payment-result";
    // ipnUrl: Webhook để MoMo gọi ngầm về backend cập nhật trạng thái (Cần dùng ngrok khi test local)
    const ipnUrl = "https://your-ngrok-domain.ngrok-free.app/api/webhook/momo";

    const requestType = "captureWallet";
    const extraData = ""; // Dùng để truyền thêm dữ liệu custom nếu cần

    // 1. Sắp xếp raw data theo thứ tự bảng chữ cái để tạo chữ ký
    const rawSignature = `accessKey=${accessKey}&amount=${orderAmount}&extraData=${extraData}&ipnUrl=${ipnUrl}&orderId=${orderId}&orderInfo=${orderInfo}&partnerCode=${partnerCode}&redirectUrl=${redirectUrl}&requestId=${requestId}&requestType=${requestType}`;

    // 2. Tạo signature chuẩn HMAC_SHA256
    const signature = crypto
        .createHmac('sha256', secretKey)
        .update(rawSignature)
        .digest('hex');

    // 3. Đóng gói Body Request
    const requestBody: MoMoPaymentRequest = {
        partnerCode,
        partnerName: "Test Store",
        storeId: "MomoTestStore",
        requestId,
        amount: orderAmount,
        orderId,
        orderInfo,
        redirectUrl,
        ipnUrl,
        lang: "vi",
        requestType,
        extraData,
        signature
    };

    try {
        // 4. Gửi Request sang MoMo
        const response = await axios.post(endpoint, requestBody);
        
        // Trả về payUrl (Link trang thanh toán) và deeplink (Để mở app MoMo)
        return {
            payUrl: response.data.payUrl,
            deeplink: response.data.deeplink 
        };
    } catch (error) {
        console.error("Lỗi khi gọi API MoMo:", error);
        throw error;
    }
}

```

### 4. Mở cổng cho Webhook (IPN)

Để MoMo có thể thông báo trạng thái giao dịch (thành công hay thất bại) về backend đang chạy trên máy tính của bạn, MoMo cần một đường dẫn Public.

Bạn tải và chạy **ngrok**:

```bash
ngrok http 3000 # Thay 3000 bằng port backend của bạn

```

Sau đó lấy link ngrok cấp (ví dụ: `[https://abcd-123.ngrok-free.app](https://abcd-123.ngrok-free.app)`) thay vào biến `ipnUrl` trong đoạn code trên.

Bây giờ bạn chỉ cần gọi hàm `createMoMoPayment(50000, "Thanh toan don hang demo")`, lấy cái `payUrl` trả về, mở trên trình duyệt (hoặc điện thoại có cài sẵn MoMo Test) là luồng thanh toán sẽ chạy trơn tru.