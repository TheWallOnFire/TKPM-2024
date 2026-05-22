# Đặc tả: Nhập Danh Sách Khách Mời VIP từ CSV

## 1. Mô tả

Một số concert có khu vực **Guest List** dành cho khách mời của nhãn hàng tài trợ. Hệ thống nhãn hàng không có API — chỉ gửi file CSV theo lịch cố định. TicketBox cần tự động nhập và xử lý file này để nhân sự soát vé có thể xác nhận khách mời tại cổng VIP mà không gián đoạn hoạt động đang chạy.

---

## 2. Luồng xử lý chính

```mermaid
flowchart TD
    A([Ban tổ chức tải CSV lên\nPOST /api/concerts/:id/import-guests]) --> B[API validate file\n.csv, max 5MB]
    B -->|File hợp lệ| C[Enqueue BullMQ\ncsv-import-queue]
    B -->|File lỗi| E1([400 Bad Request\nFile không hợp lệ])
    C --> D[Worker nhận job]
    D --> F[Parse CSV\nvalidate header]
    F -->|Header thiếu guest_name| E2([Throw Error\nLog job failed])
    F -->|Header hợp lệ| G[Loop từng dòng]
    G --> H{Email đã tồn tại\ntrong concert này?}
    H -->|Có - Trùng lặp| I[Skip dòng\nLog warning]
    H -->|Không| J[Validate dữ liệu dòng\nname, email, phone, zone]
    J -->|Dữ liệu lỗi| K[Skip dòng\nLog lỗi validation]
    J -->|Hợp lệ| L[INSERT guest_list\nbatch upsert]
    I --> G
    K --> G
    L --> G
    G -->|Xong tất cả dòng| M[COMMIT transaction\nLog tổng kết]
    M --> N([Job hoàn thành\nLog: imported X guests, skipped Y rows])
```

### Các bước chi tiết

1. **Upload**: Ban tổ chức gửi `POST /api/concerts/:id/import-guests` với file CSV qua `multipart/form-data`.
2. **API validation**: Kiểm tra file đúng định dạng `.csv`, kích thước ≤ 5MB.
3. **Enqueue**: API đẩy job vào BullMQ `csv-import-queue` (bất đồng bộ) và trả về `202 Accepted` ngay.
4. **Worker processing**: Worker tách biệt xử lý CSV không làm block API server.
5. **Header validation**: CSV phải có cột `guest_name`. Các cột `email`, `phone`, `sponsor_name`, `zone` là tùy chọn.
6. **Row-by-row validation**: Từng dòng được kiểm tra; dòng lỗi bị skip và ghi log chi tiết.
7. **Deduplication**: Email đã tồn tại trong cùng concert → skip, không báo lỗi (thiết kế lặp lại an toàn).
8. **Batch upsert**: Insert vào bảng `guest_list` trong PostgreSQL transaction.
9. **Kết quả**: Worker ghi log tổng kết (số dòng thành công / skip / lỗi).

### Format CSV chuẩn

```csv
guest_name,guest_email,guest_phone,sponsor_name,zone
Nguyễn Văn A,nguyenvana@example.com,0912345678,Sponsor ABC,VIP
Trần Thị B,tranthib@example.com,,Sponsor XYZ,SVIP
```

| Cột | Bắt buộc | Mô tả |
|:--|:--:|:--|
| `guest_name` | ✅ | Tên đầy đủ của khách mời |
| `guest_email` | ❌ | Email nhận thông báo |
| `guest_phone` | ❌ | Số điện thoại |
| `sponsor_name` | ❌ | Tên nhãn hàng tài trợ |
| `zone` | ❌ | Khu vực vào cổng (VIP/SVIP). Mặc định: VIP |

---

## 3. Kịch bản lỗi

| Kịch bản | Xử lý |
|:--|:--|
| File không phải CSV | 400 Bad Request: "Chỉ chấp nhận file .csv" |
| File > 5MB | 400 Bad Request: "File quá lớn" |
| CSV thiếu cột `guest_name` | Job failed: ghi log lỗi, toàn bộ file bị bỏ qua |
| Dòng thiếu tên khách mời | Skip dòng đó, ghi log warning |
| Email trùng lặp trong concert | Skip dòng đó (upsert an toàn, không báo lỗi) |
| DB transaction lỗi giữa chừng | Rollback toàn bộ batch, job bị đánh dấu failed để retry |
| Worker crash giữa chừng | BullMQ tự retry job tối đa 3 lần với delay |

---

## 4. Ràng buộc

- **Tách biệt xử lý**: CSV import chạy bất đồng bộ trong Worker, không block API request-response.
- **Idempotent**: Chạy lại cùng một file nhiều lần không tạo duplicate (lọc trùng theo email + concert_id).
- **Không gián đoạn**: Toàn bộ hệ thống (xem concert, mua vé, soát vé) vẫn hoạt động bình thường khi import CSV.
- **Kích thước file**: Tối đa 5MB (~50.000 dòng guest).
- **Encoding**: Hỗ trợ UTF-8 (tên tiếng Việt có dấu).

---

## 5. Tiêu chí chấp nhận

- [ ] Upload file CSV hợp lệ → nhận `202 Accepted`, Worker xử lý ngầm trong nền.
- [ ] Sau khi Worker xử lý xong → danh sách khách mời xuất hiện trong `GET /api/concerts/:id/guests`.
- [ ] Upload file thiếu cột `guest_name` → job bị skip, hệ thống không crash.
- [ ] Upload cùng file 2 lần → số lượng guest không tăng gấp đôi.
- [ ] Dòng CSV có email trùng → dòng đó bị skip, các dòng khác vẫn được import.
- [ ] Nhân sự soát vé có thể xác nhận khách mời theo tên trong PWA sau khi import.
