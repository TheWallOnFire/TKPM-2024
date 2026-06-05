# Hướng Dẫn Sử Dụng Prisma ORM Trong Dự Án TicketBox

Prisma là một ORM (Object-Relational Mapping) hiện đại thế hệ mới dành cho Node.js và TypeScript/JavaScript. Khác với các ORM truyền thống (như Sequelize), Prisma cung cấp một cách tiếp cận **Type-safe** và trực quan hơn rất nhiều thông qua file cấu hình `schema.prisma`. 

Trong dự án này, chúng ta đã chuyển đổi hoàn toàn từ việc dùng file `seed.sql` thô sang hệ sinh thái toàn diện của Prisma.

---

## 1. Kiến Trúc Prisma Mới (Multi-file Schema)

Thay vì viết toàn bộ cấu trúc database khổng lồ vào một file `schema.prisma` duy nhất, dự án đang sử dụng tính năng **Prisma Schema Folder** (được bật mặc định từ bản 7.x) để chia nhỏ cấu trúc:

- **Vị trí thư mục:** `src/backend/src/data/schema/`
- **Cấu trúc file:** Mỗi bảng trong database được định nghĩa ở một file `.prisma` riêng biệt. Ví dụ:
  - `00_base.prisma`: Chứa cấu hình kết nối database (`datasource`) và generator (`client`).
  - `01_users.prisma`: Định nghĩa model `users`.
  - `02_concerts.prisma`: Định nghĩa model `concerts`.
- Khi chạy lệnh tạo Client, Prisma sẽ tự động gộp tất cả các file này lại và phân tích các khóa ngoại (Foreign Keys) giữa chúng một cách thông minh.

## 2. Cách Chạy Prisma Môi Trường Local (Máy Dev)

Nếu bạn đang code và cần tương tác với Prisma trên Terminal, đây là các lệnh cơ bản:

### A. Cập nhật Code (Generate Client)
Bất cứ khi nào bạn chỉnh sửa các file `.prisma` (thêm cột, sửa kiểu dữ liệu), bạn phải chạy lệnh này để Prisma biên dịch lại các hàm hỗ trợ gọi DB (Prisma Client).
```bash
npx prisma generate
```
*Lưu ý: File Client được gen ra sẽ nằm ở `src/backend/src/generated/prisma/`.*

### B. Đồng bộ cấu trúc xuống Database (Migration)
Khi bạn đã sửa xong file `.prisma` và muốn tạo lệnh SQL tương ứng đẩy xuống Database:
```bash
npx prisma migrate dev --name <ten_thay_doi>
# Ví dụ: npx prisma migrate dev --name add_user_avatar
```
Lệnh này sẽ tạo ra một thư mục lưu lịch sử thay đổi (tại `src/backend/src/data/migrations`) và tự động apply nó vào CSDL.

### C. Nạp Dữ Liệu Mẫu (Seeding)
Dự án đã thiết lập các file seed bằng JavaScript tại `src/backend/src/data/seed/`. Để xóa trắng dữ liệu cũ và nạp lại từ đầu:
```bash
npx prisma db seed
```

### D. Xem Dữ Liệu Trực Quan (Prisma Studio)
Thay vì dùng DBeaver hay pgAdmin, bạn có thể xem và sửa CSDL trực tiếp trên trình duyệt:
```bash
npx prisma studio
```

---

## 3. Cách Prisma Hoạt Động Cùng Docker

Trước đây, database được khởi tạo bằng cách "nhồi" file `seed.sql` vào volume của `postgres` qua đường dẫn `/docker-entrypoint-initdb.d/`. Cách này khó kiểm soát và dễ gây lỗi bất đồng bộ. Hiện tại, chúng ta đã tách biệt hoàn toàn.

### Cách vận hành mới trên Docker:

1. **PostgreSQL chỉ làm đúng nhiệm vụ lưu trữ:** 
   Trong `docker-compose.yml`, service `postgres` hoàn toàn trống trơn, không có lệnh map file khởi tạo. Nó chỉ cung cấp môi trường CSDL thô ráp.
2. **Backend (Node.js) nhận nhiệm vụ quản trị cấu trúc:**
   Khi bật hệ thống lên, container `backend` sẽ được Docker chỉ định chạy một chuỗi lệnh khởi động (Startup Command) thay vì chạy thẳng `npm start`.

### Giải thích chuỗi lệnh `command` trong `docker-compose.yml`:
Trong service `backend`, chúng ta cấu hình:
```yaml
command: sh -c "npx prisma generate && npx prisma migrate deploy && npx prisma db seed && npm start"
```

Chuỗi lệnh này hoạt động theo nguyên lý "Dây chuyền" (Pipeline) mỗi khi Container khởi động:

1. `npx prisma generate`: Đảm bảo tạo lại mã nguồn tương tác DB (`PrismaClient`) phiên bản mới nhất tương thích với cấu hình Linux trong Docker.
2. `npx prisma migrate deploy`: 
   - Kiểm tra xem Database trống hay đã có dữ liệu.
   - Nếu trống, nó sẽ áp dụng toàn bộ file migration từ đầu đến cuối để dựng các bảng (Users, Concerts,...). 
   - Không giống lệnh `dev`, lệnh `deploy` không hỏi xác nhận, rất an toàn để tự động hóa trên server.
3. `npx prisma db seed`: Chạy chuỗi file logic trong `src/data/seed/00_index.js` để nạp dữ liệu Admin, User mẫu, và các Concert giả định.
4. `npm start`: Sau khi toàn bộ CSDL đã chuẩn bị tươm tất, máy chủ API Express.js mới bắt đầu lắng nghe request ở cổng 5000.

**Kết quả:**
Nhờ kiến trúc này, bạn chỉ cần gõ duy nhất một lệnh:
```bash
docker-compose up --build
```
...và nhâm nhi tách trà. Mọi thứ từ tạo CSDL, định hình bảng, nạp dữ liệu mẫu đến bật Backend sẽ diễn ra tự động hoàn toàn!