import { Link } from 'react-router-dom';
import { Ticket, Mail, MapPin, Phone } from 'lucide-react';
import { useLanguage } from '../../contexts/LanguageContext';

const Facebook = ({ size = 24, className }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" />
  </svg>
);

const Twitter = ({ size = 24, className }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <path d="M22 4s-.7 2.1-2 3.4c1.6 10-9.4 17.3-18 11.6 2.2.1 4.4-.6 6-2C3 15.5.5 9.6 3 5c2.2 2.6 5.6 4.1 9 4-.9-4.2 4-6.6 7-3.8 1.1 0 3-1.2 3-1.2z" />
  </svg>
);

const Instagram = ({ size = 24, className }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
    <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
    <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
  </svg>
);

const Youtube = ({ size = 24, className }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <path d="M22.54 6.42a2.78 2.78 0 0 0-1.94-2C18.88 4 12 4 12 4s-6.88 0-8.6.46a2.78 2.78 0 0 0-1.94 2A29 29 0 0 0 1 11.75a29 29 0 0 0 .46 5.33A2.78 2.78 0 0 0 3.4 19c1.72.46 8.6.46 8.6.46s6.88 0 8.6-.46a2.78 2.78 0 0 0 1.94-2 29 29 0 0 0 .46-5.25 29 29 0 0 0-.46-5.33z" />
    <polygon points="9.75 15.02 15.5 11.75 9.75 8.48 9.75 15.02" />
  </svg>
);

export default function Footer() {
  const { t } = useLanguage();
  return (
    <footer className="bg-surface-container-lowest border-t border-outline-variant pt-20 pb-8 mt-auto">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-[64px]">

        {/* Main Links */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-10 mb-16">
          {/* Brand Info */}
          <div className="lg:col-span-2">
            <Link to="/" className="inline-flex items-center gap-2 mb-6 group">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary-container to-secondary-container flex items-center justify-center text-on-primary-container shadow-[0_0_15px_rgba(157,0,255,0.2)]">
                <Ticket size={22} />
              </div>
              <span className="font-sora text-2xl font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-primary to-secondary">TicketBox</span>
            </Link>
            <p className="text-sm text-on-surface-variant leading-relaxed mb-8 max-w-sm">
              {t('footer.desc')}
            </p>
            <div className="flex items-center gap-4">
              <a href="#" className="w-10 h-10 rounded-full bg-surface-container flex items-center justify-center text-on-surface-variant hover:bg-primary hover:text-white transition-all">
                <Facebook size={18} />
              </a>
              <a href="#" className="w-10 h-10 rounded-full bg-surface-container flex items-center justify-center text-on-surface-variant hover:bg-[#1DA1F2] hover:text-white transition-all">
                <Twitter size={18} />
              </a>
              <a href="#" className="w-10 h-10 rounded-full bg-surface-container flex items-center justify-center text-on-surface-variant hover:bg-[#E1306C] hover:text-white transition-all">
                <Instagram size={18} />
              </a>
              <a href="#" className="w-10 h-10 rounded-full bg-surface-container flex items-center justify-center text-on-surface-variant hover:bg-[#FF0000] hover:text-white transition-all">
                <Youtube size={18} />
              </a>
            </div>
          </div>

          {/* Explore */}
          <div>
            <h4 className="font-sora text-base font-bold text-on-surface mb-6">{t('footer.explore') || 'Explore'}</h4>
            <div className="flex flex-col gap-4">
              <Link to="/concerts" className="text-sm text-on-surface-variant hover:text-primary transition-colors flex items-center gap-2"><span className="w-1 h-1 rounded-full bg-primary opacity-0 group-hover:opacity-100 transition-opacity"></span>{t('footer.activeConcerts')}</Link>
              <Link to="/artists" className="text-sm text-on-surface-variant hover:text-primary transition-colors flex items-center gap-2">{t('nav.artists')}</Link>
              <Link to="/my-tickets" className="text-sm text-on-surface-variant hover:text-primary transition-colors flex items-center gap-2">{t('footer.myTickets')}</Link>
              <a href="#" className="text-sm text-on-surface-variant hover:text-primary transition-colors flex items-center gap-2">{t('footer.venues') || 'Venues'}</a>
            </div>
          </div>

          {/* Company */}
          <div>
            <h4 className="font-sora text-base font-bold text-on-surface mb-6">{t('footer.company') || 'Company'}</h4>
            <div className="flex flex-col gap-4">
              <a href="#" className="text-sm text-on-surface-variant hover:text-tertiary transition-colors">{t('footer.about')}</a>
              <a href="#" className="text-sm text-on-surface-variant hover:text-tertiary transition-colors">{t('footer.careers') || 'Careers'}</a>
              <a href="#" className="text-sm text-on-surface-variant hover:text-tertiary transition-colors">{t('footer.press') || 'Press'}</a>
              <a href="#" className="text-sm text-on-surface-variant hover:text-tertiary transition-colors">{t('footer.contact')}</a>
            </div>
          </div>

          {/* Contact Info */}
          <div>
            <h4 className="font-sora text-base font-bold text-on-surface mb-6">{t('footer.contactInfo') || 'Contact Us'}</h4>
            <div className="flex flex-col gap-4">
              <a href="mailto:support@ticketbox.vn" className="text-sm text-on-surface-variant hover:text-secondary transition-colors flex items-start gap-3">
                <Mail size={16} className="mt-0.5 text-secondary" />
                <span>support@ticketbox.vn</span>
              </a>
              <a href="tel:19001234" className="text-sm text-on-surface-variant hover:text-secondary transition-colors flex items-start gap-3">
                <Phone size={16} className="mt-0.5 text-secondary" />
                <span>1900 1234<br /><span className="text-xs text-outline-variant">(24/7 Support)</span></span>
              </a>
              <div className="text-sm text-on-surface-variant flex items-start gap-3">
                <MapPin size={16} className="mt-0.5 text-secondary shrink-0" />
                <span className="leading-relaxed">HCMUS<br />Ho Chi Minh City, VN</span>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom */}
        <div className="pt-8 border-t border-outline-variant flex flex-col md:flex-row justify-between items-center gap-6">
          <div className="flex items-center gap-6">
            <span className="text-xs text-outline-variant font-medium">© 2026 TicketBox. {t('footer.project')}</span>
            <div className="hidden md:flex gap-4">
              <a href="#" className="text-xs text-outline-variant hover:text-on-surface transition-colors">{t('footer.terms')}</a>
              <a href="#" className="text-xs text-outline-variant hover:text-on-surface transition-colors">{t('footer.privacy')}</a>
              <a href="#" className="text-xs text-outline-variant hover:text-on-surface transition-colors">{t('footer.refundPolicy')}</a>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <span className="text-xs text-outline-variant font-medium flex items-center gap-1.5">
              {t('footer.madeWith')} <span className="text-secondary animate-pulse">♥</span> {t('footer.inVietnam')}
            </span>
          </div>
        </div>
      </div>
    </footer>
  );
}
