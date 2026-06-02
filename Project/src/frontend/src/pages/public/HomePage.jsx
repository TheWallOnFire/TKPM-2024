import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import concertService from '../../services/concertService';
import { useLanguage } from '../../contexts/LanguageContext';
import { formatCurrency } from '../../utils/formatCurrency';
import { formatDate } from '../../utils/formatDate';
import { Search, MapPin, Calendar, Ticket, TrendingUp, Sparkles, ChevronRight } from 'lucide-react';

export default function HomePage() {
  const [concerts, setConcerts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('ALL');
  const { t, locale } = useLanguage();

  useEffect(() => {
    loadConcerts();
  }, []);

  const loadConcerts = async () => {
    try {
      const data = await concertService.getAll();
      setConcerts(data.concerts);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const filtered = concerts.filter(c => {
    if (filter !== 'ALL' && c.status !== filter) return false;
    if (search) {
      const q = search.toLowerCase();
      const address = c.address || '';
      return c.title.toLowerCase().includes(q) || address.toLowerCase().includes(q) || c.venue.toLowerCase().includes(q);
    }
    return true;
  });

  const getStatusBadge = (status) => {
    const map = {
      ON_SALE: { label: t('home.status.onSale'), cls: 'bg-secondary-container text-on-secondary-container text-secondary' },
      PUBLISHED: { label: t('home.status.published'), cls: 'bg-tertiary-container text-on-tertiary-container text-tertiary' },
      SOLD_OUT: { label: t('home.status.soldOut'), cls: 'bg-error-container text-on-error-container text-error' },
      COMPLETED: { label: t('home.status.completed'), cls: 'bg-surface-variant/50 text-on-surface-variant' },
    };
    return map[status] || { label: status, cls: 'bg-primary-container/20 text-primary' };
  };

  const getMinPrice = (ticketTypes) => {
    if (!ticketTypes?.length) return 0;
    return Math.min(...ticketTypes.map(t => t.price));
  };

  return (
    <div className="min-h-screen bg-background text-on-surface font-inter selection:bg-primary-container selection:text-on-primary-container">
      
      {/* Hero Section */}
      <section className="relative overflow-hidden pt-20 pb-24 lg:pt-32 lg:pb-32">
        {/* Glow Effects */}
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[500px] bg-primary-container/20 rounded-full blur-[120px] pointer-events-none -z-10" />
        <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-secondary-container/10 rounded-full blur-[100px] pointer-events-none -z-10" />

        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-[64px] text-center z-10 relative">
          
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-surface border border-outline-variant text-primary-fixed-dim text-sm font-semibold uppercase tracking-wider mb-8 shadow-[0_4px_24px_rgba(157,0,255,0.15)] backdrop-blur-md">
            <Sparkles size={16} className="text-secondary" />
            <span>{t('home.badge')}</span>
          </div>
          
          <h1 className="font-sora text-4xl sm:text-5xl lg:text-[64px] font-extrabold leading-[1.1] tracking-[-0.02em] mb-6">
            {t('home.title.1')}<span className="text-transparent bg-clip-text bg-gradient-to-r from-primary via-[#dfb7ff] to-secondary drop-shadow-sm">{t('home.title.highlight')}</span>{t('home.title.2')}
          </h1>
          
          <p className="text-on-surface-variant text-lg sm:text-xl max-w-2xl mx-auto mb-10 leading-relaxed">
            {t('home.subtitle')}
          </p>

          {/* Search Box */}
          <div className="relative max-w-2xl mx-auto mb-12">
            <div className="absolute inset-y-0 left-4 flex items-center pointer-events-none text-outline-variant">
              <Search size={22} />
            </div>
            <input
              type="text" 
              placeholder={t('home.search')}
              value={search} 
              onChange={e => setSearch(e.target.value)}
              className="w-full h-14 pl-12 pr-4 bg-surface-container text-on-surface placeholder:text-outline-variant rounded-xl border-b-2 border-transparent focus:outline-none focus:border-tertiary focus:bg-surface-container-highest transition-all duration-300 shadow-lg text-lg"
            />
          </div>

          <div className="flex flex-wrap justify-center gap-6 sm:gap-10 text-on-surface-variant font-medium">
            <div className="flex items-center gap-2 bg-surface-container-low px-4 py-2 rounded-lg border border-outline-variant backdrop-blur-sm"><TrendingUp size={18} className="text-primary"/><span>{t('home.stat.users')}</span></div>
            <div className="flex items-center gap-2 bg-surface-container-low px-4 py-2 rounded-lg border border-outline-variant backdrop-blur-sm"><Ticket size={18} className="text-secondary"/><span>{t('home.stat.tickets')}</span></div>
            <div className="flex items-center gap-2 bg-surface-container-low px-4 py-2 rounded-lg border border-outline-variant backdrop-blur-sm"><MapPin size={18} className="text-tertiary"/><span>{t('home.stat.cities')}</span></div>
          </div>
        </div>
      </section>

      {/* Filters & Grid Section */}
      <section className="py-16 bg-surface-container-lowest">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-[64px]">
          
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6 mb-10">
            <div className="flex items-center gap-3">
              <div className="w-1.5 h-8 bg-gradient-to-b from-primary to-secondary rounded-full"></div>
              <h2 className="font-sora text-3xl md:text-[40px] font-bold leading-[1.2]">{t('home.section.upcoming')}</h2>
            </div>
            
            <div className="flex gap-2 overflow-x-auto pb-2 w-full md:w-auto hide-scrollbar">
              {[
                { key: 'ALL', label: t('home.filter.all') },
                { key: 'ON_SALE', label: t('home.filter.onSale') },
                { key: 'PUBLISHED', label: t('home.filter.upcoming') },
              ].map(f => (
                <button 
                  key={f.key}
                  className={`whitespace-nowrap px-5 py-2.5 rounded-full text-sm font-semibold tracking-wide transition-all duration-300 ${
                    filter === f.key 
                      ? 'bg-primary text-on-primary shadow-[0_0_15px_rgba(223,183,255,0.4)]' 
                      : 'bg-surface text-on-surface-variant border border-outline-variant hover:text-on-surface hover:border-outline'
                  }`}
                  onClick={() => setFilter(f.key)}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {/* Concert Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {loading ? (
              Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="animate-pulse flex flex-col bg-surface rounded-[16px] overflow-hidden border border-outline-variant">
                   <div className="bg-surface-container-high aspect-[4/3] w-full"></div>
                   <div className="p-4 space-y-3">
                      <div className="h-5 bg-surface-container-high rounded w-3/4"></div>
                      <div className="h-4 bg-surface-container-high rounded w-1/2"></div>
                      <div className="h-8 bg-surface-container-high rounded w-full mt-4"></div>
                   </div>
                </div>
              ))
            ) : filtered.length === 0 ? (
              <div className="col-span-full py-20 flex flex-col items-center justify-center text-on-surface-variant bg-surface border border-outline-variant rounded-[16px] border-dashed">
                <Ticket size={64} className="mb-4 text-outline-variant opacity-50" />
                <h3 className="font-sora text-xl font-semibold mb-2 text-on-surface">{t('home.empty.title')}</h3>
                <p>{t('home.empty.subtitle')}</p>
              </div>
            ) : (
              filtered.map((concert) => {
                const badge = getStatusBadge(concert.status);
                return (
                  <Link 
                    to={`/concerts/${concert.id}`} 
                    key={concert.id}
                    className="group flex flex-col bg-surface border border-outline-variant rounded-[16px] overflow-hidden hover:shadow-[0_8px_24px_rgba(157,0,255,0.15)] hover:border-primary-container transition-all duration-300 transform hover:-translate-y-1"
                  >
                    <div className="relative aspect-[4/3] bg-surface-container-high flex items-center justify-center overflow-hidden">
                      <div className="absolute inset-0 bg-gradient-to-t from-[#121214] to-transparent opacity-80 z-10" />
                      
                      {concert.coverImage || concert.bannerUrl ? (
                         <img src={concert.coverImage || concert.bannerUrl} alt={concert.title} className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500 z-0" />
                      ) : (
                         <div className="text-6xl group-hover:scale-110 transition-transform duration-500 z-0">
                           🎵
                         </div>
                      )}
                      <div className="absolute inset-0 bg-gradient-to-tr from-primary/10 to-transparent z-0 opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>

                      <div className="absolute top-4 left-4 z-20">
                        <span className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider backdrop-blur-md border border-outline-variant ${badge.cls}`}>
                          {badge.label}
                        </span>
                      </div>
                    </div>
                    
                    <div className="p-5 flex flex-col flex-1 relative z-20 bg-surface">
                      <h3 className="font-sora text-[20px] font-bold mb-2 group-hover:text-primary-fixed-dim transition-colors line-clamp-2 leading-[1.3]">
                        {concert.title}
                      </h3>
                      
                      <div className="space-y-2 text-sm text-on-surface-variant font-medium mb-6">
                        <div className="flex items-center gap-2">
                          <Calendar size={16} className="text-tertiary opacity-70" />
                          <span>{formatDate(concert.eventDate || concert.date, locale)}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <MapPin size={16} className="text-secondary opacity-70" />
                          <span className="truncate">{concert.venue}</span>
                        </div>
                      </div>
                      
                      <div className="mt-auto pt-4 border-t border-outline-variant flex justify-between items-end">
                        <div>
                          <p className="text-xs text-outline-variant mb-1 font-medium uppercase tracking-wider">{t('home.price.from')}</p>
                          <p className="font-sora font-bold text-lg text-primary-fixed-dim">
                            {formatCurrency(getMinPrice(concert.ticketTypes))}
                          </p>
                        </div>
                        <div className="flex items-center justify-center w-10 h-10 rounded-full bg-surface-container border border-outline-variant group-hover:bg-primary group-hover:text-on-primary group-hover:border-primary transition-all duration-300 shadow-sm">
                           <ChevronRight size={20} />
                        </div>
                      </div>
                    </div>
                  </Link>
                );
              })
            )}
          </div>
        </div>
      </section>

    </div>
  );
}
