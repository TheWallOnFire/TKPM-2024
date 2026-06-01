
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
- Bổ xung các trường thuộc tính cho người dùng qua trang profile, cập nhật thông tin cá nhân (tên, số điện thoại, ảnh, email, địa chỉ,...) để đăng kí và quản lý vé cho dễ
- Sửa lại trang admin: giao diện, thêm chức năng
- Bổ xung ngôn ngữ, với ngôn ngữ mặc định là tiếng Anh, có thể chuyển sang tiếng Việt
- Dùng 1 font duy nhất đẹp và bắt mắt
- Bổ xung mock data cho 10 concert với đủ thể loại, tham khảo Cticket   
- Bổ xung mock data cho 10 khách mời, cùng với tính năng tải dữ liệu khách mời: từ file dữ liệu JSON đưa lên server dữ liệu 

## Hard
- [ ] Add register/login validation via email or SMS message via phone
- [ ] Connect with payment API like Momo API
- Dùng tính năng AI để tóm tắt thông tin nghệ sĩ (ca sĩ, diễn viên,...) trong list khách mời tại trang concert details, và hiển thị thông tin tóm tắt của nghệ sĩ tại trang riêng.