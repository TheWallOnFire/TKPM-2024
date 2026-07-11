## Chiều tải dữ liệu về máy (Server -> PWA)


Luồng quét mã:
- khi quét mã, đầu tiên pwa kiểm tra phần dữ liệu upload từ server
    - nếu tìm thấy thì thông báo thành công và lưu vào local storage pwa để đồng bộ với server sau
    - nếu ko tìm thấy hoặc ko hợp lệ thì pwa sẽ gửi query hỏi server.
        - Nếu pwa chờ lâu hay pwa đang offline và không thể kết nối với server thì hiển thị : "Không thể kết nối tới server"
        - Nếu server cũng trả về không tìm thấy hoặc không hợp lệ thì hiển thị: "mã vé không hợp lệ"
        - Nếu server trả về thành công thì thông báo thành công và lưu kết quả vào local storage pwa để đồng bộ với server sau

- PWA navbar bên cạnh page Quét QR và lịch sử, bổ xung thêm: Tab đồng bộ và tab khách mời: thứ tự ở dưới 
    - Tab đồng bộ: Hiển thị các nút như:
        - Tình trạng: Online/Offline
        - Nút Update: Cập nhật danh sách vé đang hoạt động về máy từ server, hiển thị thời gian của lần cập nhật cuối cùng, hiển thị số lượng vé đã cập nhật
        - Nút đồng bộ: Cập nhật kết quả vé đã quét cho server, hiển thị thời gian của lần đồng bộ cuối cùng, hiển thị số lượng vé đã đồng bộ
        - nút tải danh sách khách mời: tải danh sách khách mời về máy, hiển thị thời gian của lần tải cuối cùng, hiển thị số lượng khách mời đã tải

    - Tab Quét qr: Như cũ
        - Sửa giao diện hiện đại hơn

    - Tab khách mời: Hiển thị danh sách khách mời: 
        - Bổ xung Luồng nhập danh sách khách mời từ CSV ở admin:
            - Trong page concert detail ở admin, tách từ 1 tab thành nhiều tab theo thứ tự sau:
                - Thông tin chung
                - Perform artists
                - Zone và vé
                - danh sách khách mời
            - Trong đó danh sách khách mời hiển thị gồm danh sách và nút import danh sách khách mời từ CSV
                - Chỉ có tên và trạng thái ( đã xác nhận tham gia hoặc chưa xác nhận tham gia)
        - Ở pwa tab khách mời hiển thị danh sách khách mời chỉ có tên.
        - Tab khách mời sẽ có danh sách khách mời (hiện tên và toggle đã xác nhận tham gia hay chưa) và nút tải danh sách khách mời: tải danh sách khách mời về máy, hiển thị thời gian của lần tải cuối cùng, hiển thị số lượng khách mời đã tải
            - Luồng xử lý khách mời tương tự bên xử lý vé khi offline, sync khi online.

    - Tab lịch sử: như cũ
        - Bổ xung tự động update mỗi 1ph
            - Nút Update
            - Nút đồng bộ

    - Tab cài đặt:
        - Một số cài đặt cơ bản
