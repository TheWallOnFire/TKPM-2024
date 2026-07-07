import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import artistService from '../../services/artistService';
import Pagination from '../../components/Pagination/Pagination';
import { Users, Music, Search, User } from 'lucide-react';
import { useLanguage } from '../../contexts/LanguageContext';

const PAGE_SIZE = 8;

export default function ArtistsPage() {
  const [artists, setArtists] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState('name_asc');
  const [page, setPage] = useState(1);
  const { t, locale } = useLanguage();

  useEffect(() => {
    loadArtists();
  }, []);

  useEffect(() => {
    setPage(1);
  }, [search, sortBy]);

  const loadArtists = async () => {
    try {
      const data = await artistService.getAll({ limit: 100 });
      setArtists(data.artists || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const filtered = artists.filter(a => {
    if (search) {
      return a.name.toLowerCase().includes(search.toLowerCase());
    }
    return true;
  });

  const sorted = [...filtered].sort((a, b) => {
    if (sortBy === 'name_asc') return a.name.localeCompare(b.name);
    if (sortBy === 'name_desc') return b.name.localeCompare(a.name);
    
    const countA = a.concerts?.length || 0;
    const countB = b.concerts?.length || 0;
    
    if (sortBy === 'concerts_desc') return countB - countA;
    if (sortBy === 'concerts_asc') return countA - countB;
    return 0;
  });

  const totalPages = Math.max(1, Math.ceil(sorted.length / PAGE_SIZE));
  const paginatedArtists = sorted.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  return (
    <div className="min-h-screen bg-background pt-24 pb-20">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-[64px]">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6 mb-10 pb-6 border-b border-outline-variant">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-tertiary-container text-on-tertiary-container flex items-center justify-center border border-tertiary">
              <Users size={24} />
            </div>
            <div>
              <h2 className="font-sora text-3xl font-extrabold text-on-surface">{t('artist.page.title')}</h2>
              <p className="text-sm font-semibold text-outline-variant tracking-wider uppercase mt-1">
                {t('artist.page.subtitle')}
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row justify-between items-center gap-4 mb-10">
          <div className="relative w-full md:w-96">
            <div className="absolute inset-y-0 left-4 flex items-center pointer-events-none text-outline-variant">
              <Search size={20} />
            </div>
            <input
              type="text"
              placeholder={t('artist.search.placeholder')}
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="w-full h-12 pl-12 pr-4 bg-surface text-on-surface placeholder:text-outline-variant rounded-full border border-outline-variant focus:outline-none focus:border-tertiary focus:bg-surface-container-high transition-all shadow-sm text-sm"
            />
          </div>
          
          <div className="flex w-full sm:w-auto items-center gap-2 bg-surface px-4 py-2 rounded-full border border-outline-variant h-12">
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="bg-transparent text-sm font-medium text-on-surface outline-none cursor-pointer w-full"
            >
              <option value="name_asc">{t('artist.sort.nameAsc') || 'Tên (A-Z)'}</option>
              <option value="name_desc">{t('artist.sort.nameDesc') || 'Tên (Z-A)'}</option>
              <option value="concerts_desc">{t('artist.sort.concertsDesc') || 'Nhiều sự kiện nhất'}</option>
              <option value="concerts_asc">{t('artist.sort.concertsAsc') || 'Ít sự kiện nhất'}</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {loading ? (
            Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="animate-pulse flex flex-col bg-surface rounded-[16px] overflow-hidden border border-outline-variant p-6">
                <div className="w-20 h-20 rounded-full bg-surface-container-high mx-auto mb-4"></div>
                <div className="h-5 bg-surface-container-high rounded w-3/4 mx-auto mb-2"></div>
                <div className="h-4 bg-surface-container-high rounded w-1/2 mx-auto"></div>
              </div>
            ))
          ) : filtered.length === 0 ? (
            <div className="col-span-full py-20 flex flex-col items-center justify-center text-on-surface-variant bg-surface border border-outline-variant rounded-[16px] border-dashed">
              <Users size={64} className="mb-4 text-outline-variant opacity-50" />
              <h3 className="font-sora text-xl font-semibold mb-2 text-on-surface">{t('artist.empty.title')}</h3>
              <p>{t('artist.empty.subtitle')}</p>
            </div>
          ) : (
            paginatedArtists.map((artist, idx) => (
              <Link to={`/artists/${artist.id}`} key={idx} className="group flex flex-col bg-surface border border-outline-variant rounded-[16px] overflow-hidden hover:shadow-[0_8px_24px_rgba(157,0,255,0.15)] hover:border-tertiary-container transition-all duration-300 transform hover:-translate-y-1 p-6 text-center">
                <div className="w-24 h-24 mx-auto rounded-full bg-gradient-to-br from-tertiary-container to-primary-container text-on-surface flex items-center justify-center text-4xl font-bold mb-4 shadow-lg overflow-hidden">
                  {artist.avatar ? <img src={artist.avatar} alt={artist.name} className="w-full h-full object-cover" /> : <User className="w-1/2 h-1/2 text-white" />}
                </div>
                <h3 className="font-sora text-[20px] font-bold mb-2 group-hover:text-tertiary transition-colors">
                  {artist.name}
                </h3>
                <p className="text-sm text-on-surface-variant font-medium mb-6 line-clamp-3">
                  {artist.bio || t('artist.noBio')}
                </p>

                <div className="mt-auto pt-4 border-t border-outline-variant text-left">
                  <p className="text-xs text-outline-variant mb-2 font-medium uppercase tracking-wider flex items-center gap-1">
                    <Music size={14} /> {t('artist.concertsCount', { count: artist.concerts?.length || 0 })}
                  </p>
                  <div className="space-y-1">
                    {artist.concerts?.slice(0, 2).map(c => (
                      <Link key={c.id} to={`/concerts/${c.id}`} className="block text-sm font-semibold text-primary-fixed-dim hover:underline truncate">
                        {c.title}
                      </Link>
                    ))}
                    {artist.concerts?.length > 2 && (
                      <span className="text-xs text-outline-variant italic">+{artist.concerts.length - 2} {t('artist.moreEvents') || 'sự kiện khác'}</span>
                    )}
                  </div>
                </div>
              </Link>
            ))
          )}
        </div>

        {!loading && filtered.length > 0 && (
          <Pagination
            page={page}
            totalPages={totalPages}
            onPageChange={setPage}
          />
        )}
      </div>
    </div>
  );
}
