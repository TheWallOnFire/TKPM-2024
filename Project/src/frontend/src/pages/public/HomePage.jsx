import { Link } from 'react-router-dom';
import { useLanguage } from '../../contexts/LanguageContext';
import { MapPin, Ticket, TrendingUp, Sparkles, ArrowRight } from 'lucide-react';

export default function HomePage() {
  const { t } = useLanguage();

  return (
    <div className="min-h-screen bg-background text-on-surface font-inter selection:bg-primary-container selection:text-on-primary-container flex flex-col justify-center">
      
      {/* Hero Section */}
      <section className="relative overflow-hidden pt-32 pb-40">
        {/* Glow Effects */}
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[500px] bg-primary-container/20 rounded-full blur-[120px] pointer-events-none -z-10" />
        <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-secondary-container/10 rounded-full blur-[100px] pointer-events-none -z-10" />

        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-[64px] text-center z-10 relative">
          
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-surface border border-outline-variant text-primary-fixed-dim text-sm font-semibold uppercase tracking-wider mb-8 shadow-[0_4px_24px_rgba(157,0,255,0.15)] backdrop-blur-md">
            <Sparkles size={16} className="text-secondary" />
            <span>{t('home.badge') || 'Nền Tảng Bán Vé'}</span>
          </div>
          
          <h1 className="font-sora text-5xl sm:text-6xl lg:text-[80px] font-extrabold leading-[1.1] tracking-[-0.02em] mb-8">
            {t('home.title.1')}<span className="text-transparent bg-clip-text bg-gradient-to-r from-primary via-[#dfb7ff] to-secondary drop-shadow-sm">{t('home.title.highlight') || 'Đỉnh Cao'}</span>{t('home.title.2')}
          </h1>
          
          <p className="text-on-surface-variant text-xl sm:text-2xl max-w-3xl mx-auto mb-14 leading-relaxed">
            {t('home.subtitle')} Nền tảng bán vé thông minh, quản lý sự kiện chuyên nghiệp và mang lại trải nghiệm tuyệt vời nhất dành cho bạn.
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-6 mb-16">
            <Link to="/login" className="px-8 py-4 bg-primary text-on-primary rounded-xl font-bold text-lg hover:shadow-[0_0_30px_rgba(157,0,255,0.4)] transition-all duration-300 flex items-center gap-2 w-full sm:w-auto justify-center">
              Đăng nhập ngay <ArrowRight size={20} />
            </Link>
            <Link to="/register" className="px-8 py-4 bg-surface text-on-surface border border-outline-variant rounded-xl font-bold text-lg hover:bg-surface-container-highest transition-all duration-300 w-full sm:w-auto justify-center flex">
              Tạo tài khoản mới
            </Link>
          </div>

          <div className="flex flex-wrap justify-center gap-6 sm:gap-12 text-on-surface-variant font-medium">
            <div className="flex items-center gap-3 bg-surface-container-low px-6 py-3 rounded-2xl border border-outline-variant backdrop-blur-sm shadow-xl">
              <TrendingUp size={24} className="text-primary"/>
              <span className="text-lg">{t('home.stat.users')}</span>
            </div>
            <div className="flex items-center gap-3 bg-surface-container-low px-6 py-3 rounded-2xl border border-outline-variant backdrop-blur-sm shadow-xl">
              <Ticket size={24} className="text-secondary"/>
              <span className="text-lg">{t('home.stat.tickets')}</span>
            </div>
            <div className="flex items-center gap-3 bg-surface-container-low px-6 py-3 rounded-2xl border border-outline-variant backdrop-blur-sm shadow-xl">
              <MapPin size={24} className="text-tertiary"/>
              <span className="text-lg">{t('home.stat.cities')}</span>
            </div>
          </div>
        </div>
      </section>

    </div>
  );
}
