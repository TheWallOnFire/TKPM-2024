# Đặc tả: AI Artist Bio — Tự Động Tạo Tiểu Sử Nghệ Sĩ

## 1. Mô tả

Ban tổ chức có thể tải lên file PDF hồ sơ nghệ sĩ hoặc press kit. Hệ thống tự động trích xuất văn bản, làm sạch và gửi sang mô hình AI (Google Gemini) để tạo bản giới thiệu ngắn gọn hiển thị trên trang chi tiết concert. Toàn bộ quá trình xảy ra bất đồng bộ trong background để không block API.

---

## 2. Luồng xử lý

```mermaid
flowchart TD
    A([Ban tổ chức upload PDF\nPOST /api/concerts/:id/upload-pdf]) --> B[API validate file\n.pdf, max 10MB]
    B -->|File không hợp lệ| E1([400 Bad Request])
    B -->|File hợp lệ| C[Lưu file tạm\nsrc/uploads/]
    C --> D[Enqueue BullMQ\nai-bio-queue\njob data: concertId, filePath]
    D --> RESP([202 Accepted\nĐang xử lý trong nền])
    D --> W[AI Bio Worker nhận job]
    W --> F[pdf-parse\nTrích xuất text từ PDF]
    F -->|PDF lỗi / không đọc được| E2[Mark job failed\nLog error]
    F -->|Thành công| G[Làm sạch văn bản\nLoại ký tự thừa, format]
    G --> H{GEMINI_API_KEY\nđã cấu hình?}
    H -->|Không| I[Tạo mock bio\ndựa trên metadata]
    H -->|Có| J[Gọi Gemini API\nprompt: tóm tắt bio ngắn 150 từ]
    J -->|API error| K[Retry 3 lần\nExponential backoff]
    K -->|Vẫn lỗi| E3[Fallback: dùng mock bio\nLog warning]
    K -->|Thành công| L[Nhận bio từ AI]
    I --> M[UPDATE concerts.artist_bio]
    L --> M
    E3 --> M
    M --> N[Xóa file PDF tạm]
    N --> O([Job hoàn thành\nBio cập nhật trên trang concert])
```

### Bước chi tiết

1. **Upload**: Ban tổ chức gửi `POST /api/concerts/:id/upload-pdf` (multipart/form-data, field `pdf`).
2. **Validate**: Kiểm tra file đúng `.pdf`, kích thước ≤ 10MB.
3. **Save**: Lưu file tạm vào `src/uploads/{concertId}-{timestamp}.pdf`.
4. **Enqueue**: Đẩy job vào `ai-bio-queue` với `{ concertId, filePath }`. API trả về `202 Accepted`.
5. **Extract**: Worker dùng `pdf-parse` để trích xuất toàn bộ text.
6. **Clean**: Xóa ký tự không in được, căn chỉnh khoảng trắng, chuẩn hóa encoding.
7. **AI Call**: Gọi Gemini API với prompt chuẩn hóa (tối đa 1000 tokens input).
8. **Fallback**: Nếu không có API key hoặc lỗi → sinh bio mock từ tên nghệ sĩ.
9. **Update**: Cập nhật `Concert.artistBio` trong DB.
10. **Cleanup**: Xóa file PDF tạm.
11. **Cache invalidate**: Xóa `concerts:detail:{id}` trong Redis để response mới phản ánh bio cập nhật.

---

## 3. Prompt Template cho Gemini

```
Viết một đoạn giới thiệu ngắn gọn (tối đa 150 từ, bằng tiếng Việt) về nghệ sĩ/nhóm nhạc dựa trên thông tin sau:

{extracted_text}

Yêu cầu:
- Tông văn phong trang trọng nhưng thân thiện
- Tập trung vào thành tích âm nhạc nổi bật
- Không bịa đặt thông tin không có trong văn bản gốc
- Kết thúc bằng một câu kêu gọi tham gia concert
```

---

## 4. Kịch bản lỗi

| Kịch bản | Xử lý |
|:--|:--|
| File không phải PDF | 400 Bad Request |
| PDF bị mã hóa/password | pdf-parse lỗi → Job failed, log lỗi rõ ràng |
| Gemini API rate limit | Exponential backoff (1s, 2s, 4s) × 3 lần |
| Gemini API không có key | Fallback: sinh bio mock từ tên nghệ sĩ |
| Text quá dài (>8000 tokens) | Cắt text, chỉ lấy 3000 từ đầu tiên |

---

## 5. Ràng buộc

- **Bất đồng bộ**: Không block API, xử lý hoàn toàn trong Worker.
- **Graceful fallback**: Luôn có output (dù là mock) để không để trống field bio.
- **Cleanup**: File PDF tạm được xóa sau khi xử lý xong, dù thành công hay thất bại.
- **Không lưu PDF**: Hệ thống không lưu PDF vĩnh viễn (privacy).
- **Kích thước**: PDF tối đa 10MB.

---

## 6. Tiêu chí chấp nhận

- [ ] Upload PDF hợp lệ → nhận `202 Accepted` ngay lập tức.
- [ ] Sau vài giây → `Concert.artistBio` được cập nhật, trang chi tiết hiển thị bio mới.
- [ ] Không có `GEMINI_API_KEY` → hệ thống vẫn sinh bio placeholder, không crash.
- [ ] Upload file không phải PDF → nhận `400 Bad Request`.
- [ ] File PDF tạm được dọn sạch sau khi xử lý.
