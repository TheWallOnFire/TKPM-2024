import { Link } from 'react-router-dom';
import { Ticket } from 'lucide-react';
import { useLanguage } from '../../contexts/LanguageContext';

export default function Footer() {
  const { t } = useLanguage();
  return (
    <footer className="bg-surface-container-lowest border-t border-outline-variant pt-16 pb-8">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-[64px]">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-10 mb-12">
          
          {/* Brand */}
          <div className="col-span-1 sm:col-span-2 lg:col-span-1">
            <Link to="/" className="inline-flex items-center gap-2 mb-4 group">
              <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-primary-container to-secondary-container flex items-center justify-center text-on-primary-container shadow-[0_0_15px_rgba(157,0,255,0.2)]">
                <Ticket size={18} />
              </div>
              <span className="font-sora text-xl font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-primary to-secondary">TicketBox</span>
            </Link>
            <p className="text-sm text-on-surface-variant leading-relaxed">
              {t('footer.desc')}
            </p>
          </div>

          {/* Links */}
          <div>
            <h4 className="font-sora text-base font-bold text-on-surface mb-4">{t('footer.products')}</h4>
            <div className="flex flex-col gap-3">
              <Link to="/" className="text-sm text-on-surface-variant hover:text-primary transition-colors">{t('footer.home')}</Link>
              <Link to="/" className="text-sm text-on-surface-variant hover:text-primary transition-colors">{t('footer.activeConcerts')}</Link>
              <Link to="/my-tickets" className="text-sm text-on-surface-variant hover:text-primary transition-colors">{t('footer.myTickets')}</Link>
            </div>
          </div>

          <div>
            <h4 className="font-sora text-base font-bold text-on-surface mb-4">{t('footer.support')}</h4>
            <div className="flex flex-col gap-3">
              <a href="#" className="text-sm text-on-surface-variant hover:text-tertiary transition-colors">{t('footer.helpCenter')}</a>
              <a href="#" className="text-sm text-on-surface-variant hover:text-tertiary transition-colors">{t('footer.refundPolicy')}</a>
              <a href="#" className="text-sm text-on-surface-variant hover:text-tertiary transition-colors">{t('footer.terms')}</a>
            </div>
          </div>

          <div>
            <h4 className="font-sora text-base font-bold text-on-surface mb-4">{t('footer.contact')}</h4>
            <div className="flex flex-col gap-3">
              <a href="mailto:support@ticketbox.vn" className="text-sm text-on-surface-variant hover:text-secondary transition-colors">support@ticketbox.vn</a>
              <a href="tel:19001234" className="text-sm text-on-surface-variant hover:text-secondary transition-colors">1900 1234</a>
              <a href="#" className="text-sm text-on-surface-variant hover:text-secondary transition-colors">Facebook</a>
            </div>
          </div>
        </div>

        {/* Bottom */}
        <div className="pt-8 border-t border-outline-variant flex flex-col sm:flex-row justify-between items-center gap-4 text-xs text-outline-variant font-medium">
          <span>© 2026 TicketBox. {t('footer.project')}</span>
          <span>{t('footer.madeWith')} <span className="text-secondary">♥</span> {t('footer.inVietnam')}</span>
        </div>
      </div>
    </footer>
  );
}
