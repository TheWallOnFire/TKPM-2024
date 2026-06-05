Việc xây dựng một Mock Payment Gateway riêng cho môi trường Development là một tư duy cực kỳ chuẩn xác. Nó giúp bạn chủ động hoàn toàn trong việc test các kịch bản hóc búa (timeout, sai chữ ký, thanh toán lỗi) mà không bị phụ thuộc vào độ ổn định của Sandbox bên thứ 3, đồng thời cực kỳ hữu ích khi viết Automation Test.

Để hệ thống không bị rác code bởi các câu lệnh `if (env === 'dev')` rải rác khắp nơi, chúng ta sẽ áp dụng **Strategy Pattern** (một mẫu thiết kế cốt lõi trong nguyên tắc SOLID) để cấu trúc mã nguồn. Bằng cách này, luồng code chính sẽ không hề biết nó đang gọi cổng thật hay cổng mock.

Dưới đây là các bước triển khai chi tiết bằng Node.js và TypeScript:

### Bước 1: Định nghĩa Giao diện chung (The Interface)

Mọi cổng thanh toán (VNPAY, MoMo, hay Mock) đều phải tuân thủ một hợp đồng (contract) chung.

```typescript
// payment.interface.ts
export interface IPaymentGateway {
    // Tạo link thanh toán
    createPaymentUrl(orderId: string, amount: number): Promise<string>;
    
    // Xác thực Webhook từ cổng thanh toán gọi về
    verifyWebhookSignature(payload: any): boolean;
}

```

### Bước 2: Triển khai các Class cụ thể

Bây giờ bạn tạo các class thực thi giao diện này. Class `MockGateway` sẽ hoạt động như một diễn viên đóng thế.

```typescript
// momo.gateway.ts
export class MomoGateway implements IPaymentGateway {
    async createPaymentUrl(orderId: string, amount: number) {
        // Code băm chữ ký và gọi API thật của MoMo
        return "https://test-payment.momo.vn/v2/gateway/api/create...";
    }
    verifyWebhookSignature(payload: any) {
        // Logic kiểm tra hash thật
        return true; 
    }
}

// mock.gateway.ts
export class MockGateway implements IPaymentGateway {
    async createPaymentUrl(orderId: string, amount: number) {
        // Trả về một Route nội bộ do Frontend của bạn tự render
        return `http://localhost:3000/mock-payment?orderId=${orderId}&amount=${amount}`;
    }
    
    verifyWebhookSignature(payload: any) {
        // Luôn trả về true, hoặc kiểm tra một signature giả định đơn giản
        return payload.signature === 'mock_secret_signature';
    }
}

```

### Bước 3: Tiêm Dependency (Dependency Injection)

Tại nơi khởi tạo dịch vụ, bạn sử dụng biến môi trường để quyết định xem sẽ "gắn" cổng nào vào hệ thống. Việc này tuân thủ đúng nguyên tắc Dependency Inversion (chữ D trong SOLID) — Code tầng cao chỉ phụ thuộc vào Interface.

```typescript
// payment.factory.ts
import { IPaymentGateway } from './payment.interface';
import { MomoGateway } from './momo.gateway';
import { MockGateway } from './mock.gateway';

export const getPaymentGateway = (gatewayName: string): IPaymentGateway => {
    // Nếu đang ở Local và có bật cờ USE_MOCK_PAYMENT
    if (process.env.USE_MOCK_PAYMENT === 'true' && gatewayName === 'MOCK') {
        return new MockGateway();
    }
    
    if (gatewayName === 'MOMO') {
        return new MomoGateway();
    }
    
    throw new Error('Unsupported Gateway');
};

```

### Bước 4: Xây dựng Giao diện Mock (Trên Frontend)

Route `http://localhost:3000/mock-payment` sẽ render một trang UI đơn giản (chỉ hiển thị ở môi trường Dev) với thông tin đơn hàng và 2 nút bấm:

* 🟢 **Giả lập Thanh toán Thành công**
* 🔴 **Giả lập Thanh toán Thất bại**

### Bước 5: Bắn Webhook ảo từ Frontend

Luồng thanh toán thực tế hoạt động dựa trên Webhook, do đó Mock Gateway của bạn cũng phải làm được điều này để test trọn vẹn vòng đời đơn hàng.

Khi developer bấm nút **"Giả lập Thành công"** trên trang Mock ở Bước 4, Frontend sẽ thực hiện 2 việc tuần tự:

1. **Gọi thẳng vào API Webhook của Backend** với một payload giả:
```javascript
// Chạy ngầm bằng fetch/axios
await axios.post('http://localhost:8080/api/webhooks/mock', {
    orderId: "12345",
    resultCode: 0, // 0 là thành công
    amount: 500000,
    signature: "mock_secret_signature"
});

```


2. **Redirect trình duyệt** về trang `Return URL` (giống như cách MoMo làm):
```javascript
window.location.href = 'http://localhost:3000/payment/success?orderId=12345';

```



Chỉ với cấu trúc này, API Webhook của bạn ở Backend sẽ nhận được tín hiệu, tự động cập nhật Database, nhả Lock trên Redis và bắn Event tạo E-ticket y hệt như khi chạy trên Production, mà bạn không tốn một xu hay phải chờ đợi mạng từ Sandbox của đối tác.

Bạn có đang sử dụng thư viện Dependency Injection cụ thể nào (như InversifyJS hay NestJS) trong kiến trúc Backend của mình để quản lý các Service này không?