# Spec: Import CSV Khách mời VIP (Fault-tolerant CSV Import)

> **Nguồn**: Dựa trên `workers/index.js`, schema `23_guests.prisma`, `modules/concert/` (upload endpoint), thư viện `csv-parser`, `multer`.
>
> **Tích hợp SpecKit**: US5 (Tích hợp CSV khách mời an toàn) — SC-001, SC-002.

## 1. Mô tả

Ban tổ chức (Admin/Organizer) tải lên file CSV chứa danh sách khách mời VIP cho một concert. Hệ thống xử lý file **bất đồng bộ** thông qua BullMQ Background Worker, đảm bảo:
- Không block HTTP server trong suốt quá trình đọc file lớn.
- Tự động bỏ qua các dòng dữ liệu lỗi mà không crash tiến trình.
- Chống trùng lặp dữ liệu (upsert hoặc ignore on duplicate).

## 2. Format file CSV mẫu

Dựa trên file `Project/sample_vip_guests.csv`:

```csv
name,email,note
Nguyễn Văn A,nguyenvana@email.com,VIP Row A
Trần Thị B,tranthib@email.com,Backstage Pass
Lê Hoàng C,,Thiếu email — dòng này sẽ bị bỏ qua
INVALID_ROW_WITHOUT_NAME,,
```

## 3. Luồng chính

### 3.1. Upload file và đẩy Job vào Queue

![CSV Import 1](image/csv-import_1.png)

```mermaid
sequenceDiagram
    actor Admin
    participant FE as "Admin Portal\n(localhost:3002)"
    participant API as "Backend API"
    participant MULTER as "Multer Middleware\n(lưu vào uploads/)"
    participant BQ as "BullMQ\n(email-queue / csv-queue)"

    Admin->>FE: Chọn file CSV → Upload
    FE->>API: POST /api/concerts/{concertId}/guests\nContent-Type: multipart/form-data\nAuthorization: Bearer {admin_jwt}

    API->>MULTER: Parse multipart, lưu file
    MULTER-->>API: filePath = "uploads/guests-{timestamp}.csv"

    API->>BQ: add('import-csv', {filePath, concertId, uploaderId})
    API-->>FE: 202 Accepted\n{"message": "File đang được xử lý trong nền"}
    FE-->>Admin: Thông báo "Đang import... vui lòng chờ"

    Note over BQ: Admin không bị block — tiếp tục làm việc bình thường
```

### 3.2. Worker xử lý file CSV (Fault-tolerant Stream Parsing)

![CSV Import 2](image/csv-import_2.png)

```mermaid
flowchart TD
    START["Worker nhận Job\n{filePath, concertId}"] --> EXIST{"File tồn tại?"}
    EXIST -->|"Không"| ERROR["Throw Error\nJob failed — retry"]
    EXIST -->|"Có"| STREAM["Tạo ReadStream\n(không load toàn bộ vào RAM)"]

    STREAM --> PIPE["csv-parser stream\n.pipe(csvParser)"]

    PIPE --> ROW{"Đọc từng dòng\n(row event)"}

    ROW --> VALIDATE{"Validate dòng:\n- name có giá trị?\n- email hợp lệ?\n- fields không null?"}

    VALIDATE -->|"Dòng lỗi"| SKIP["Skip + log warning\n'Bỏ qua dòng {i}: {lý do}'"]
    SKIP --> ROW

    VALIDATE -->|"Dòng hợp lệ"| UPSERT["INSERT INTO guests\n{concertId, name, email}\nON CONFLICT (concertId, email)\nDO NOTHING (hoặc UPDATE)"]
    UPSERT --> ROW

    ROW -->|"EOF"| CLEANUP["DELETE file uploads/{filename}\n(giải phóng disk)"]
    CLEANUP --> REPORT["Log kết quả:\n{total, inserted, skipped, duplicates}"]
    REPORT --> DONE["Job completed ✅"]
```

### 3.3. Sơ đồ luồng dữ liệu tổng thể

![CSV Import 3](image/csv-import_3.png)

```mermaid
graph LR
    subgraph "Sync Layer (HTTP)"
        AD["Admin Browser"] -->|"multipart POST"| API["Express API\n:5000"]
        API -->|"202 Accepted"| AD
    end

    subgraph "Async Layer (Background)"
        API -->|"add job"| REDIS[("Redis\nBullMQ Queue")]
        REDIS -->|"pull job"| WRK["CSV Worker\n(Node.js process)"]

        WRK -->|"ReadStream\nrow-by-row"| FILE["File System\nuploads/guests.csv"]
        WRK -->|"UPSERT\nbatch by batch"| PG[("PostgreSQL\nguests table")]
        WRK -->|"DELETE\nfile sau khi xong"| FILE
    end

    subgraph "Result Visibility"
        PG -->|"Admin reload trang"| UI["Admin Dashboard\nXem danh sách guests"]
    end
```

## 4. Schema bảng `guests`

```prisma
model guests {
  id           String    @id @default(uuid()) @db.Uuid
  concert_id   String    @db.Uuid
  name         String    @db.VarChar(255)
  // email không có trong schema hiện tại — đây là GAP
  // Đề xuất bổ sung: email String? @unique(concertId+email)
  is_confirmed Boolean?  @default(false)
  created_at   DateTime? @default(now()) @db.Timestamp(6)

  concerts concerts @relation(fields: [concert_id], references: [id])
}
```

> ⚠️ **GAP phát hiện từ code**: Schema `guests` hiện tại **chưa có cột `email`**. Việc chống trùng lặp (dedup) trong CSV import hiện dựa vào `name` hoặc không có cơ chế rõ ràng. **Đề xuất bổ sung**: thêm cột `email VARCHAR(255)` và unique constraint `(concert_id, email)` để hỗ trợ upsert chính xác.

## 5. Kịch bản lỗi

| Kịch bản | Xử lý |
|---|---|
| **File không tồn tại** khi Worker chạy | Throw Error → BullMQ retry theo config |
| **Dòng thiếu trường bắt buộc** (name null) | Skip dòng đó, log warning, tiếp tục dòng tiếp theo |
| **Dòng email sai định dạng** | Skip + log, không crash Worker |
| **Email trùng lặp** trong cùng file | `ON CONFLICT DO NOTHING` — chỉ lưu 1 bản ghi |
| **File CSV 10.000 dòng** | Stream parse từng dòng — RAM usage < 50MB (không load toàn bộ) |
| **DB connection timeout** trong Worker | BullMQ retry tự động |
| **Upload file > giới hạn kích thước** | Multer reject trước khi lưu, trả `413 Payload Too Large` |

## 6. Ràng buộc

- Worker phải **Stream-parse** file (không dùng `fs.readFileSync` cho file lớn).
- Mỗi dòng lỗi **không được** làm dừng toàn bộ tiến trình xử lý.
- File CSV phải được **xóa khỏi `uploads/`** sau khi xử lý xong (dù thành công hay lỗi).
- Giới hạn RAM: < **512MB** khi xử lý file 10.000 dòng.
- Thời gian xử lý: không làm trì hoãn các tác vụ nền khác quá **30 giây**.

## 7. Tiêu chí chấp nhận (từ SpecKit US5)

### AC-CSV-01: Import bỏ qua dòng lỗi (SC-001)
- **Given** file CSV 10.000 dòng trong đó có 50 dòng sai định dạng (thiếu name, sai format)
- **When** Worker xử lý file trong nền
- **Then**
  - 9.950 dòng hợp lệ được INSERT thành công vào bảng `guests`
  - 50 dòng lỗi bị bỏ qua, log warning — tiến trình **không crash**
  - RAM usage của Worker process **< 512MB** trong suốt quá trình
- **Test file**: `integration/csv_import.test.js` ✅ PASS (2062ms — phản ánh đúng tính bất đồng bộ)

### AC-CSV-02: Chống trùng lặp (SC-002)
- **Given** file CSV chứa 2 dòng có cùng email (hoặc cùng name nếu chưa có email)
- **When** Worker hoàn tất xử lý
- **Then**
  - Chỉ **1 bản ghi** được tạo trong bảng `guests`
  - Không phát sinh DB Exception `UniqueConstraintError` (xử lý bởi `ON CONFLICT DO NOTHING`)

### AC-CSV-03: Không block HTTP Server
- **Given** Admin upload file CSV 10.000 dòng
- **When** Worker đang xử lý file đó trong nền
- **Then** API `GET /api/concerts` và các API khác vẫn phản hồi bình thường < 200ms (luồng HTTP không bị block)
