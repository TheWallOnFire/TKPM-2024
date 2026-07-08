import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import concertService from '../../services/concertService';
import { useLanguage } from '../../contexts/LanguageContext';
import Pagination from '../../components/Pagination/Pagination';
import { formatCurrency } from '../../utils/formatCurrency';
import { formatDate } from '../../utils/formatDate';
import { Search, MapPin, Calendar, Ticket, ChevronRight, Filter, X } from 'lucide-react';

const PAGE_SIZE = 8;

export default function ConcertsPage() {
  const [concerts, setConcerts] = useState([]);
  const [loading, setLoading] = useState(true);
  
  // Filter States
  const [search, setSearch] = useState('');
  const [genres, setGenres] = useState([]);
  const [concertStatus, setConcertStatus] = useState('');
  const [ticketStatus, setTicketStatus] = useState('');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [sortBy, setSortBy] = useState('eventDate');
  const [sortOrder, setSortOrder] = useState('ASC');
  
  const [showFilters, setShowFilters] = useState(false);
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ total: 0, page: 1, limit: PAGE_SIZE, totalPages: 1 });
  const { t } = useLanguage();

  useEffect(() => {
    setPage(1);
  }, [search, genres, concertStatus, ticketStatus, minPrice, maxPrice, sortBy, sortOrder]);

  const loadConcerts = useCallback(async () => {
    setLoading(true);
    try {
      const filters = { page, limit: PAGE_SIZE };
      if (search) filters.search = search;
      if (genres.length > 0) filters.genres = genres.join(',');
      if (concertStatus) filters.concertStatus = concertStatus;
      if (ticketStatus) filters.ticketStatus = ticketStatus;
      if (minPrice) filters.minPrice = minPrice;
      if (maxPrice) filters.maxPrice = maxPrice;
      if (sortBy) filters.sortBy = sortBy;
      if (sortOrder) filters.sortOrder = sortOrder;

      const data = await concertService.getAll(filters);
      setConcerts(data.concerts || []);
      setPagination(data.pagination || { total: data.concerts?.length || 0, page, limit: PAGE_SIZE, totalPages: 1 });
    } catch (err) {
      console.error(err);
      setConcerts([]);
      setPagination({ total: 0, page, limit: PAGE_SIZE, totalPages: 1 });
    } finally {
      setLoading(false);
    }
  }, [page, search, genres, concertStatus, ticketStatus, minPrice, maxPrice, sortBy, sortOrder]);

  useEffect(() => {
    // Add debounce for search
    const timer = setTimeout(() => {
      loadConcerts();
    }, 500);
    return () => clearTimeout(timer);
  }, [loadConcerts]);

  const toggleGenre = (genre) => {
    setGenres(prev => prev.includes(genre) ? prev.filter(g => g !== genre) : [...prev, genre]);
  };

  const getStatusBadge = (status) => {
    const map = {
      PUBLISHED: { label: t('home.status.published') || 'PUBLISHED', cls: 'bg-tertiary-container text-on-tertiary-container text-tertiary' },
      DRAFT: { label: t('concert.status.DRAFT') || 'DRAFT', cls: 'bg-surface-variant/50 text-on-surface-variant' },
    };
    return map[status] || { label: t(`concert.status.${status}`) || status, cls: 'bg-primary-container text-on-primary-container text-primary' };
  };

  const availableGenres = ['Pop', 'Country', 'Rap', 'Hip-hop', 'Classical', 'Instrumental', 'K-Pop', 'EDM', 'Rock'];

  const resetFilters = () => {
    setSearch('');
    setGenres([]);
    setConcertStatus('');
    setTicketStatus('');
    setMinPrice('');
    setMaxPrice('');
    setSortBy('eventDate');
    setSortOrder('ASC');
  };

  return (
    <div className="min-h-screen bg-background pt-24 pb-20">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-[64px]">
        {/* Header */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6 mb-8 pb-6 border-b border-outline-variant">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-primary-container text-on-primary-container flex items-center justify-center border border-primary">
              <Ticket size={24} />
            </div>
            <div>
              <h2 className="font-sora text-3xl font-extrabold text-on-surface">{t('concert.page.title')}</h2>
              <p className="text-sm font-semibold text-outline-variant tracking-wider uppercase mt-1">
                {t('concert.page.subtitle')}
              </p>
            </div>
          </div>
          
          <div className="flex items-center gap-4 w-full md:w-auto">
            <div className="relative flex-1 md:w-80">
              <div className="absolute inset-y-0 left-4 flex items-center pointer-events-none text-outline-variant">
                <Search size={20} />
              </div>
              <input
                type="text" 
                placeholder={t('concert.search.placeholder')}
                value={search} 
                onChange={e => setSearch(e.target.value)}
                className="w-full h-12 pl-12 pr-4 bg-surface text-on-surface placeholder:text-outline-variant rounded-full border border-outline-variant focus:outline-none focus:border-primary focus:bg-surface-container-high transition-all shadow-sm text-sm"
              />
            </div>
            <button 
              className="lg:hidden p-3 bg-surface border border-outline-variant rounded-xl text-on-surface hover:bg-surface-container"
              onClick={() => setShowFilters(!showFilters)}
            >
              <Filter size={20} />
            </button>
          </div>
        </div>

        <div className="flex flex-col lg:flex-row gap-8">
          {/* Sidebar Filters */}
          <div className={`lg:w-72 flex-shrink-0 ${showFilters ? 'block' : 'hidden lg:block'}`}>
            <div className="bg-surface border border-outline-variant rounded-[16px] p-6 space-y-8 sticky top-24">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-sora font-bold text-lg">{t('concert.filter.title') || 'Filters'}</h3>
                <div className="flex items-center gap-2">
                  <button onClick={resetFilters} className="text-sm text-primary font-semibold hover:underline">{t('concert.filter.reset') || 'Reset'}</button>
                  <button className="lg:hidden" onClick={() => setShowFilters(false)}><X size={20}/></button>
                </div>
              </div>

              {/* Sort By */}
              <div>
                <h4 className="font-semibold text-sm text-on-surface-variant uppercase tracking-wider mb-4">{t('concert.filter.sortBy') || 'Sort By'}</h4>
                <div className="space-y-3">
                  <select 
                    value={sortBy} 
                    onChange={e => setSortBy(e.target.value)}
                    className="w-full p-3 bg-surface-container border border-outline-variant rounded-xl text-sm focus:outline-none focus:border-primary"
                  >
                    <option value="eventDate">{t('concert.filter.eventDate') || 'Event Date'}</option>
                    <option value="minPrice">{t('concert.filter.priceMin') || 'Price (Min)'}</option>
                    <option value="title">{t('concert.filter.name') || 'Name'}</option>
                  </select>
                  <select 
                    value={sortOrder} 
                    onChange={e => setSortOrder(e.target.value)}
                    className="w-full p-3 bg-surface-container border border-outline-variant rounded-xl text-sm focus:outline-none focus:border-primary"
                  >
                    <option value="ASC">{t('concert.filter.asc') || 'Ascending'}</option>
                    <option value="DESC">{t('concert.filter.desc') || 'Descending'}</option>
                  </select>
                </div>
              </div>

              {/* Concert Status */}
              <div>
                <h4 className="font-semibold text-sm text-on-surface-variant uppercase tracking-wider mb-4">{t('concert.filter.timeline') || 'Concert Timeline'}</h4>
                <div className="space-y-2">
                  {['', 'FUTURE', 'SOON', 'ONGOING', 'ENDED'].map(status => (
                    <label key={status} className="flex items-center gap-3 cursor-pointer group">
                      <input 
                        type="radio" 
                        name="concertStatus"
                        checked={concertStatus === status} 
                        onChange={() => setConcertStatus(status)}
                        className="w-4 h-4 text-primary bg-surface-container border-outline-variant focus:ring-primary"
                      />
                      <span className="text-sm font-medium text-on-surface group-hover:text-primary transition-colors">
                        {status ? (t(`concert.status.${status}`) || status) : (t('concert.filter.all') || 'All')}
                      </span>
                    </label>
                  ))}
                </div>
              </div>

              {/* Ticket Status */}
              <div>
                <h4 className="font-semibold text-sm text-on-surface-variant uppercase tracking-wider mb-4">{t('concert.filter.ticketStatus') || 'Ticket Status'}</h4>
                <div className="space-y-2">
                  {['', 'NOT_OPEN', 'ON_SALE', 'SOLD_OUT', 'CLOSED'].map(status => (
                    <label key={status} className="flex items-center gap-3 cursor-pointer group">
                      <input 
                        type="radio" 
                        name="ticketStatus"
                        checked={ticketStatus === status} 
                        onChange={() => setTicketStatus(status)}
                        className="w-4 h-4 text-primary bg-surface-container border-outline-variant focus:ring-primary"
                      />
                      <span className="text-sm font-medium text-on-surface group-hover:text-primary transition-colors">
                        {status ? (t(`ticket.status.${status}`) || status.replace('_', ' ')) : (t('concert.filter.all') || 'All')}
                      </span>
                    </label>
                  ))}
                </div>
              </div>

              {/* Genres */}
              <div>
                <h4 className="font-semibold text-sm text-on-surface-variant uppercase tracking-wider mb-4">{t('concert.filter.genres') || 'Genres'}</h4>
                <div className="flex flex-wrap gap-2">
                  {availableGenres.map(genre => (
                    <button
                      key={genre}
                      onClick={() => toggleGenre(genre)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all ${
                        genres.includes(genre) 
                        ? 'bg-primary text-on-primary border-primary' 
                        : 'bg-surface-container text-on-surface-variant border-outline-variant hover:border-primary hover:text-primary'
                      }`}
                    >
                      {genre}
                    </button>
                  ))}
                </div>
              </div>

              {/* Price Range */}
              <div>
                <h4 className="font-semibold text-sm text-on-surface-variant uppercase tracking-wider mb-4">{t('concert.filter.priceRange') || 'Price Range'}</h4>
                <div className="flex gap-2 items-center">
                  <input 
                    type="number" 
                    placeholder={t('concert.filter.min') || "Min"}
                    value={minPrice} 
                    onChange={e => setMinPrice(e.target.value)}
                    className="w-full p-2 bg-surface-container border border-outline-variant rounded-lg text-sm focus:outline-none focus:border-primary"
                  />
                  <span className="text-outline-variant">-</span>
                  <input 
                    type="number" 
                    placeholder={t('concert.filter.max') || "Max"}
                    value={maxPrice} 
                    onChange={e => setMaxPrice(e.target.value)}
                    className="w-full p-2 bg-surface-container border border-outline-variant rounded-lg text-sm focus:outline-none focus:border-primary"
                  />
                </div>
              </div>

            </div>
          </div>

          {/* Concert Grid */}
          <div className="flex-1">
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-6">
              {loading ? (
                Array.from({ length: 6 }).map((_, i) => (
                  <div key={i} className="animate-pulse flex flex-col bg-surface rounded-[16px] overflow-hidden border border-outline-variant">
                      <div className="bg-surface-container-high aspect-[4/3] w-full"></div>
                      <div className="p-4 space-y-3">
                        <div className="h-5 bg-surface-container-high rounded w-3/4"></div>
                        <div className="h-4 bg-surface-container-high rounded w-1/2"></div>
                        <div className="h-8 bg-surface-container-high rounded w-full mt-4"></div>
                      </div>
                  </div>
                ))
              ) : concerts.length === 0 ? (
                <div className="col-span-full py-20 flex flex-col items-center justify-center text-on-surface-variant bg-surface border border-outline-variant rounded-[16px] border-dashed">
                  <Ticket size={64} className="mb-4 text-outline-variant opacity-50" />
                  <h3 className="font-sora text-xl font-semibold mb-2 text-on-surface">{t('home.empty.title')}</h3>
                  <p>{t('home.empty.subtitle')}</p>
                </div>
              ) : (
                concerts.map((concert) => {
                  const badge = getStatusBadge(concert.status);
                  return (
                    <Link 
                      to={`/concerts/${concert.id}`} 
                      key={concert.id}
                      className="group flex flex-col bg-surface border border-outline-variant rounded-[16px] overflow-hidden hover:shadow-[0_8px_24px_rgba(157,0,255,0.15)] hover:border-primary-container transition-all duration-300 transform hover:-translate-y-1"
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
                        <div className="absolute inset-0 bg-gradient-to-tr from-primary-container to-transparent z-0 opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>

                        <div className="absolute top-4 left-4 z-20 flex gap-2 flex-wrap max-w-[80%]">
                          {concert.genres && concert.genres.slice(0,2).map(g => (
                            <span key={g} className="px-2 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider bg-black/50 backdrop-blur-sm border border-white/20 text-white">
                              {g}
                            </span>
                          ))}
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
                            <p className="text-xs text-outline-variant mb-1 uppercase tracking-wider">{t('concert.from') || 'Từ'}</p>
                            <p className="font-sora font-bold text-lg text-primary-fixed-dim">
                              {formatCurrency(concert.minPrice || 0)}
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

        {!loading && concerts.length > 0 && (
          <Pagination
            page={page}
            totalPages={pagination.totalPages}
            onPageChange={setPage}
            disabled={loading}
          />
        )}
      </div>
    </div>
  );
}
