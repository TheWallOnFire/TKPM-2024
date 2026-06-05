Chào bạn, đây là một bài toán thiết kế API kinh điển nhưng rất thú vị. Khi số lượng bộ lọc (filters) tăng lên, nếu chúng ta chỉ dùng các câu lệnh `if-else` lồng nhau, code sẽ trở thành một "bãi rác" (Spaghetti code) và database sẽ chịu áp lực cực lớn do các phép `JOIN` dư thừa.

Để giải quyết bài toán này đảm bảo các tiêu chuẩn Clean Code, hiệu năng cao và dễ mở rộng, chúng ta sẽ đi qua 3 bước: **Thiết kế lại Schema (Tối ưu hóa DB)**, **Xây dựng API Backend (Động hóa bộ lọc)**, và **Cập nhật Mock Data**.

---

### Bước 1: Tối ưu Database Schema (Denormalization)

Để lọc theo giá tiền (`min_price`, `max_price`) và số lượng vé (`total_tickets`, `available_tickets`) mà không phải `JOIN` với bảng `Tickets` hàng triệu lần mỗi khi user lướt web, chúng ta phải **chuẩn hóa ngược (Denormalize)**. Tức là tính toán sẵn và lưu các chỉ số này thẳng vào bảng `Concerts`.

**Các trường (Fields) cần có trong bảng `Concerts` (hoặc interface Model):**

```typescript
interface Concert {
  id: string;
  name: string;
  genres: string[]; // Mảng các thể loại (VD: ['Pop', 'Rock'])
  location: string;
  
  // Thời gian sự kiện
  start_time: Date;
  end_time: Date;
  
  // Thời gian mở bán vé
  sales_start_time: Date;
  sales_end_time: Date;
  
  // Các trường Cache (Tính toán trước từ bảng Ticket Types để truy vấn siêu tốc)
  min_price: number;
  max_price: number;
  total_tickets: number;
  available_tickets: number;
}

```

---

### Bước 2: Định nghĩa Input của Bộ lọc (DTO - Data Transfer Object)

Khi Frontend gọi xuống, URL sẽ có dạng:
`/api/concerts?genres=Pop,EDM&minPrice=500000&concertStatus=UPCOMING&sortBy=price&sortOrder=asc`

Chúng ta hứng request này bằng một Interface trong TypeScript:

```typescript
export interface ConcertFilterDTO {
  search?: string;          // Tìm theo tên
  genres?: string[];        // Mảng thể loại
  
  // Trạng thái (Sử dụng Enum string)
  concertStatus?: 'FUTURE' | 'SOON' | 'ONGOING' | 'ENDED'; 
  ticketStatus?: 'NOT_OPEN' | 'ON_SALE' | 'SOLD_OUT' | 'CLOSED';
  
  // Khoảng thời gian
  fromDate?: string; // ISO String
  toDate?: string;   // ISO String
  
  // Địa điểm, Giá và Số lượng
  location?: string;
  minPrice?: number;
  maxPrice?: number;
  minTickets?: number; // Lọc các concert có tổng số vé >= X

  // Sorting và Pagination
  sortBy?: 'start_time' | 'min_price' | 'name' | 'created_at';
  sortOrder?: 'asc' | 'desc';
  page?: number;
  limit?: number;
}

```

---

### Bước 3: Code Backend - Trái tim của Bộ Lọc (Dùng Prisma / Query Builder)

Bí quyết ở đây là **KHÔNG** lưu trạng thái "Sắp diễn ra" hay "Hết vé" dưới dạng text cứng trong Database. Trạng thái phải được **tính toán động (Computed)** dựa vào thời gian thực (`NOW()`) so với `start_time` hoặc `available_tickets`.

Dưới đây là hàm Service dùng cú pháp Prisma (hoặc bạn có thể map sang TypeORM/SQL thuần dễ dàng) để xây dựng câu truy vấn động (Dynamic Query Builder):

```typescript
import { PrismaClient, Prisma } from '@prisma/client';
const prisma = new PrismaClient();

export const getConcerts = async (filters: ConcertFilterDTO) => {
  const {
    search, genres, concertStatus, ticketStatus, 
    fromDate, toDate, location, minPrice, maxPrice, minTickets,
    sortBy = 'start_time', sortOrder = 'asc', page = 1, limit = 20
  } = filters;

  const now = new Date();
  const next24h = new Date(now.getTime() + 24 * 60 * 60 * 1000);

  // 1. Khởi tạo Query rỗng
  const whereClause: Prisma.ConcertWhereInput = {};

  // 2. Build Query động (Chỉ thêm vào nếu có tham số)
  if (search) {
    whereClause.name = { contains: search, mode: 'insensitive' }; // ILIKE
  }

  if (genres && genres.length > 0) {
    whereClause.genres = { hasSome: genres }; // Postgres Array Intersect
  }

  if (location) {
    whereClause.location = { equals: location };
  }

  if (minPrice !== undefined || maxPrice !== undefined) {
    whereClause.min_price = { gte: minPrice || 0 };
    if (maxPrice) whereClause.max_price = { lte: maxPrice };
  }

  if (minTickets !== undefined) {
    whereClause.total_tickets = { gte: minTickets };
  }

  if (fromDate || toDate) {
    whereClause.start_time = {};
    if (fromDate) whereClause.start_time.gte = new Date(fromDate);
    if (toDate) whereClause.start_time.lte = new Date(toDate);
  }

  // 3. Xử lý Logic Trạng thái Concert (Động theo thời gian thực)
  if (concertStatus) {
    switch (concertStatus) {
      case 'FUTURE': // Tương lai xa (> 24h)
        whereClause.start_time = { gt: next24h };
        break;
      case 'SOON': // Trong vòng 24h
        whereClause.start_time = { gt: now, lte: next24h };
        break;
      case 'ONGOING': // Đang diễn ra
        whereClause.start_time = { lte: now };
        whereClause.end_time = { gte: now };
        break;
      case 'ENDED': // Đã kết thúc
        whereClause.end_time = { lt: now };
        break;
    }
  }

  // 4. Xử lý Logic Trạng thái Vé (Động theo kho và thời gian mở bán)
  if (ticketStatus) {
    switch (ticketStatus) {
      case 'NOT_OPEN': // Chưa mở bán
        whereClause.sales_start_time = { gt: now };
        break;
      case 'ON_SALE': // Đang bán & Còn vé
        whereClause.sales_start_time = { lte: now };
        whereClause.sales_end_time = { gte: now };
        whereClause.available_tickets = { gt: 0 };
        break;
      case 'SOLD_OUT': // Hết vé
        whereClause.available_tickets = { equals: 0 };
        break;
      case 'CLOSED': // Đóng bán hoặc Concert đã kết thúc
        whereClause.OR = [
          { sales_end_time: { lt: now } },
          { end_time: { lt: now } }
        ];
        break;
    }
  }

  // 5. Thực thi truy vấn với Phân trang & Xắp xếp
  const skip = (page - 1) * limit;
  const [data, totalItems] = await Promise.all([
    prisma.concert.findMany({
      where: whereClause,
      orderBy: { [sortBy]: sortOrder },
      skip,
      take: limit,
    }),
    prisma.concert.count({ where: whereClause })
  ]);

  return {
    data,
    meta: {
      totalItems,
      currentPage: page,
      totalPages: Math.ceil(totalItems / limit),
    }
  };
};

```

---

### Bước 4: Cập nhật Mock Data chuẩn

Dưới đây là một bộ Mock Data (JSON) hoàn chỉnh để bạn test trực tiếp các case khó như: "Sắp diễn ra nhưng chưa bán vé" hay "Vé đang bán nhưng đã Sold out".

```json
[
  {
    "id": "c_1001",
    "name": "The Eras Tour - Vietnam Edition",
    "genres": ["Pop", "Country"],
    "location": "Sân vận động Mỹ Đình, Hà Nội",
    "start_time": "2026-10-15T19:00:00Z",
    "end_time": "2026-10-15T23:00:00Z",
    "sales_start_time": "2026-08-01T09:00:00Z",
    "sales_end_time": "2026-10-14T23:59:59Z",
    "min_price": 1500000,
    "max_price": 9500000,
    "total_tickets": 40000,
    "available_tickets": 40000,
    "_computed_note": "Case: Concert Tương lai (FUTURE) - Vé chưa mở bán (NOT_OPEN)"
  },
  {
    "id": "c_1002",
    "name": "Rap Việt All-Star 2026",
    "genres": ["Rap", "Hip-hop"],
    "location": "SECC, TP. Hồ Chí Minh",
    "start_time": "2026-06-06T20:00:00Z", 
    "end_time": "2026-06-06T23:30:00Z",
    "sales_start_time": "2026-05-01T10:00:00Z",
    "sales_end_time": "2026-06-05T23:59:59Z",
    "min_price": 800000,
    "max_price": 3500000,
    "total_tickets": 15000,
    "available_tickets": 0,
    "_computed_note": "Case: Concert Sắp diễn ra (SOON) - Nhưng vé đã hết (SOLD_OUT) do available = 0"
  },
  {
    "id": "c_1003",
    "name": "Symphony under the Stars",
    "genres": ["Classical", "Instrumental"],
    "location": "Nhà hát Lớn Hà Nội",
    "start_time": "2026-08-20T19:30:00Z",
    "end_time": "2026-08-20T22:00:00Z",
    "sales_start_time": "2026-05-15T08:00:00Z",
    "sales_end_time": "2026-08-19T23:59:59Z",
    "min_price": 2000000,
    "max_price": 5000000,
    "total_tickets": 600,
    "available_tickets": 124,
    "_computed_note": "Case: Concert Tương lai (FUTURE) - Vé đang mở bán (ON_SALE)"
  },
  {
    "id": "c_1004",
    "name": "K-Pop SuperFest HCMC",
    "genres": ["K-Pop", "EDM"],
    "location": "Sân vận động Thống Nhất, TP.HCM",
    "start_time": "2025-12-31T20:00:00Z",
    "end_time": "2026-01-01T01:00:00Z",
    "sales_start_time": "2025-11-01T10:00:00Z",
    "sales_end_time": "2025-12-30T23:59:59Z",
    "min_price": 1200000,
    "max_price": 4500000,
    "total_tickets": 25000,
    "available_tickets": 0,
    "_computed_note": "Case: Concert Đã kết thúc (ENDED) - Vé không còn bán (CLOSED)"
  }
]

```