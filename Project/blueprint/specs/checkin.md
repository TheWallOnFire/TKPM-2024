# Spec: Soát vé Offline & Đồng bộ (Check-in PWA)

> **Nguồn**: Dựa trên `pwa/src/`, `pwa/src/db/` (IndexedDB), `pwa/src/serviceWorker.js`, schema `06_tickets.prisma`, `08_checker_assignments.prisma`, `09_check_in_sync.prisma`.
>
> **Tích hợp SpecKit**: US4 (Soát vé offline và đồng bộ) — SC-001, SC-002, SC-003.

## 1. Mô tả

Checker PWA cho phép nhân viên soát vé quét mã QR tại cổng sự kiện trong **cả 2 trường hợp: có mạng và mất mạng**. Dữ liệu check-in offline được lưu vào IndexedDB, sau đó tự động đồng bộ lên server khi có kết nối trở lại. Phát hiện xung đột (1 vé bị quét 2 lần ở 2 thiết bị) được xử lý an toàn — không sập hệ thống.

## 2. Luồng chính

### 2.1. Giai đoạn 1 — Chuẩn bị (Tải dữ liệu về máy khi còn mạng)

![Checkin Giai đoạn 1](image/checkin_1.png)

```mermaid
sequenceDiagram
    actor Checker
    participant PWA as "Checker PWA\n(React)"
    participant SW as "Service Worker"
    participant IDB as "IndexedDB\n(Local Browser)"
    participant API as "Backend API"
    participant DB as "PostgreSQL"

    Checker->>PWA: Đăng nhập (email/password)
    PWA->>API: POST /api/auth/login
    API-->>PWA: JWT token (role: CHECKER)
    PWA->>SW: Đăng ký Service Worker

    Checker->>PWA: Chọn sự kiện cần soát vé
    PWA->>API: GET /api/concerts/{concertId}/tickets\nAuthorization: Bearer {jwt_checker}

    Note over API: Kiểm tra checker_assignments\nCHECKER phải được phân công cho concert này

    API->>DB: SELECT tickets JOIN orders\nWHERE concert_id = ? AND status = 'VALID'
    DB-->>API: Danh sách {ticketId, qrCode, userName, ticketType}
    API-->>PWA: JSON danh sách vé

    PWA->>IDB: Lưu toàn bộ vé vào IndexedDB\n(object store: 'tickets')
    PWA-->>Checker: "✅ Đã tải 1.250 vé về máy. Sẵn sàng soát vé offline."
```

### 2.2. Giai đoạn 2 — Quét vé khi mất mạng

![Checkin Giai đoạn 2](image/checkin_2.png)

```mermaid
sequenceDiagram
    actor Checker
    participant SCANNER as "QR Scanner\n(Camera API)"
    participant PWA as "Checker PWA"
    participant IDB as "IndexedDB"
    participant SW as "Service Worker\n(offline cache)"

    Note over Checker, IDB: Thiết bị đã mất kết nối Internet

    Checker->>SCANNER: Hướng camera vào mã QR
    SCANNER->>PWA: qrCode = "TBX-xxx-yyy-zzz"

    PWA->>IDB: GET tickets WHERE qrCode = ?
    IDB-->>PWA: Ticket record

    alt Không tìm thấy QR trong DB
        PWA-->>Checker: ❌ "Mã vé không hợp lệ"
    else Vé đã CHECKED_IN trong local
        PWA-->>Checker: ⚠️ "Vé này đã được quét rồi"
    else Vé hợp lệ (status = VALID)
        PWA->>IDB: UPDATE tickets SET status = 'CHECKED_IN'\nchecked_in_at = now, device_id = deviceId
        PWA->>IDB: INSERT offline_queue\n{ticketId, qrCode, scannedAt, checkerId, deviceId}
        PWA-->>Checker: ✅ "Hợp lệ — Cho vào! (Offline)"
        Note right of PWA: Phản hồi < 100ms\n(đọc/ghi IndexedDB local)
    end
```

### 2.3. Giai đoạn 3 — Đồng bộ khi có mạng trở lại

![Checkin Giai đoạn 3](image/checkin_3.png)

```mermaid
sequenceDiagram
    participant SW as "Service Worker"
    participant IDB as "IndexedDB\noffline_queue"
    participant API as "Backend API\n/api/checkin/sync"
    participant DB as "PostgreSQL"

    Note over SW: Network Online event phát hiện
    SW->>IDB: GET all records FROM offline_queue\nWHERE is_synced = false

    IDB-->>SW: [{ticketId, qrCode, scannedAt, checkerId, deviceId}, ...]

    SW->>API: POST /api/checkin/sync\n{records: [...50 records batch]}

    loop Với mỗi record trong batch
        API->>DB: SELECT * FROM tickets WHERE id = ticketId

        alt Vé vẫn VALID (chưa ai quét online)
            API->>DB: UPDATE tickets SET\nstatus='CHECKED_IN'\nchecked_in_at=scannedAt\nchecked_in_by=checkerId
            API->>DB: INSERT INTO check_in_sync\n{ticketId, checkerId, checkedAt, deviceId, isSynced:true}
            API-->>SW: {ticketId, result: "success"}
        else Vé đã CHECKED_IN (conflict!)
            API->>DB: INSERT INTO check_in_sync\n{ticketId, checkerId, checkedAt, deviceId, isSynced:true}
            Note over DB: Ghi lại conflict để admin xem xét
            API-->>SW: {ticketId, result: "conflict", message: "Vé đã được quét từ thiết bị khác"}
        end
    end

    API-->>SW: 200 OK\n{success: N, conflict: M, failed: K}
    SW->>IDB: DELETE synced records FROM offline_queue
    SW->>PWA: Broadcast: "Đồng bộ hoàn tất"
    PWA-->>Checker: "✅ Đã đồng bộ 50 vé (48 thành công, 2 conflict)"
```

## 3. Kiến trúc offline-first (Service Worker + IndexedDB)

![Kiến trúc offline-first](image/checkin_4.png)

```mermaid
graph TB
    subgraph "Online Mode"
        APP1["PWA App"] -->|"Fetch API\ntừ network"| NET["Backend API\n:5000"]
        NET -->|"Data"| SW1["Service Worker\n(cache response)"]
        SW1 -->|"Lưu cache"| CACHE["Cache Storage\n(App Shell, JS, CSS)"]
    end

    subgraph "Offline Mode"
        APP2["PWA App"] -->|"IndexedDB\nquery"| IDB["IndexedDB\n• tickets store\n• offline_queue store"]
        APP2 -->|"Fetch API"| SW2["Service Worker"]
        SW2 -->|"Cache Hit\n(App Shell)"| CACHE2["Cache Storage"]
        CACHE2 -->|"Trả về app"| APP2
    end

    subgraph "Sync on Reconnect"
        SW3["Service Worker\ndetects online"] -->|"Read queue"| IDB2["IndexedDB\noffline_queue"]
        IDB2 -->|"Batch POST"| API3["Backend API\n/api/checkin/sync"]
        API3 -->|"Update"| DB3[("PostgreSQL\ntickets\ncheck_in_sync")]
    end
```

## 4. Kịch bản lỗi

| Kịch bản | Xử lý |
|---|---|
| **Mã QR không hợp lệ** (không tìm thấy trong IndexedDB) | Hiển thị ❌ đỏ ngay lập tức, không sync |
| **Vé đã check-in (local)** — cùng thiết bị quét 2 lần | Hiển thị ⚠️ "Đã quét rồi", không thêm vào queue |
| **Conflict khi sync** — vé đã CHECKED_IN bởi thiết bị khác | Server trả `{result: "conflict"}`, ghi log, **không crash**, tiếp tục sync các vé khác |
| **Network timeout khi sync** | Service Worker retry theo exponential backoff |
| **IndexedDB corrupt** | Xóa và tải lại toàn bộ dữ liệu từ server |
| **Checker không được phân công** cho concert | API trả `403 Forbidden` khi tải danh sách vé |
| **Token hết hạn khi sync** | Service Worker detect `401`, thông báo Checker đăng nhập lại |

## 5. Ràng buộc

- Thời gian phản hồi khi quét offline: **< 100ms** (chỉ đọc IndexedDB).
- Sync phải theo **batch** (không gửi từng record một) để tiết kiệm băng thông tại sự kiện.
- Checker chỉ có thể tải vé của concert **được phân công** (kiểm tra `checker_assignments`).
- `device_id` được lưu cùng mỗi record để admin truy vết thiết bị gây conflict.
- Conflict không bao giờ gây `5xx` server error — luôn trả `2xx` với `result: "conflict"`.

## 6. Tiêu chí chấp nhận (từ SpecKit US4)

### AC-CHECKIN-01: Quét vé offline nhanh (SC-001)
- **Given** thiết bị checker đã mất kết nối internet, IndexedDB đã có dữ liệu 1.250 vé
- **When** nhân viên quét 1 mã QR hợp lệ
- **Then** ứng dụng ghi nhận thành công và hiển thị kết quả **< 100ms**
- **Test file**: `integration/offline_checkin.test.js` ✅ PASS

### AC-CHECKIN-02: Đồng bộ 50 vé thành công (SC-002)
- **Given** thiết bị offline đã quét 50 vé và lưu vào `offline_queue`
- **When** có mạng trở lại và Service Worker trigger sync
- **Then** `POST /api/checkin/sync` cập nhật đúng 50 vé thành `CHECKED_IN` trong PostgreSQL và ghi 50 record vào `check_in_sync`
- **Test file**: `integration/offline_checkin.test.js` ✅ PASS (70ms cho 50 vé)

### AC-CHECKIN-03: Xử lý conflict an toàn (SC-003)
- **Given** 1 vé `ticketId=X` đã được thiết bị A quét online (status = CHECKED_IN)
- **When** thiết bị B quét cùng vé đó offline rồi đồng bộ lên
- **Then**
  - Server trả về `{ticketId: X, result: "conflict"}` — không phải 5xx
  - Các vé khác trong batch vẫn đồng bộ thành công
  - Ghi 1 record `check_in_sync` với `device_id` của thiết bị B để admin kiểm tra
- **Test file**: `integration/offline_checkin.test.js` ✅ PASS (12ms)
