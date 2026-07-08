import { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import artistService from '../../services/artistService';
import { useLanguage } from '../../contexts/LanguageContext';
import { ArrowLeft, Calendar, MapPin, Music, FileText, Download, User } from 'lucide-react';
import { LoadingSpinner } from '../../components/LoadingSpinner/LoadingSpinner';
import { formatDate } from '../../utils/formatDate';
import Button from '../../components/Button/Button';

export default function ArtistDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { t, locale } = useLanguage();
  const [artist, setArtist] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadArtist = async () => {
      try {
        const data = await artistService.getById(id);
        setArtist(data);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    loadArtist();
  }, [id]);

  if (loading) {
    return <div className="min-h-screen flex items-center justify-center"><LoadingSpinner text={t('common.loading')} /></div>;
  }

  if (!artist) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center text-on-surface-variant">
        <h2 className="font-sora text-3xl font-bold mb-4">{t('artist.empty.title')}</h2>
        <Button onClick={() => navigate('/artists')}><ArrowLeft size={16} className="mr-2" /> {t('artist.backToList') || 'Về danh sách nghệ sĩ'}</Button>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background pt-24 pb-20">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-[64px]">
        {/* Back Button */}
        <button 
          onClick={() => navigate(-1)} 
          className="flex items-center gap-2 text-on-surface-variant hover:text-primary transition-colors mb-8 font-semibold"
        >
          <ArrowLeft size={18} /> {t('common.back') || 'Quay lại'}
        </button>

        {/* Artist Profile Section */}
        <div className="bg-surface/80 backdrop-blur-xl border border-outline-variant rounded-[24px] p-8 md:p-12 shadow-xl mb-12 relative overflow-hidden">
          <div className="absolute top-0 right-0 w-64 h-64 bg-primary/10 blur-[100px] rounded-full -mr-20 -mt-20 pointer-events-none"></div>
          
          <div className="flex flex-col md:flex-row gap-8 md:gap-12 relative z-10">
            {/* Avatar */}
            <div className="w-40 h-40 md:w-56 md:h-56 shrink-0 rounded-full bg-gradient-to-br from-tertiary-container to-primary-container text-on-surface flex items-center justify-center text-7xl font-bold shadow-2xl overflow-hidden border-4 border-surface">
              {artist.avatar ? (
                <img src={artist.avatar} alt={artist.name} className="w-full h-full object-cover" />
              ) : (
                <User className="w-1/2 h-1/2 text-white" />
              )}
            </div>

            {/* Info */}
            <div className="flex-1">
              <h1 className="font-sora text-4xl md:text-5xl font-extrabold text-on-surface mb-4">
                {artist.name}
              </h1>
              
              <div className="flex flex-wrap items-center gap-4 mb-6">
                <span className="flex items-center gap-2 px-3 py-1 bg-tertiary-container/30 text-tertiary border border-tertiary/20 rounded-full text-sm font-bold tracking-wider">
                  <Music size={16} />
                  {artist.concerts?.length || 0} {t('artist.eventsCount') || 'Sự kiện'}
                </span>
                
                {artist.pdfUrl && (
                  <a 
                    href={artist.pdfUrl} 
                    target="_blank" 
                    rel="noopener noreferrer"
                    className="flex items-center gap-2 px-4 py-1.5 bg-surface-container text-on-surface hover:text-primary border border-outline-variant hover:border-primary/50 rounded-full text-sm font-bold transition-all"
                  >
                    <FileText size={16} /> {t('artist.viewProfilePdf') || 'Xem Hồ Sơ (PDF)'}
                  </a>
                )}
              </div>

              <div className="text-on-surface-variant leading-relaxed text-base whitespace-pre-wrap max-w-3xl">
                {artist.bio || t('artist.noBio')}
              </div>
            </div>
          </div>
        </div>

        {/* Concerts List */}
        <div>
          <h2 className="font-sora text-3xl font-bold mb-8 flex items-center gap-3">
            <Music className="text-tertiary" /> {t('artist.participatedEvents') || 'Sự kiện tham gia'} ({artist.concerts?.length || 0})
          </h2>

          {artist.concerts && artist.concerts.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
              {artist.concerts.map((concert) => {
                const isPublished = concert.status === 'PUBLISHED';
                return (
                  <Link 
                    to={`/concerts/${concert.id}`} 
                    key={concert.id}
                    className="group flex flex-col bg-surface border border-outline-variant rounded-[16px] overflow-hidden hover:shadow-[0_8px_24px_rgba(157,0,255,0.15)] hover:border-primary transition-all duration-300 transform hover:-translate-y-1"
                  >
                    <div className="relative aspect-[4/3] bg-surface-container-high flex items-center justify-center overflow-hidden">
                      <div className="absolute inset-0 bg-gradient-to-t from-[#121214] to-transparent opacity-80 z-10" />
                      
                      <img 
                        src={concert.cover_image || '/fallback-concert.png'} 
                        alt={concert.title} 
                        className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500 z-0" 
                        onError={(e) => {
                          e.target.onerror = null;
                          e.target.src = '/fallback-concert.png';
                        }}
                      />
                      
                      {!isPublished && (
                        <div className="absolute inset-0 bg-black/60 z-20 flex items-center justify-center">
                          <span className="px-3 py-1 bg-surface-variant text-on-surface-variant font-bold text-xs rounded-full uppercase tracking-wider border border-outline-variant">
                            {t('ticket.status.NOT_OPEN') || 'Chưa mở bán'}
                          </span>
                        </div>
                      )}
                    </div>
                    
                    <div className="p-4 flex flex-col flex-1 relative z-20 bg-surface">
                      <h3 className="font-sora text-[16px] font-bold mb-3 group-hover:text-primary transition-colors line-clamp-2 leading-[1.3]">
                        {concert.title}
                      </h3>
                      
                      <div className="space-y-2 text-xs text-on-surface-variant font-medium mb-4 mt-auto">
                        <div className="flex items-center gap-2">
                          <Calendar size={14} className="text-tertiary opacity-70" />
                          <span>{formatDate(concert.event_date, locale)}</span>
                        </div>
                        {concert.venues?.name && (
                          <div className="flex items-center gap-2">
                            <MapPin size={14} className="text-secondary opacity-70" />
                            <span className="truncate">{concert.venues.name}</span>
                          </div>
                        )}
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          ) : (
            <div className="py-20 flex flex-col items-center justify-center text-on-surface-variant bg-surface border border-outline-variant rounded-[16px] border-dashed">
              <Calendar size={48} className="mb-4 text-outline-variant opacity-50" />
              <h3 className="font-sora text-lg font-semibold mb-2">{t('artist.emptyEvents.title') || 'Chưa có sự kiện nào'}</h3>
              <p className="text-sm">{t('artist.emptyEvents.subtitle') || 'Nghệ sĩ này hiện chưa tham gia sự kiện nào.'}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
