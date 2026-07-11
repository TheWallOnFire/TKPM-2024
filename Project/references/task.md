Task 3: Demo PWA quét vé 
Nhân sự tại cổng vào dùng mobile app để quét mã QR trên e-ticket của khán giả. Các địa điểm tổ chức concert lớn (sân vận động, nhà thi đấu) thường có vùng sóng không ổn định khi hàng chục nghìn người tập trung — app phải cho phép ghi nhận soát vé tạm thời khi không có mạng và tự đồng bộ lại khi kết nối được phục hồi.
Phần 0: Vào admin gán concert cho pwa mẫu
Gán concert Live Concert Đỉnh Cao Số 30 • 7/29/2026
Phần 1: Khởi động PWA & Đăng nhập (Khoảng 30 giây)


Phần 2: Đồng bộ dữ liệu Offline (Khoảng 30 giây)
Soát vé offline: Nhân sự ở khu vực sóng yếu trong sân vận động vẫn phải soát vé được cho khán giả; dữ liệu không được mất khi kết nối trở lại và không được cho phép một vé vào cổng hai lần.
Phần 3: Quét mã QR (Khoảng 45 giây)
Phần 4: Xác nhận khách mời
Một số concert có khu vực Guest List dành cho khách mời của nhãn hàng tài trợ. Hệ thống quản lý khách mời của nhãn hàng không có API — cách duy nhất là nhận file CSV mà nhãn hàng gửi vào ban đêm trước ngày diễn. TicketBox cần định kỳ nhập danh sách này để nhân sự soát vé có thể xác nhận khách mời tại cổng VIP.


Task 4: Các vấn đề khác
Phần 1: Tranh chấp vé: Một số loại vé SVIP của concert Anh Trai Say Hi chỉ có 200 chỗ nhưng có thể có hàng chục nghìn khán giả cố mua cùng lúc ngay khi mở bán. Hệ thống phải đảm bảo không có hai khán giả nào cùng nhận được vé cuối cùng. 
Phần 2: Tải trọng đột biến: Khi concert Chị Đẹp Đạp Gió Rẽ Sóng mở bán, dự kiến khoảng 80.000 người truy cập trong 5 phút đầu, trong đó 70% dồn vào phút đầu tiên. Hệ thống cần có cơ chế bảo vệ backend API khỏi bị quá tải, ngăn chặn bot và client gửi request liên tục, đồng thời đảm bảo tính công bằng giữa các khán giả thật. 
Phần 3: Thanh toán không ổn định: Nếu cổng thanh toán (VNPAY/MoMo) gặp sự cố, khán giả vẫn phải xem được thông tin concert và danh sách vé còn lại bình thường. Luồng mua vé có phí cần xử lý tình huống thanh toán timeout mà không gây ra trừ tiền hai lần; các tính năng không liên quan đến thanh toán vẫn phải hoạt động bình thường khi cổng thanh toán gặp sự cố kéo dài. 
Phần 4: Soát vé offline: Nhân sự ở khu vực sóng yếu trong sân vận động vẫn phải soát vé được cho khán giả; dữ liệu không được mất khi kết nối trở lại và không được cho phép một vé vào cổng hai lần.
Phần 5: Tích hợp một chiều: Không thể gọi API hệ thống quản lý khách mời của nhãn hàng — chỉ có thể đọc CSV được gửi theo lịch cố định. Luồng nhập dữ liệu phải xử lý được file lỗi, dữ liệu trùng và không làm gián đoạn hệ thống đang chạy.
Phần 6: Giới hạn vé per-user khó enforce dưới tải cao: Khi hàng chục nghìn người mua vé cùng lúc, cần đảm bảo giới hạn số vé mỗi tài khoản được áp dụng chính xác — không để một người mua vượt quá giới hạn dù gửi nhiều request đồng thời. Đây là bài toán tương tự tranh chấp chỗ ngồi nhưng ở phạm vi per-user thay vì toàn hệ thống. 
Phần 7: Trang chủ và trang chi tiết concert bị quá tải: Trang danh sách concert và trang chi tiết từng concert bị đọc với tần suất rất cao (hàng nghìn lần/giây trong giờ cao điểm) nhưng dữ liệu thay đổi không thường xuyên. Nếu mỗi request đều truy vấn thẳng vào database, hệ thống sẽ không chịu được tải. Cần có chiến lược cache hợp lý để giảm tải cho database mà vẫn đảm bảo dữ liệu đủ cập nhật (ví dụ: số vé còn lại phải phản ánh gần đúng thực tế). 

Task 5
Tính năng nghiệp vụ đầy đủ: Tất cả các chức năng được mô tả trong phần Yêu cầu hệ thống — xem concert, mua vé, thông báo, quản trị, soát vé, AI Artist Bio, đồng bộ CSV khách mời.
Các cơ chế kỹ thuật: Toàn bộ giải pháp đã thiết kế trong Blueprint mục 6 và 7 phải được cài đặt thực sự trong code, không chỉ mô phỏng hoặc stub.
Hướng dẫn khởi chạy: README rõ ràng, đủ để người chấm có thể clone repository và chạy được hệ thống mà không cần hỏi thêm.
Dữ liệu mẫu: Seed data hoặc script tạo dữ liệu ban đầu — bao gồm các concert mẫu (Anh Trai Say Hi, Anh Trai Vượt Ngàn Chông Gai, Em Xinh Say Hi, Chị Đẹp Đạp Gió Rẽ Sóng) với đầy đủ loại vé, giá và sơ đồ chỗ ngồi — để có thể thao tác và kiểm tra ngay sau khi khởi chạy.

