# Đặc tả: Admin Dashboard & Quản Lý Concert

## 1. Mô tả

Trang quản trị dành riêng cho **Ban tổ chức (ORGANIZER)**. Cung cấp đầy đủ công cụ để tạo, cấu hình, theo dõi concert và quản lý doanh thu. Chỉ có role `ADMIN/ORGANIZER` mới truy cập được các endpoints này.

---

## 2. Tính năng chính

### Dashboard tổng quan
- Tổng doanh thu tất cả concert (SUM orders PAID).
- Tổng số vé đã bán.
- Số concert đang PUBLISHED.
- Số người dùng trên hệ thống.
- Biểu đồ doanh thu theo thời gian.
- 10 đơn hàng gần nhất.

### CRUD Concert

```mermaid
flowchart LR
    A[Tạo Concert\nPOST /api/concerts] --> B{Validate\ntitle, venue\neventDate, saleStartDate}
    B -->|Lỗi| E([400 Bad Request])
    B -->|OK| C[INSERT Concert\nstatus=DRAFT]
    C --> D[INSERT TicketTypes\nbatch]
    D --> F[Invalidate Redis cache\nconcerts:list]
    F --> G([201 Created])

    H[Cập nhật Concert\nPUT /api/concerts/:id] --> I{Concert\nthuộc về mình?}
    I -->|Không| E2([403 Forbidden])
    I -->|Có| J[UPDATE Concert]
    J --> K[Invalidate cache]

    L[Hủy Concert\nDELETE /api/concerts/:id] --> M[UPDATE status=CANCELLED]
    M --> N[Hoàn vé → INSERT Notifications]
    N --> O[Invalidate cache]
```

### Doanh thu theo concert
- `GET /api/admin/concerts/:id/revenue`: Doanh thu bóc tách theo hạng vé (SVIP, VIP, GA...).
- Hiển thị số vé bán / tổng số vé / tỷ lệ lấp đầy.

---

## 3. Luồng tạo concert

1. ORGANIZER điền form (title, venue, eventDate, saleStartDate, ticketTypes[]).
2. API validate tất cả fields bắt buộc.
3. `Concert.create({ status: 'DRAFT' })`.
4. `TicketType.bulkCreate(ticketTypes)` với `remainingQuantity = totalQuantity`.
5. Khi sẵn sàng mở bán: ORGANIZER cập nhật `status = PUBLISHED`.
6. Hệ thống invalidate Redis cache để users thấy concert mới ngay.

---

## 4. Kịch bản lỗi

| Kịch bản | Xử lý |
|:--|:--|
| Tạo concert thiếu trường bắt buộc | 400 với danh sách field lỗi |
| Cập nhật concert không phải của mình | 403 Forbidden |
| Hủy concert đã có vé PAID | Cảnh báo và ghi nhận, cần quy trình hoàn tiền riêng |
| AUDIENCE cố gọi admin endpoints | 403 Forbidden (RBAC middleware) |

---

## 5. Ràng buộc

- **RBAC**: Tất cả endpoints yêu cầu role ORGANIZER/ADMIN trong JWT.
- **Ownership**: ORGANIZER chỉ có thể sửa concert do chính mình tạo.
- **Audit**: Mọi thay đổi concert được ghi vào `updatedAt`.
- **Cache invalidation**: Mỗi khi tạo/sửa/hủy concert, cache `concerts:list` và `concerts:detail:{id}` phải bị xóa ngay.

---

## 6. Tiêu chí chấp nhận

- [ ] ORGANIZER tạo concert thành công → concert xuất hiện trong danh sách khi fetch lại.
- [ ] Dashboard hiển thị đúng tổng doanh thu.
- [ ] AUDIENCE cố truy cập `/api/admin/dashboard` → 403 Forbidden.
- [ ] Cập nhật concert → cache Redis được invalidate, data fresh ngay lần fetch tiếp.
