import { Link } from 'react-router-dom';
import { Ticket } from 'lucide-react';

export default function Footer() {
  return (
    <footer className="bg-surface-container-lowest border-t border-[#2C2C31] pt-16 pb-8">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-[64px]">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-10 mb-12">
          
          {/* Brand */}
          <div className="col-span-1 sm:col-span-2 lg:col-span-1">
            <Link to="/" className="inline-flex items-center gap-2 mb-4 group">
              <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-primary-container to-secondary-container flex items-center justify-center text-white shadow-[0_0_15px_rgba(157,0,255,0.2)]">
                <Ticket size={18} />
              </div>
              <span className="font-sora text-xl font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-primary to-secondary">TicketBox</span>
            </Link>
            <p className="text-sm text-on-surface-variant leading-relaxed">
              Nền tảng bán vé concert số 1 Việt Nam. Mua vé dễ dàng, thanh toán an toàn, check-in nhanh chóng.
            </p>
          </div>

          {/* Links */}
          <div>
            <h4 className="font-sora text-base font-bold text-on-surface mb-4">Sản phẩm</h4>
            <div className="flex flex-col gap-3">
              <Link to="/" className="text-sm text-on-surface-variant hover:text-primary transition-colors">Trang chủ</Link>
              <Link to="/" className="text-sm text-on-surface-variant hover:text-primary transition-colors">Concert đang bán</Link>
              <Link to="/my-tickets" className="text-sm text-on-surface-variant hover:text-primary transition-colors">Vé của tôi</Link>
            </div>
          </div>

          <div>
            <h4 className="font-sora text-base font-bold text-on-surface mb-4">Hỗ trợ</h4>
            <div className="flex flex-col gap-3">
              <a href="#" className="text-sm text-on-surface-variant hover:text-tertiary transition-colors">Trung tâm trợ giúp</a>
              <a href="#" className="text-sm text-on-surface-variant hover:text-tertiary transition-colors">Chính sách hoàn vé</a>
              <a href="#" className="text-sm text-on-surface-variant hover:text-tertiary transition-colors">Điều khoản sử dụng</a>
            </div>
          </div>

          <div>
            <h4 className="font-sora text-base font-bold text-on-surface mb-4">Liên hệ</h4>
            <div className="flex flex-col gap-3">
              <a href="mailto:support@ticketbox.vn" className="text-sm text-on-surface-variant hover:text-secondary transition-colors">support@ticketbox.vn</a>
              <a href="tel:19001234" className="text-sm text-on-surface-variant hover:text-secondary transition-colors">1900 1234</a>
              <a href="#" className="text-sm text-on-surface-variant hover:text-secondary transition-colors">Facebook</a>
            </div>
          </div>
        </div>

        {/* Bottom */}
        <div className="pt-8 border-t border-[#2C2C31] flex flex-col sm:flex-row justify-between items-center gap-4 text-xs text-outline-variant font-medium">
          <span>© 2026 TicketBox. Đồ án môn học — Thiết kế phần mềm.</span>
          <span>Made with <span className="text-secondary">♥</span> in Vietnam</span>
        </div>
      </div>
    </footer>
  );
}
