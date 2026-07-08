import { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import concertService from '../../services/concertService';
import { useAuth } from '../../contexts/AuthContext';
import useSocket from '../../hooks/useSocket';
import SeatMap from '../../components/SeatMap/SeatMap';
import Button from '../../components/Button/Button';
import { LoadingSpinner } from '../../components/LoadingSpinner/LoadingSpinner';
import { formatCurrency } from '../../utils/formatCurrency';
import { formatDate, formatTime, getCountdown } from '../../utils/formatDate';
import { useCart } from '../../contexts/CartContext';
import { useLanguage } from '../../contexts/LanguageContext';
import { ShoppingCart, Calendar, MapPin, Clock, Users, Minus, Plus, Ticket, AlertCircle, Wifi, User } from 'lucide-react';
import ConcertVisual from '../../components/ConcertVisual/ConcertVisual';

const TICKET_COLORS = {
  SVIP: '#ec4899',
  VVIP: '#ec4899',
  VIP: '#f59e0b',
  CAT1: '#06b6d4',
  CAT2: '#10b981',
  GA: '#8b5cf6',
};

function normalizeZone(value = '') {
  const upper = String(value).toUpperCase();
  if (upper.includes('SVIP') || upper.includes('VVIP')) return 'SVIP';
  if (upper.includes('VIP')) return 'VIP';
  if (upper.includes('CAT1') || upper.includes('CAT 1')) return 'CAT1';
  if (upper.includes('CAT2') || upper.includes('CAT 2')) return 'CAT2';
  if (upper.includes('GA')) return 'GA';
  return upper.replace(/^ZONE_/, '').replace(/[^A-Z0-9]/g, '');
}

function getTicketColor(ticketType) {
  const zone = normalizeZone(ticketType?.zoneId || ticketType?.type || ticketType?.name);
  return ticketType?.color || TICKET_COLORS[zone] || '#9d00ff';
}

export default function ConcertDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();
  const { cart, addToCart } = useCart();
  const { ticketUpdates } = useSocket(id);
  const { t, locale } = useLanguage();
  const ticketRef = useRef(null);

  const [concert, setConcert] = useState(null);
  const [loading, setLoading] = useState(true);
  const [selectedType, setSelectedType] = useState(null);
  const [quantity, setQuantity] = useState(1);
  const [addingToCart, setAddingToCart] = useState(false);
  const [buyingNow, setBuyingNow] = useState(false);
  const [activeTab, setActiveTab] = useState('overview');
  const [countdown, setCountdown] = useState(null);

  useEffect(() => {
    const load = async () => {
      try {
        const data = await concertService.getById(id);
        setConcert(data);
        if (data.ticketTypes?.length) {
          const available = data.ticketTypes.find(tt => tt.remainingQuantity > 0);
          if (available) setSelectedType(available.id);
        }
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [id]);

  // Countdown for sale start
  useEffect(() => {
    if (!concert?.saleStartDate) return;
    const timer = setInterval(() => {
      setCountdown(getCountdown(concert.saleStartDate));
    }, 1000);
    return () => clearInterval(timer);
  }, [concert?.saleStartDate]);

  // Apply socket ticket updates
  useEffect(() => {
    if (!concert || !ticketUpdates) return;
    const updated = { ...concert };
    let changed = false;
    updated.ticketTypes = updated.ticketTypes.map(tt => {
      const key = `${concert.id}-${tt.id}`;
      const update = ticketUpdates[key];
      if (update) {
        changed = true;
        return { ...tt, remainingQuantity: Math.max(0, Number(update.remainingQuantity || 0)) };
      }
      return tt;
    });
    if (changed) setConcert(updated);
  }, [ticketUpdates]);

  if (loading) return <div className="min-h-[80vh] flex items-center justify-center"><LoadingSpinner text={t('common.loading')} /></div>;
  if (!concert) return <div className="min-h-[80vh] flex items-center justify-center text-on-surface-variant"><h2 className="font-sora text-2xl">{t('common.noData')}</h2></div>;

  const now = new Date();
  const eventDate = concert ? new Date(concert.eventDate) : null;
  const endTime = concert ? (concert.endTime ? new Date(concert.endTime) : new Date(eventDate.getTime() + 5 * 60 * 60 * 1000)) : null;
  const saleStartDate = concert ? new Date(concert.saleStartDate) : null;
  const saleEndDate = concert ? new Date(concert.saleEndDate) : null;

  const isConcertEnded = concert ? endTime < now : false;
  const isSaleStarted = concert ? saleStartDate <= now : false;
  const isSaleEnded = concert ? saleEndDate < now : false;
  
  const isSaleOpen = concert?.status === 'PUBLISHED' && isSaleStarted && !isSaleEnded && !isConcertEnded;

  const getTicketStatus = (tt) => {
    if (isConcertEnded || isSaleEnded) return 'CLOSED';
    if (!isSaleStarted) return 'NOT_OPEN';
    if (tt.remainingQuantity === 0) return 'SOLD_OUT';
    return 'ON_SALE';
  };

  const selectedTicket = concert?.ticketTypes?.find(tt => tt.id === selectedType);
  const cartItem = cart?.items?.find(item => item.id === selectedTicket?.id);
  const alreadyInCart = cartItem ? cartItem.quantity : 0;
  const maxAllowed = selectedTicket ? (selectedTicket.maxPerUser || 4) : 0;
  const maxQty = selectedTicket ? Math.max(0, Math.min(maxAllowed - alreadyInCart, selectedTicket.remainingQuantity)) : 0;

  const handleSelectZone = (zoneId) => {
    setSelectedType(zoneId);
    setQuantity(1);
    ticketRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const handleAddToCart = async () => {
    if (!selectedTicket || getTicketStatus(selectedTicket) !== 'ON_SALE') return;
    setAddingToCart(true);
    await addToCart({ ...selectedTicket, color: getTicketColor(selectedTicket) }, quantity, concert.id);
    setAddingToCart(false);
  };

  const handleBuy = async () => {
    if (!selectedTicket || getTicketStatus(selectedTicket) !== 'ON_SALE') return;
    setBuyingNow(true);
    const success = await addToCart({ ...selectedTicket, color: getTicketColor(selectedTicket) }, quantity, concert.id);
    if (success) {
      navigate('/cart');
    }
    setBuyingNow(false);
  };

  return (
    <div className="bg-background min-h-screen pb-20">
      {/* Hero Banner */}
      <div className="relative pt-[72px]">
        <div className="absolute inset-0 h-[500px] overflow-hidden -z-10">
          <ConcertVisual
            src={concert.coverImage || concert.bannerUrl}
            title={concert.title}
            className="absolute inset-0 w-full h-full object-cover opacity-40 blur-sm"
            overlay={false}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#050505] via-[#050505]/80 to-transparent" />
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[300px] bg-primary-container text-on-primary-container border-primary rounded-full blur-[100px]" />
        </div>
        
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-[64px] pt-20 pb-12">
          <div className="max-w-3xl">
            <span className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider mb-6 border border-outline-variant ${concert.status === 'ON_SALE' ? 'bg-secondary-container text-on-secondary-container text-secondary' : 'bg-tertiary-container text-on-tertiary-container text-tertiary'}`}>
              {concert.status === 'ON_SALE' ? t('home.status.onSale') : t('home.status.published')}
            </span>
            <h1 className="font-sora text-4xl sm:text-5xl lg:text-6xl font-extrabold text-on-surface leading-tight mb-4 tracking-tight drop-shadow-lg">{concert.title}</h1>
            <p className="text-lg text-on-surface-variant mb-8 font-medium">{concert.subtitle}</p>
            <div className="flex flex-wrap gap-6 text-sm font-semibold text-outline-variant">
              <span className="flex items-center gap-2 bg-surface/50 backdrop-blur-md px-4 py-2 rounded-lg border border-outline-variant"><Calendar size={18} className="text-primary"/>{formatDate(concert.eventDate || concert.date, locale)}</span>
              <span className="flex items-center gap-2 bg-surface/50 backdrop-blur-md px-4 py-2 rounded-lg border border-outline-variant"><Clock size={18} className="text-secondary"/>{formatTime(concert.eventDate || concert.date, locale)}</span>
              <span className="flex items-center gap-2 bg-surface/50 backdrop-blur-md px-4 py-2 rounded-lg border border-outline-variant"><MapPin size={18} className="text-tertiary"/>{concert.venue}</span>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-[64px]">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-10 items-start">
          
          {/* Left Content */}
          <div className="col-span-1 lg:col-span-2 space-y-8">
            {/* Tabs */}
            <div className="flex gap-2 overflow-x-auto border-b border-outline-variant pb-px hide-scrollbar">
              {['overview', 'artists', 'tickets'].map(tab => (
                <button key={tab}
                  className={`px-6 py-4 text-sm font-bold uppercase tracking-wider transition-all border-b-2 whitespace-nowrap
                    ${activeTab === tab ? 'text-primary border-primary bg-primary/5' : 'text-on-surface-variant border-transparent hover:text-on-surface hover:bg-surface-container'}`}
                  onClick={() => setActiveTab(tab)}>
                  {tab === 'overview' ? t('concert.detail.overview') : tab === 'artists' ? t('concert.detail.artists')
                    : t('concert.detail.tickets')}
                </button>
              ))}
            </div>

            {/* Tab Content */}
            <div className="min-h-[400px]">
              {activeTab === 'overview' && (
                <div className="animate-in fade-in slide-in-from-bottom-2 duration-300 space-y-8">
                  <div>
                    <h3 className="font-sora text-2xl font-bold mb-4">{t('concert.detail.introduction')}</h3>
                    <p className="text-on-surface-variant leading-relaxed text-base whitespace-pre-wrap">{concert.description}</p>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="bg-surface-container p-4 rounded-xl border border-outline-variant flex items-center gap-4">
                      <div className="w-12 h-12 rounded-full bg-primary-container/10 flex items-center justify-center text-primary"><Calendar size={24} /></div>
                      <div><div className="text-xs text-outline-variant uppercase font-semibold">{t('concert.detail.eventDate')}</div><strong className="text-on-surface">{formatDate(concert.eventDate || concert.date)}</strong></div>
                    </div>
                    <div className="bg-surface-container p-4 rounded-xl border border-outline-variant flex items-center gap-4">
                      <div className="w-12 h-12 rounded-full bg-secondary-container/10 flex items-center justify-center text-secondary"><Clock size={24} /></div>
                      <div><div className="text-xs text-outline-variant uppercase font-semibold">{t('concert.detail.openingTime')}</div><strong className="text-on-surface">{formatTime(concert.eventDate || concert.date)}</strong></div>
                    </div>
                    <div className="bg-surface-container p-4 rounded-xl border border-outline-variant flex items-center gap-4">
                      <div className="w-12 h-12 rounded-full bg-tertiary-container/10 flex items-center justify-center text-tertiary"><MapPin size={24} /></div>
                      <div><div className="text-xs text-outline-variant uppercase font-semibold">{t('concert.detail.location')}</div><strong className="text-on-surface">{concert.venue}</strong></div>
                    </div>
                    <div className="bg-surface-container p-4 rounded-xl border border-outline-variant flex items-center gap-4">
                      <div className="w-12 h-12 rounded-full bg-error-container/10 flex items-center justify-center text-error"><Users size={24} /></div>
                      <div><div className="text-xs text-outline-variant uppercase font-semibold">{t('concert.detail.capacity')}</div><strong className="text-on-surface">{concert.totalCapacity?.toLocaleString()} {t('concert.detail.people')}</strong></div>
                    </div>
                  </div>
                </div>
              )}

              {activeTab === 'artists' && (
                <div className="animate-in fade-in slide-in-from-bottom-2 duration-300">
                  <h3 className="font-sora text-2xl font-bold mb-6">{t('concert.detail.performers')}</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                    {concert.artists?.map((artist, i) => (
                      <Link to={`/artists/${artist.id}`} key={i} className="group bg-surface border border-outline-variant rounded-2xl p-6 hover:bg-surface-container hover:border-primary/50 transition-all block text-left">
                        <div className="w-16 h-16 rounded-full bg-gradient-to-br from-primary-container to-secondary-container text-on-primary-container flex items-center justify-center text-2xl font-bold mb-4 shadow-lg overflow-hidden">
                          {artist.avatar ? <img src={artist.avatar} alt={artist.name} className="w-full h-full object-cover" /> : <User className="w-1/2 h-1/2 text-white" />}
                        </div>
                        <h4 className="font-sora text-lg font-bold mb-2 group-hover:text-primary transition-colors">{artist.name}</h4>
                        <p className="text-on-surface-variant text-sm line-clamp-3 leading-relaxed">{artist.bio}</p>
                      </Link>
                    ))}
                  </div>
                </div>
              )}

              {activeTab === 'tickets' && (
                <div className="animate-in fade-in slide-in-from-bottom-2 duration-300">
                  <div className="mb-12">
                    <h3 className="font-sora text-2xl font-bold mb-2">{t('concert.detail.zoneMap')}</h3>
                    <p className="text-outline-variant text-sm mb-6">{t('concert.detail.selectZoneHint')}</p>
                    <SeatMap
                      ticketTypes={concert.ticketTypes}
                      selectedType={selectedType}
                      onSelectZone={handleSelectZone}
                      seatMapConfig={concert.seatMapConfig}
                    />
                  </div>

                  <div ref={ticketRef} className="scroll-mt-24">
                  <div className="flex justify-between items-center mb-6 border-b border-outline-variant pb-4">
                    <h3 className="font-sora text-2xl font-bold">{t('concert.detail.selectTicket')}</h3>
                    <div className="flex items-center gap-2 px-3 py-1 bg-success/10 text-success rounded-full text-xs font-bold uppercase tracking-wider border border-success/20">
                      <Wifi size={14} className="animate-pulse" /><span>{t('concert.detail.liveUpdate')}</span>
                    </div>
                  </div>
                  <div className="space-y-4">
                    {concert.ticketTypes?.map(tt => {
                      const status = getTicketStatus(tt);
                      const isAvailable = status === 'ON_SALE';
                      const isSelected = selectedType === tt.id;
                      return (
                        <div key={tt.id}
                          className={`relative flex flex-col sm:flex-row bg-surface border rounded-2xl overflow-hidden transition-all duration-300 cursor-pointer
                            ${isSelected ? 'border-primary shadow-[0_0_20px_rgba(157,0,255,0.15)] bg-surface-container-highest' : 'border-outline-variant hover:border-outline-variant'} 
                            ${!isAvailable ? 'opacity-50 grayscale cursor-not-allowed' : 'hover:-translate-y-0.5'}`}
                          onClick={() => isAvailable && handleSelectZone(tt.id)}>
                          <div className="w-full sm:w-3 h-2 sm:h-auto shrink-0" style={{ background: getTicketColor(tt) }} />
                          <div className="p-5 flex-1 flex flex-col justify-center">
                            <div className="font-sora text-lg font-bold text-on-surface mb-1">{tt.name}</div>
                            <div className="flex gap-4 text-xs font-medium uppercase tracking-wider">
                              <span className="text-outline-variant">{t('concert.detail.maxTickets', { max: tt.maxPerUser })}</span>
                              <span className={status === 'ON_SALE' ? 'text-success' : 'text-error'}>
                                {status === 'ON_SALE' ? t('concert.detail.available', { count: tt.remainingQuantity.toLocaleString() }) : 
                                 status === 'SOLD_OUT' ? t('concert.detail.soldOut') :
                                 status === 'NOT_OPEN' ? 'CHƯA MỞ BÁN' : 'ĐÃ ĐÓNG'}
                              </span>
                            </div>
                            {tt.benefits && (
                              <div className="mt-2 text-xs text-on-surface-variant leading-relaxed">
                                {tt.benefits}
                              </div>
                            )}
                          </div>
                          <div className="p-5 sm:border-l border-outline-variant flex flex-row sm:flex-col items-center justify-between sm:justify-center bg-surface-container min-w-[160px]">
                            <div className="font-sora text-xl font-bold text-primary-fixed-dim">{formatCurrency(tt.price)}</div>
                            {isSelected && isAvailable && <div className="mt-0 sm:mt-2 w-6 h-6 bg-primary text-on-primary rounded-full flex items-center justify-center shadow-md">✓</div>}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Right Sidebar - Purchase Card */}
          <div className="col-span-1 lg:sticky lg:top-24 mt-8 lg:mt-0">
            <div className="bg-surface/90 backdrop-blur-xl border border-outline-variant rounded-[24px] p-6 shadow-2xl">
              <h4 className="font-sora text-xl font-bold mb-6 pb-4 border-b border-outline-variant">{t('concert.detail.bookTicket')}</h4>

              {!isSaleOpen && countdown && !countdown.expired && now < saleStartDate && (
                <div className="bg-error-container/10 border border-error/20 p-4 rounded-xl flex flex-col items-center gap-3 mb-6">
                  <div className="flex items-center gap-2 text-error font-semibold"><AlertCircle size={18} /><span>{t('concert.detail.willOpenSoon')}</span></div>
                  <div className="flex gap-2">
                    <div className="w-14 h-14 bg-surface-container rounded-lg flex flex-col items-center justify-center border border-outline-variant"><span className="text-lg font-bold text-on-surface">{countdown.days}</span><span className="text-[10px] text-outline-variant uppercase">{t('concert.detail.days')}</span></div>
                    <span className="text-2xl font-bold text-outline-variant self-center">:</span>
                    <div className="w-14 h-14 bg-surface-container rounded-lg flex flex-col items-center justify-center border border-outline-variant"><span className="text-lg font-bold text-on-surface">{countdown.hours}</span><span className="text-[10px] text-outline-variant uppercase">{t('concert.detail.hours')}</span></div>
                    <span className="text-2xl font-bold text-outline-variant self-center">:</span>
                    <div className="w-14 h-14 bg-surface-container rounded-lg flex flex-col items-center justify-center border border-outline-variant"><span className="text-lg font-bold text-on-surface">{countdown.minutes}</span><span className="text-[10px] text-outline-variant uppercase">{t('concert.detail.minutes')}</span></div>
                    <span className="text-2xl font-bold text-outline-variant self-center">:</span>
                    <div className="w-14 h-14 bg-surface-container rounded-lg flex flex-col items-center justify-center border border-outline-variant text-secondary"><span className="text-lg font-bold">{countdown.seconds}</span><span className="text-[10px] uppercase opacity-70">{t('concert.detail.seconds')}</span></div>
                  </div>
                </div>
              )}

              {!isSaleOpen && (isConcertEnded || isSaleEnded) && (
                <div className="py-12 flex flex-col items-center justify-center text-outline-variant border-2 border-dashed border-outline-variant rounded-xl bg-surface-container/50">
                  <Ticket size={48} className="mb-4 opacity-50" />
                  <p className="text-sm text-center px-4 font-bold uppercase tracking-wider">{isConcertEnded ? 'Sự kiện đã kết thúc' : 'Đã đóng bán vé'}</p>
                </div>
              )}

              {isSaleOpen && selectedTicket ? (
                <>
                  <div className="bg-surface-container p-4 rounded-xl border border-outline-variant mb-6 flex gap-3 items-center">
                    <div className="w-3 h-10 rounded-full" style={{ background: getTicketColor(selectedTicket) }} />
                    <div>
                      <div className="font-sora font-bold text-on-surface">{selectedTicket.name}</div>
                      <div className="text-sm font-medium text-primary-fixed-dim">{formatCurrency(selectedTicket.price)} / vé</div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between mb-6">
                    <span className="font-semibold text-on-surface-variant">{t('concert.detail.quantity')}</span>
                    <div className="flex items-center gap-4 bg-surface-container border border-outline-variant rounded-full p-1">
                      <button className="w-8 h-8 flex items-center justify-center rounded-full text-on-surface hover:bg-surface-container transition-colors disabled:opacity-30" onClick={() => setQuantity(q => Math.max(1, q - 1))} disabled={quantity <= 1}><Minus size={16} /></button>
                      <span className="font-bold text-lg w-4 text-center">{quantity}</span>
                      <button className="w-8 h-8 flex items-center justify-center rounded-full text-on-surface hover:bg-surface-container transition-colors disabled:opacity-30" onClick={() => setQuantity(q => Math.min(maxQty, q + 1))} disabled={quantity >= maxQty}><Plus size={16} /></button>
                    </div>
                  </div>

                  <div className="h-px bg-[#2C2C31] mb-6" />

                  <div className="flex justify-between items-end mb-8">
                    <span className="font-medium text-on-surface-variant">{t('concert.detail.totalPayment')}</span>
                    <strong className="font-sora text-2xl text-secondary">{formatCurrency(selectedTicket.price * quantity)}</strong>
                  </div>

                  <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
                    <Button fullWidth size="lg" variant="outline" loading={addingToCart} onClick={handleAddToCart} disabled={maxQty === 0} className="min-h-[56px] justify-center shadow-[0_0_20px_rgba(157,0,255,0.1)] whitespace-nowrap">
                      <ShoppingCart size={20} className="mr-2" /> {t('concert.addCart')}
                    </Button>
                    <Button fullWidth size="lg" loading={buyingNow} onClick={handleBuy} id="buy-ticket-btn" disabled={maxQty === 0} className="min-h-[56px] justify-center shadow-[0_0_20px_rgba(157,0,255,0.3)] whitespace-nowrap">
                      <Ticket size={20} className="mr-2" /> {t('concert.buyTicket')}
                    </Button>
                  </div>
                  {maxQty === 0 && alreadyInCart > 0 && (
                    <p className="text-center text-xs text-error mt-4 font-medium tracking-wider">
                      Bạn đã đạt giới hạn mua vé cho loại này.
                    </p>
                  )}
                  <p className="text-center text-xs text-outline-variant mt-4 font-medium uppercase tracking-wider">{t('concert.detail.noRefundWarning')}</p>
                </>
              ) : (
                isSaleOpen && !selectedTicket && (
                  <div className="py-12 flex flex-col items-center justify-center text-outline-variant border-2 border-dashed border-outline-variant rounded-xl bg-surface-container/50">
                    <Ticket size={48} className="mb-4 opacity-50" />
                    <p className="text-sm text-center px-4 font-medium">{t('concert.detail.selectTicketPrompt')}</p>
                  </div>
                )
              )}
            </div>
          </div>

        </div>
      </div>
    </div>
  );
}
