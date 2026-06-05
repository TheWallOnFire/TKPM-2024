Tiếp nối tư duy thiết kế hệ thống chịu tải tốt, linh hoạt và tuân thủ các nguyên tắc Clean Code (như OCP và Single Responsibility), dưới đây là chi tiết phương án thiết kế bộ lọc động (Dynamic Filtering) cho 3 trang còn lại: **Danh sách vé**, **Nghệ sĩ**, và **Lịch sử thanh toán** được viết chuẩn xác theo kiến trúc Prisma Schema thực tế của dự án.

---

### 1. Bộ lọc cho Trang Danh sách vé (My Tickets)

Trang này phục vụ cá nhân khán giả để quản lý các vé họ đã sở hữu, chuẩn bị đi xem hoặc đã sử dụng. Dữ liệu sẽ được truy vấn từ bảng `tickets` và JOIN với `concerts`, `ticket_types`.

#### A. Tiêu chí lọc UI/UX

* **Tìm kiếm:** Theo mã QR Code, tên Concert hoặc tên Nghệ sĩ biểu diễn.
* **Trạng thái vé (`ticketStatus`):** Chưa sử dụng (`VALID`), Đã check-in (`USED`), Đã hủy/Thu hồi (`REVOKED`).
* **Hạng vé (`ticketType`):** SVIP, VVIP, CAT1, CAT2...
* **Khoảng thời gian diễn ra concert (`eventDate`):** Từ ngày - Đến ngày.
* **Sắp xếp (`sortBy`):** Ngày diễn ra sự kiện gần nhất, Ngày mua vé mới nhất.

#### B. Thiết kế Backend DTO & Logic (Prisma)

```typescript
export interface TicketFilterDTO {
  userId: string; // Bắt buộc để cô lập dữ liệu của chính user đó
  search?: string;
  status?: 'VALID' | 'USED' | 'REVOKED';
  ticketTypeId?: string;
  fromDate?: string;
  toDate?: string;
  sortBy?: 'event_date' | 'purchased_at';
  sortOrder?: 'asc' | 'desc';
  page?: number;
  limit?: number;
}
```

**Xử lý Logic tại Controller/Service:**

```javascript
// Dùng Prisma Model: tickets
const whereClause = { user_id: filters.userId };

if (filters.search) {
  whereClause.OR = [
    { qr_code: { contains: filters.search, mode: 'insensitive' } },
    {
      orders: {
        concerts: {
          OR: [
            { title: { contains: filters.search, mode: 'insensitive' } },
            { artist_name: { contains: filters.search, mode: 'insensitive' } }
          ]
        }
      }
    }
  ];
}

if (filters.status) {
  // Mapping từ logic Frontend sang DB Enum
  whereClause.status = filters.status;
}

if (filters.ticketTypeId) {
  whereClause.ticket_type_id = filters.ticketTypeId;
}

if (filters.fromDate || filters.toDate) {
  whereClause.orders = {
    concerts: {
      event_date: {
        gte: filters.fromDate ? new Date(filters.fromDate) : undefined,
        lte: filters.toDate ? new Date(filters.toDate) : undefined,
      }
    }
  };
}
```

#### C. Tối ưu Database (Prisma Index)

Bảng `tickets` có thể phình to rất nhanh khi hệ thống bán ra hàng triệu vé. Việc đánh index đúng cách là bắt buộc.
*Trong `06_tickets.prisma` đã định nghĩa:*
```prisma
@@index([user_id], map: "idx_tickets_user_id")
@@index([order_id], map: "idx_tickets_order_id")
@@index([qr_code], map: "idx_tickets_qr_code")
```

---

### 2. Bộ lọc cho Trang Danh sách Nghệ sĩ (Artists)

**Lưu ý Kiến trúc:** Hệ thống của chúng ta *không có bảng `artists` độc lập*. Dữ liệu nghệ sĩ hiện tại được nhúng dưới dạng cột `artist_name` và `genres` trong bảng `concerts`.
Do đó, trang "Nghệ sĩ" thực chất là một tính năng truy vấn tổng hợp (Aggregation) và gom nhóm (Group By) từ bảng `concerts` để trả về danh sách các nghệ sĩ duy nhất và số lượng concert của họ.

#### A. Tiêu chí lọc UI/UX

* **Tìm kiếm:** Theo tên nghệ sĩ hoặc nghệ danh.
* **Thể loại âm nhạc (`genres`):** Pop, Rock, Rap, Indie, K-Pop... (Cho phép chọn nhiều).
* **Trạng thái hoạt động (`status`):** Đang có concert mở bán (`ON_TOUR`), Đã từng tổ chức (`ACTIVE`).
* **Sắp xếp (`sortBy`):** Theo tên chữ cái (A-Z), Theo số lượng concert tổ chức.

#### B. Thiết kế Backend DTO & Logic

```typescript
export interface ArtistFilterDTO {
  search?: string;
  genres?: string[];
  status?: 'ON_TOUR' | 'ACTIVE';
  sortBy?: 'name' | 'concert_count';
  sortOrder?: 'asc' | 'desc';
  page?: number;
  limit?: number;
}
```

**Xử lý Logic (Prisma `groupBy`):**

```javascript
// Bước 1: Lọc danh sách concert chứa nghệ sĩ phù hợp
const concertWhere = { status: 'PUBLISHED' };

if (filters.search) {
  concertWhere.artist_name = { contains: filters.search, mode: 'insensitive' };
}

if (filters.genres && filters.genres.length > 0) {
  // PostgreSQL Array overlap / contains logic trong Prisma
  concertWhere.genres = { hasSome: filters.genres };
}

if (filters.status === 'ON_TOUR') {
  concertWhere.event_date = { gt: new Date() };
  concertWhere.available_tickets = { gt: 0 };
}

// Bước 2: Group By để lấy danh sách các Nghệ Sĩ duy nhất
const artistsAggregation = await prisma.concerts.groupBy({
  by: ['artist_name'],
  where: concertWhere,
  _count: {
    id: true // Đếm số lượng concert
  },
  // Lưu ý: Prisma GroupBy chưa hỗ trợ Sort động phức tạp kết hợp Pagination tốt,
  // Thường xử lý mảng trong Code Node.js cho bước Pagination.
});
```

#### C. Tối ưu Database

Trong `02_concerts.prisma`, nếu tính năng tìm kiếm nghệ sĩ được dùng thường xuyên:
* Cân nhắc tạo index B-Tree hoặc GIN trên cột `artist_name`.
* Cân nhắc tách bảng `artists` sau này (Migration Level) nếu nghiệp vụ nghệ sĩ (Follow, Rating nghệ sĩ) trở nên phức tạp hơn.

---

### 3. Bộ lọc cho Lịch sử thanh toán (Transaction History)

Trang này phục vụ mục đích minh bạch tài chính, đối soát đơn hàng cho cả khách hàng lẫn hệ thống quản trị (Admin). Truy vấn từ bảng `orders` hoặc `transactions`.

#### A. Tiêu chí lọc UI/UX

* **Tìm kiếm:** Theo Mã đơn hàng (`order_id`) hoặc Idempotency Key.
* **Cổng thanh toán (`paymentMethod`):** VNPAY, MOMO, MOCK.
* **Trạng thái thanh toán (`status`):** Thành công (`COMPLETED`), Thất bại (`FAILED`), Chờ xử lý (`PENDING`), Đang kiểm tra (`VALIDATING`).
* **Khoảng tiền (`amount`):** Lọc các hóa đơn có giá trị trong khoảng Min - Max.
* **Thời gian giao dịch (`createdAt`):** Khoảng thời gian tùy chỉnh.

#### B. Thiết kế Backend DTO & Logic

```typescript
export interface OrderFilterDTO {
  userId?: string; // Nếu là Admin thì không truyền, nếu là User thì bắt buộc phải có
  search?: string;
  paymentMethod?: 'VNPAY' | 'MOMO' | 'MOCK';
  status?: 'COMPLETED' | 'FAILED' | 'PENDING' | 'VALIDATING';
  minAmount?: number;
  maxAmount?: number;
  fromDate?: string;
  toDate?: string;
  page?: number;
  limit?: number;
}
```

**Xử lý Logic tại Controller/Service:**

```javascript
const whereClause = {};

if (filters.userId) whereClause.user_id = filters.userId;

if (filters.search) {
  whereClause.OR = [
    { id: filters.search }, // Khớp UUID chính xác (Bắt try/catch UUID)
    { payment_ref: { contains: filters.search } } // Mã giao dịch gateway
  ];
}
if (filters.paymentMethod) whereClause.payment_method = filters.paymentMethod;
if (filters.status) whereClause.status = filters.status;

if (filters.minAmount !== undefined || filters.maxAmount !== undefined) {
  whereClause.total_amount = {
    gte: filters.minAmount,
    lte: filters.maxAmount
  };
}

if (filters.fromDate || filters.toDate) {
  whereClause.created_at = {
    gte: filters.fromDate ? new Date(filters.fromDate) : undefined,
    lte: filters.toDate ? new Date(filters.toDate) : undefined
  };
}
```

#### C. Tối ưu Database

Bảng `orders` liên quan chặt chẽ đến tiền tệ, việc tối ưu index giúp hệ thống kết xuất báo cáo nhanh chóng.
*Trong `05_orders.prisma` đã định nghĩa:*
```prisma
@@index([concert_id], map: "idx_orders_concert_id")
@@index([status], map: "idx_orders_status")
@@index([user_id], map: "idx_orders_user_id")
@@unique([idempotency_key])
```
