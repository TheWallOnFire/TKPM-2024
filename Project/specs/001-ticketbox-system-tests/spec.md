# Feature Specification: ticketbox-system-tests

**Feature Branch**: `[001-ticketbox-system-tests]`

**Created**: 2026-07-11

**Status**: Draft

**Input**: User description: "Viết bộ test kiểm chứng hệ thống TicketBox xử lý đúng 7 vấn đề kỹ thuật sau, dựa trên code hiện có trong src/: ... Mỗi vấn đề cần acceptance criteria đo lường được"

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Xử lý tranh chấp vé (Priority: P1)

Hệ thống phải đảm bảo tính nhất quán của số lượng vé tồn kho khi có nhiều người dùng cùng lúc chọn mua một loại vé có giới hạn (SVIP - 200 chỗ).

**Why this priority**: Ngăn chặn over-selling (bán vượt số vé) là yêu cầu sống còn của hệ thống bán vé để tránh thiệt hại tài chính và uy tín.

**Independent Test**: Có thể test độc lập bằng kịch bản load testing gọi API tạo đơn hàng đồng thời.

**Acceptance Scenarios**:

1. **Given** một loại vé SVIP có tồn kho đúng 200 vé, **When** 500 người dùng gọi API tạo đơn hàng cho vé SVIP cùng một lúc (trong cùng 1 giây), **Then** hệ thống chỉ tạo thành công tối đa 200 đơn hàng, 300 yêu cầu còn lại bị từ chối với thông báo lỗi.
2. **Given** 2 người dùng gửi request mua chiếc vé cuối cùng cùng một microsecond, **Then** chỉ 1 người dùng nhận được vé, người còn lại nhận thông báo hết vé.

---

### User Story 2 - Chịu tải đột biến (Priority: P1)

Hệ thống phải duy trì hoạt động ổn định và đáp ứng kịp thời khi lưu lượng truy cập tăng vọt đột ngột, với cơ chế chặn các yêu cầu vượt ngưỡng một cách chính xác mà không làm sập máy chủ.

**Why this priority**: Các sự kiện hot luôn có peak traffic rất lớn lúc mở bán, nếu hệ thống ngừng hoạt động sẽ làm hỏng toàn bộ đợt bán vé.

**Independent Test**: Dùng công cụ load test giả lập 80,000 requests trong 5 phút.

**Acceptance Scenarios**:

1. **Given** hệ thống đang hoạt động bình thường, **When** nhận 56,000 requests trong 1 phút đầu tiên, **Then** API gateway/Rate Limiter phản hồi HTTP 429 cho các request vượt ngưỡng, đồng thời các request hợp lệ vẫn nhận phản hồi thành công dưới 2 giây.
2. **Given** cơ chế giới hạn lưu lượng đang kích hoạt (VD: 100 req/min/IP), **When** một địa chỉ IP gửi 101 requests trong 1 phút, **Then** request thứ 101 bị chặn, và hệ thống vẫn ổn định (memory không tăng vượt định mức).

---

### User Story 3 - Chịu lỗi thanh toán không ổn định (Priority: P2)

Hệ thống phải có khả năng tự bảo vệ khi cổng thanh toán phản hồi chậm hoặc bị lỗi liên tục, đảm bảo các tính năng khác vẫn hoạt động (Graceful Degradation) và không gây lỗi trừ tiền hai lần khi thử lại.

**Why this priority**: Cổng thanh toán bên thứ ba nằm ngoài tầm kiểm soát, hệ thống không được sụp đổ lây lan.

**Independent Test**: Giả lập API cổng thanh toán trả về độ trễ cực cao.

**Acceptance Scenarios**:

1. **Given** cổng thanh toán bị timeout liên tục, **When** cơ chế bảo vệ (Circuit Breaker) được kích hoạt, **Then** các luồng thanh toán mới bị từ chối ngay lập tức với thông báo bảo trì, nhưng API xem chi tiết sự kiện vẫn hoạt động bình thường dưới 500ms.
2. **Given** người dùng thử thanh toán lại cho một đơn hàng (cùng một ID định danh giao dịch) sau khi gặp lỗi, **When** request thứ 2 gửi đến hệ thống, **Then** hệ thống không ghi nhận 2 giao dịch thanh toán và không tính phí 2 lần.

---

### User Story 4 - Soát vé offline và đồng bộ (Priority: P1)

Ứng dụng soát vé phải cho phép nhân viên quét vé kể cả khi mất kết nối internet, sau đó đồng bộ lại chính xác mà không gây ra lỗi trùng lặp khi khôi phục mạng.

**Why this priority**: Kết nối mạng tại sân vận động thường rất chập chờn, việc soát vé không được phép gián đoạn.

**Independent Test**: Ngắt mạng của ứng dụng soát vé, thực hiện quét mã, sau đó mở mạng lại.

**Acceptance Scenarios**:

1. **Given** thiết bị soát vé đã mất kết nối internet, **When** nhân viên quét một mã vé hợp lệ, **Then** ứng dụng ghi nhận thành công cục bộ ngay lập tức (<100ms).
2. **Given** ứng dụng soát vé có kết nối internet trở lại với 50 bản ghi soát vé offline, **When** quá trình đồng bộ tự động diễn ra, **Then** hệ thống máy chủ cập nhật đúng 50 vé thành trạng thái đã sử dụng.
3. **Given** 1 mã vé đã được quét offline thành công nhưng chưa đồng bộ, **When** một thiết bị khác quét lại mã vé đó khi có mạng, **Then** thiết bị thứ 2 nhận thông báo vé hợp lệ, nhưng khi thiết bị thứ nhất đồng bộ lên, hệ thống ghi nhận có xung đột (Conflict) cần xử lý thủ công, không báo lỗi sập hệ thống.

---

### User Story 5 - Tích hợp CSV khách mời an toàn (Priority: P2)

Quá trình nhập danh sách khách mời qua file CSV phải là quá trình an toàn, bất đồng bộ và có khả năng chịu lỗi (fault-tolerant).

**Why this priority**: File CSV từ bên ngoài thường chứa dữ liệu rác hoặc lỗi định dạng, tiến trình hệ thống không được ngừng hoạt động vì một dòng dữ liệu sai.

**Independent Test**: Tải lên file CSV chứa các dòng hợp lệ xen kẽ các dòng sai định dạng hoặc trùng lặp.

**Acceptance Scenarios**:

1. **Given** một file CSV 10,000 dòng trong đó có 50 dòng bị sai định dạng, **When** hệ thống xử lý trong nền, **Then** 9,950 dòng hợp lệ được thêm thành công, 50 dòng sai bị bỏ qua và bộ nhớ của tiến trình xử lý luôn giữ mức an toàn.
2. **Given** file CSV chứa 2 dòng có cùng thông tin khách mời (trùng email), **When** hoàn tất xử lý, **Then** chỉ có 1 bản ghi khách mời được tạo, không sinh ra lỗi sập hệ thống do trùng lặp dữ liệu.

---

### User Story 6 - Kiểm soát giới hạn mua vé dưới tải cao (Priority: P1)

Hệ thống phải đảm bảo giới hạn mua vé tối đa của một tài khoản cho một loại vé không bị vượt qua ngay cả khi có nhiều yêu cầu gửi đồng thời từ tài khoản đó.

**Why this priority**: Ngăn chặn đầu cơ (scalper) dùng công cụ tự động gửi nhiều yêu cầu để mua gom vé.

**Independent Test**: Gửi đồng thời 10 yêu cầu từ cùng 1 tài khoản cho cùng loại vé.

**Acceptance Scenarios**:

1. **Given** cấu hình giới hạn tối đa 2 vé/tài khoản, **When** một người dùng gửi đồng thời 5 yêu cầu, mỗi yêu cầu mua 1 vé, **Then** hệ thống chỉ chấp nhận tối đa 2 yêu cầu, 3 yêu cầu còn lại bị từ chối với thông báo vượt quá số lượng cho phép.

---

### User Story 7 - Cập nhật thông tin nhanh chóng sau giao dịch (Priority: P2)

Trang hiển thị sự kiện phải sử dụng bộ nhớ đệm (cache) để chịu tải nhưng vẫn đảm bảo số lượng vé còn lại được cập nhật đủ nhanh để khán giả không bị báo lỗi "hết vé" khi vừa thanh toán.

**Why this priority**: Giúp hệ thống không sụp đổ, nhưng thông tin cũ quá lâu làm khách hàng bức xúc.

**Independent Test**: Kiểm tra API chi tiết sự kiện sau khi một đơn hàng vừa giao dịch thành công.

**Acceptance Scenarios**:

1. **Given** hệ thống đang nhận lượng lớn yêu cầu xem thông tin sự kiện, **When** không có thay đổi giao dịch nào, **Then** các yêu cầu này đều được phục vụ trực tiếp từ bộ nhớ đệm, không gọi trực tiếp vào cơ sở dữ liệu chính.
2. **Given** một đơn hàng mua 5 vé vừa được xử lý thành công, **When** một người dùng khác xem chi tiết sự kiện trong vòng 10 giây sau đó, **Then** số lượng vé còn lại hiển thị đã được cập nhật giảm đi 5 (nghĩa là bộ nhớ đệm đã được làm mới kịp thời).

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Hệ thống MUST sử dụng cơ chế khóa dữ liệu đồng thời nguyên tử (Atomic concurrency locks) để trừ tồn kho vé, đảm bảo không có giao dịch nào bị ghi đè.
- **FR-002**: Hệ thống MUST có khả năng giới hạn số lượng yêu cầu theo địa chỉ IP và theo tài khoản người dùng với mã phản hồi HTTP 429 khi vượt ngưỡng.
- **FR-003**: Hệ thống MUST có cơ chế tự động ngắt kết nối tạm thời (Circuit Breaker) đối với các cổng thanh toán bên thứ ba khi chúng phản hồi chậm hoặc lỗi liên tục.
- **FR-004**: Thiết bị soát vé MUST lưu trữ được dữ liệu tạm thời khi mất mạng và tự động đồng bộ lên máy chủ trung tâm khi có mạng trở lại.
- **FR-005**: Hệ thống xử lý nền (Background processing) MUST xử lý dữ liệu nhập từ file theo từng lô (batch) và tự động bỏ qua các lỗi định dạng mà không dừng tiến trình.
- **FR-006**: Quá trình kiểm tra tồn kho tổng và tồn kho riêng lẻ của từng cá nhân MUST được thực hiện cùng nhau trong một bước xử lý nguyên tử.
- **FR-007**: Hệ thống MUST chủ động làm mới thông tin bộ nhớ đệm (Cache) liên quan đến số vé còn lại ngay khi có giao dịch thành công hoặc thất bại kết thúc.

### Key Entities

- **Ticket / TicketType**: Định nghĩa thông tin vé và giới hạn số lượng bán.
- **Order**: Đơn hàng mua vé mang theo ID định danh duy nhất cho chống trùng lặp (Idempotency).
- **CheckInLog**: Bản ghi nhật ký soát vé phục vụ việc đồng bộ offline.
- **GuestRecord**: Thông tin khách mời nạp từ hệ thống bên ngoài.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Tỉ lệ bán vượt tồn kho vé là 0% trong bài kiểm tra tải 500 yêu cầu đồng thời tranh nhau mua 200 vé.
- **SC-002**: Dưới mức tải 80,000 yêu cầu/5 phút, 100% các yêu cầu vượt ngưỡng bị hệ thống từ chối kịp thời (mã 429), và 99% các yêu cầu trong ngưỡng được xử lý thành công dưới 2 giây.
- **SC-003**: Khi hệ thống thanh toán gặp sự cố timeout nhân tạo 100%, tỷ lệ lỗi của các chức năng không liên quan (như hiển thị danh sách sự kiện, đăng nhập) luôn duy trì ở mức 0%.
- **SC-004**: Thời gian phản hồi cục bộ khi quét vé offline luôn duy trì dưới 100ms.
- **SC-005**: Quá trình nhập danh sách khách mời 10,000 dòng tiêu thụ không vượt quá 512MB RAM và không làm trì hoãn các tác vụ nền khác quá 30 giây.
- **SC-006**: Tỉ lệ lách giới hạn cá nhân mua dư vé là 0% khi chịu kiểm thử căng thẳng (stress test) bằng cách gửi hàng chục yêu cầu đồng thời từ một tài khoản.
- **SC-007**: Độ trễ cập nhật số lượng vé còn lại hiển thị trên hệ thống sau khi thanh toán thành công không vượt quá 5 giây đối với 95% số giao dịch.

## Assumptions

- Công cụ kiểm thử tự động có khả năng sinh lượng tải lớn và gửi đồng thời chính xác cấp độ mili-giây (e.g., K6, JMeter).
- Máy chủ và hệ điều hành có đủ tài nguyên kết nối (file descriptors) để xử lý lượng yêu cầu đồng thời lớn.
- Ứng dụng soát vé được chạy trên trình duyệt tương thích tốt với IndexedDB và Service Workers hiện đại.
