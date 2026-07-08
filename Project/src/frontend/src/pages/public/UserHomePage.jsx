import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import concertService from '../../services/concertService';
import { useAuth } from '../../contexts/AuthContext';
import { useLanguage } from '../../contexts/LanguageContext';
import { formatCurrency } from '../../utils/formatCurrency';
import { formatDate } from '../../utils/formatDate';
import { Ticket, Calendar, MapPin, ChevronRight, Sparkles } from 'lucide-react';

export default function UserHomePage() {
  const { user } = useAuth();
  const { locale, t } = useLanguage();
  const [concerts, setConcerts] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Load top upcoming concerts
    concertService.getAll({ limit: 4, concertStatus: 'FUTURE' })
      .then(data => setConcerts(data.concerts.slice(0, 4)))
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  const getStatusBadge = (status) => {
    const map = {
      PUBLISHED: { label: 'Sắp diễn ra', cls: 'bg-tertiary-container text-on-tertiary-container text-tertiary' },
      ON_SALE: { label: 'Đang mở bán', cls: 'bg-secondary-container text-on-secondary-container text-secondary' },
      SOLD_OUT: { label: 'Cháy vé', cls: 'bg-error-container text-on-error-container text-error' },
      COMPLETED: { label: 'Đã kết thúc', cls: 'bg-surface-variant/50 text-on-surface-variant' },
    };
    return map[status] || { label: status, cls: 'bg-primary-container/20 text-primary' };
  };

  return (
    <div className="min-h-screen bg-background text-on-surface font-inter pt-10 pb-20">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-[64px]">
        {/* Welcome Section */}
        <div className="bg-gradient-to-br from-primary/20 via-surface to-surface-container rounded-[24px] p-8 md:p-12 mb-12 border border-primary/10 relative overflow-hidden shadow-lg">
          <div className="absolute right-0 top-0 w-80 h-80 bg-primary/20 blur-[100px] rounded-full -mr-20 -mt-20 pointer-events-none"></div>
          <div className="absolute left-0 bottom-0 w-64 h-64 bg-secondary/10 blur-[80px] rounded-full -ml-20 -mb-20 pointer-events-none"></div>

          <div className="relative z-10">
            <h1 className="text-3xl md:text-5xl font-sora font-extrabold mb-4 text-on-surface">
              {t('home.user.welcomeBack') || 'Chào mừng trở lại,'}<br />
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-primary via-[#dfb7ff] to-secondary">
                {user?.profile?.fullName || user?.email || (t('home.user.you') || 'bạn')}!
              </span> 👋
            </h1>
            <p className="text-on-surface-variant text-lg max-w-2xl">
              {t('home.user.prompt') || 'Hôm nay bạn muốn tham gia sự kiện nào? Khám phá các sự kiện âm nhạc đỉnh cao và đặt vé ngay!'}
            </p>
            <div className="mt-8 flex flex-wrap gap-4">
              <Link to="/concerts" className="bg-primary text-on-primary px-6 py-3.5 rounded-xl font-bold flex items-center gap-2 hover:shadow-[0_0_20px_rgba(157,0,255,0.4)] transition-all">
                <Ticket size={20} /> {t('home.user.exploreEvents') || 'Khám phá Sự kiện'}
              </Link>
              <Link to="/my-tickets" className="bg-surface-container-high text-on-surface border border-outline-variant px-6 py-3.5 rounded-xl font-bold hover:bg-surface-container-highest transition-all">
                {t('ticket.myTickets') || 'Vé của tôi'}
              </Link>
            </div>
          </div>
        </div>

        {/* Featured Concerts */}
        <div className="flex items-center justify-between mb-8">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-secondary-container text-on-secondary-container flex items-center justify-center">
              <Sparkles size={20} />
            </div>
            <h2 className="text-2xl md:text-3xl font-sora font-bold">Sự kiện sắp diễn ra</h2>
          </div>
          <Link to="/concerts" className="text-primary font-semibold flex items-center gap-1 hover:underline">
            Xem tất cả <ChevronRight size={18} />
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {loading ? (
            Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="animate-pulse flex flex-col bg-surface rounded-[16px] overflow-hidden border border-outline-variant h-[320px]">
                <div className="bg-surface-container-high aspect-[4/3] w-full"></div>
                <div className="p-4 space-y-3">
                  <div className="h-5 bg-surface-container-high rounded w-3/4"></div>
                  <div className="h-4 bg-surface-container-high rounded w-1/2"></div>
                </div>
              </div>
            ))
          ) : concerts.length === 0 ? (
            <div className="col-span-full py-20 flex flex-col items-center justify-center text-on-surface-variant bg-surface border border-outline-variant rounded-[16px] border-dashed">
              <Ticket size={48} className="mb-4 text-outline-variant opacity-50" />
              <h3 className="font-sora text-lg font-semibold mb-2">Chưa có sự kiện nào</h3>
              <p className="text-sm">Hiện tại không có sự kiện nào sắp diễn ra.</p>
            </div>
          ) : (
            concerts.map((concert) => {
              const badge = getStatusBadge(concert.status);
              return (
                <Link
                  to={`/concerts/${concert.id}`}
                  key={concert.id}
                  className="group flex flex-col bg-surface border border-outline-variant rounded-[16px] overflow-hidden hover:shadow-[0_8px_24px_rgba(157,0,255,0.15)] hover:border-primary transition-all duration-300 transform hover:-translate-y-1"
                >
                  <div className="relative aspect-[4/3] bg-surface-container-high flex items-center justify-center overflow-hidden">
                    <div className="absolute inset-0 bg-gradient-to-t from-[#121214] to-transparent opacity-80 z-10" />

                    <img 
                      src={concert.coverImage || concert.bannerUrl || '/fallback-concert.png'} 
                      alt={concert.title} 
                      className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500 z-0" 
                      onError={(e) => {
                        e.target.onerror = null;
                        e.target.src = '/fallback-concert.png';
                      }}
                    />

                    <div className="absolute top-3 left-3 z-20">
                      <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider backdrop-blur-md border border-outline-variant ${badge.cls}`}>
                        {badge.label}
                      </span>
                    </div>
                  </div>

                  <div className="p-4 flex flex-col flex-1 relative z-20 bg-surface">
                    <h3 className="font-sora text-[16px] font-bold mb-3 group-hover:text-primary transition-colors line-clamp-2 leading-[1.3]">
                      {concert.title}
                    </h3>

                    <div className="space-y-2 text-xs text-on-surface-variant font-medium mb-4 mt-auto">
                      <div className="flex items-center gap-2">
                        <Calendar size={14} className="text-tertiary opacity-70" />
                        <span>{formatDate(concert.eventDate || concert.date, locale)}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <MapPin size={14} className="text-secondary opacity-70" />
                        <span className="truncate">{concert.venue}</span>
                      </div>
                    </div>
                  </div>
                </Link>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
