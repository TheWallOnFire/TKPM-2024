import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import concertService from '../../services/concertService';
import { useLanguage } from '../../contexts/LanguageContext';
import { formatCurrency } from '../../utils/formatCurrency';
import { formatDate } from '../../utils/formatDate';
import { Search, MapPin, Calendar, Ticket, ChevronRight } from 'lucide-react';

export default function ConcertsPage() {
  const [concerts, setConcerts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('ALL');
  const { t } = useLanguage();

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
    return map[status] || { label: status, cls: 'bg-primary-container text-on-primary-container text-primary' };
  };

  const getMinPrice = (ticketTypes) => {
    if (!ticketTypes?.length) return 0;
    return Math.min(...ticketTypes.map(t => t.price));
  };

  return (
    <div className="min-h-screen bg-background pt-24 pb-20">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-[64px]">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6 mb-10 pb-6 border-b border-outline-variant">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-primary-container text-on-primary-container flex items-center justify-center border border-primary">
              <Ticket size={24} />
            </div>
            <div>
              <h2 className="font-sora text-3xl font-extrabold text-on-surface">Khám phá Sự kiện</h2>
              <p className="text-sm font-semibold text-outline-variant tracking-wider uppercase mt-1">
                Tìm kiếm những buổi biểu diễn tuyệt vời nhất
              </p>
            </div>
          </div>
        </div>

        {/* Search & Filters */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6 mb-10">
          <div className="relative w-full md:w-96">
            <div className="absolute inset-y-0 left-4 flex items-center pointer-events-none text-outline-variant">
              <Search size={20} />
            </div>
            <input
              type="text" 
              placeholder={t('home.search')}
              value={search} 
              onChange={e => setSearch(e.target.value)}
              className="w-full h-12 pl-12 pr-4 bg-surface text-on-surface placeholder:text-outline-variant rounded-full border border-outline-variant focus:outline-none focus:border-primary focus:bg-surface-container-high transition-all shadow-sm text-sm"
            />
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
            Array.from({ length: 8 }).map((_, i) => (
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
                        <div className="text-6xl group-hover:scale-110 transition-transform duration-500 z-0">🎵</div>
                    )}
                    <div className="absolute inset-0 bg-gradient-to-tr from-primary-container to-transparent z-0 opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>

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
                        <span>{formatDate(concert.eventDate || concert.date)}</span>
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
    </div>
  );
}
