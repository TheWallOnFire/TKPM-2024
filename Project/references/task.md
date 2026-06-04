
## Easy
- [x] Connect to database
- [x] Only register in user account, create admin and staff account via admin page
- [x] Add a single admin account only
- [x] Add password validation via regex: have at least 8 characters, contains at least one uppercase letter, one lowercase letter, and one number
- [x] Fix: refresh page lost login state
- [x] Fix: Remove demo account login
- [x] Fix: Login lỗi không đăng nhập được sau khi Register account mới
- [x] Chạy npm run lint kiểm tra syntax
- [x] Xuất kết quả chạy npm run test ra file log
- [x] Sửa lại chạy npm run test vì toàn chạy lỗi và báo cáo sai sự thật
- [x] Bổ xung chi tiết dữ liệu mẫu cho concert: từ tên, thời gian, địa chỉ, nhà tổ chức, sơ đồ, loại vé, phương pháp thanh toán,... cho tới danh sách khách mời(khách mời có dưới dạng khóa ngoại),,... tự suy nghĩ và bổ xung thêm, có thể dựa vào trang Cticket.vn để tham khảo
- [x] Bổ xung các trường thuộc tính cho người dùng qua trang profile, cập nhật thông tin cá nhân (tên, số điện thoại, ảnh, email, địa chỉ,...) để đăng kí và quản lý vé cho dễ
- [x] Sửa lại trang admin: giao diện, thêm chức năng
- [x] Bổ xung ngôn ngữ, với ngôn ngữ mặc định là tiếng Anh, có thể chuyển sang tiếng Việt
- [x] Dùng 1 font duy nhất đẹp và bắt mắt
- [x] Bổ xung mock data cho 10 concert với đủ thể loại, tham khảo Cticket   
- [x] Bổ xung mock data cho 10 khách mời, cùng với tính năng tải dữ liệu khách mời: từ file dữ liệu JSON đưa lên server dữ liệu 
- [x] Thêm vai trò Guest cho người dùng ko có tài khoản, cho phép mua vé mà không cần đăng nhập. Hạn chế quyền truy cập tính năng như người dùng bình thường. Yêu cầu tên, số điện thoại, mail để nhận mã qr của vé.
- [x] Thêm giỏ hàng, cho phép người dùng thêm vé vào giỏ hàng và thanh toán sau.
- [x] Sửa Navigation bar: Home, Concerts, Artist, History, Account. Chỉnh dropdown của Language (đa dạng các ngôn ng) và User icon, user icon có thêm giỏ hàng, và có hiện số lượng vé chưa thanh toán.
- [x] Thêm ảnh đại diện, tên, Email, số điện thoại, Link Facebook/X (tùy chọn), giới thiệu bản thân cho User account và cập nhật thông tin tại trang profile
- [x] Trong trang My Ticket, hiện các vé và các thông tin như trạng thái(chờ thanh toán, đã thanh toán, đã hủy), ngày mua, hạn sử dụng, mã qr (nếu chưa hết hạn).
- [x] Sửa phần ngôn ngữ cho tất cả các trang
- [x] Thêm phần setting cho tôi, đưa phần language vào trong đó dưới dạng dropdown, thêm chỉnh theme(light, dark) cho giao diện,...
- [x] Sửa lỗi các trang: my-ticket, artist, cart,..
- [x] Sửa lỗi ngôn ngữ trong trang web: các phần như header, footer, một số trang web chưa được localize
- [x] Fix tính năng đặt vé
- [x] Add mock data cho 10 khách mời, đồng thời kết nối data khách mời với mock data concert tương ứng 
- Sửa phần thời gian trong DB theo dạng dd/MM/yyyy HH:mm:ss, thêm chức năng chuyển từ định dạng trên thành định dạng chữ theo đúng format trong các ngôn ngữ cho tôi
- Sửa tính năng đặt vé: mở cart xem danh sách vé (mỗi vé có tên, loại, thời gian còn lại để đặt, giá tiền), chức năng thanh toán tất cả vé, nhấn vào xóa để xóa 1 vé (hiện diabox cảnh bảo), ấn vào 1 vé để xem chi tiết vé (chứa các thông tin quan trọng), thanh toán riêng lẻ 1 vé, khi thanh toán thì sang 1 trang mới chứa thông tin cá nhân(tên, SĐT, Email, Facebook) và thông tin vé, sau đó chuyển sang trạng thái chờ thanh toán, nếu chưa thanh toán thì sau 15 phút vé sẽ tự động hủy, 
- [x] sửa lỗi trong trang thanh toán có countdown, khi muốn hủy thanh toán thì hiện cảnh báo, nếu hủy thì hãy xử lý hợp lý quy trình hủy thanh toán
- Each account has a strict purchase limit per ticket type, set by the organizer (e.g., max 2 SVIP tickets and 4 CAT1 tickets per account). This limit applies to the total number of successful tickets purchased across all orders. Buyers cannot bypass this rule by placing multiple smaller orders.
- Xử lý khách vãng lai: khi 

## Hard
- [ ] Add register/login validation via email or SMS message via phone
- [ ] Connect with payment API like Momo API
- [ ] Dùng tính năng AI để tóm tắt thông tin nghệ sĩ (ca sĩ, diễn viên,...) trong list khách mời tại trang concert details, và hiển thị thông tin tóm tắt của nghệ sĩ tại trang riêng.