import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import ticketService from '../../services/ticketService';
import { LoadingSpinner } from '../../components/LoadingSpinner/LoadingSpinner';
import { formatDate } from '../../utils/formatDate';
import { QrCode, MapPin, Calendar, Clock, Ticket, ChevronDown, ChevronUp } from 'lucide-react';
import { useLanguage } from '../../contexts/LanguageContext';

export default function MyTicketsPage() {
  const { t } = useLanguage();
  const navigate = useNavigate();
  const [groupedTickets, setGroupedTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [expandedGroups, setExpandedGroups] = useState({});
  const [generating, setGenerating] = useState(null);

  const fetchTickets = () => {
    setLoading(true);
    ticketService.getMyGroupedTickets()
      .then(groups => {
        setGroupedTickets(groups);
        if (groups.length > 0 && Object.keys(expandedGroups).length === 0) {
          const firstKey = `${groups[0].concertId}_${groups[0].ticketTypeId}`;
          setExpandedGroups({ [firstKey]: true });
        }
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchTickets();
  }, []);

  const handleGenerateTicket = async (concertId, ticketTypeId) => {
    const key = `${concertId}_${ticketTypeId}`;
    setGenerating(key);
    try {
      const result = await ticketService.generateTicket(concertId, ticketTypeId);
      if (result && result.ticket && result.ticket.id) {
        navigate(`/my-tickets/${result.ticket.id}`);
      } else {
        ticketService.getMyGroupedTickets().then(setGroupedTickets);
      }
    } catch (err) {
      alert(err.data?.error || err.message || 'Lỗi khi tạo vé');
    } finally {
      setGenerating(null);
    }
  };

  const toggleGroup = (groupId) => {
    setExpandedGroups(prev => ({
      ...prev,
      [groupId]: !prev[groupId]
    }));
  };

  if (loading) return <div className="min-h-screen flex items-center justify-center"><LoadingSpinner text="Đang tải vé..." /></div>;

  const totalTickets = groupedTickets.reduce((acc, group) => acc + group.tickets.length, 0);

  return (
    <div className="min-h-screen bg-background pt-24 pb-20">
      <div className="max-w-[1024px] mx-auto px-4 sm:px-6 lg:px-[64px]">
        <div className="flex items-end justify-between mb-8 pb-6 border-b border-outline-variant">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-primary-container text-on-primary-container border-primary text-primary flex items-center justify-center border border-primary">
              <Ticket size={24} />
            </div>
            <div>
              <h2 className="font-sora text-3xl font-extrabold text-on-surface">{t('ticket.myTickets')}</h2>
              <p className="text-sm font-semibold text-outline-variant tracking-wider uppercase mt-1">
                {t('ticket.boughtCount').replace('{count}', totalTickets)}
              </p>
            </div>
          </div>
        </div>

        <div className="mb-8 p-4 bg-primary-container/30 border border-primary/20 rounded-xl flex items-start gap-3">
          <div className="p-1.5 bg-primary/20 text-primary rounded-lg shrink-0 mt-0.5">
            <Clock size={16} />
          </div>
          <div>
            <p className="text-sm font-bold text-on-surface">Lưu ý về thời gian nhận vé</p>
            <p className="text-xs text-on-surface-variant mt-1">
              Hệ thống xuất vé tự động. Vui lòng bấm vào từng thẻ Loại Vé bên dưới để xem danh sách vé lẻ và lấy Mã QR Code check-in.
            </p>
          </div>
        </div>

        {groupedTickets.length === 0 ? (
          <div className="py-20 flex flex-col items-center justify-center border-2 border-dashed border-outline-variant rounded-2xl bg-surface max-w-lg mx-auto">
            <div className="w-20 h-20 bg-surface-container rounded-full flex items-center justify-center text-outline-variant mb-6">
              <QrCode size={32} />
            </div>
            <h3 className="font-sora text-xl font-bold mb-2">{t('ticket.emptyTitle')}</h3>
            <p className="text-on-surface-variant mb-8 text-center px-6">{t('ticket.emptyDesc')}</p>
            <button onClick={() => navigate('/concerts')} className="px-6 py-3 bg-white text-black font-bold rounded-full hover:bg-gray-200 transition-colors">{t('ticket.explore')}</button>
          </div>
        ) : (
          <div className="space-y-6">
            {groupedTickets.map(group => {
              const groupId = `${group.concertId}_${group.ticketTypeId}`;
              const isExpanded = !!expandedGroups[groupId];
              const isExpired = new Date(group.eventDate) < new Date();

              return (
                <div key={groupId} className="bg-surface border border-outline-variant rounded-2xl overflow-hidden shadow-sm transition-all hover:border-primary/50">
                  {/* Group Header */}
                  <div 
                    className="p-4 sm:p-6 cursor-pointer flex flex-col sm:flex-row gap-4 sm:items-center justify-between bg-gradient-to-r from-surface to-surface-container-low"
                    onClick={() => toggleGroup(groupId)}
                  >
                    <div className="flex gap-4 items-center">
                      <div className="hidden sm:block w-16 h-16 rounded-xl overflow-hidden shrink-0 border border-outline-variant">
                        {group.coverImage ? (
                          <img src={group.coverImage} alt={group.concertTitle} className="w-full h-full object-cover" />
                        ) : (
                          <div className="w-full h-full bg-surface-container flex items-center justify-center text-outline-variant"><Ticket size={24} /></div>
                        )}
                      </div>
                      <div>
                        <h3 className="font-sora text-lg font-bold text-on-surface line-clamp-1">{group.concertTitle}</h3>
                        <div className="flex items-center gap-2 mt-1">
                          <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-primary text-on-primary">
                            {group.ticketTypeName}
                          </span>
                          <span className="text-sm text-outline-variant font-medium">
                            Đã mua {group.totalPurchased || group.tickets.length} vé 
                            {group.availableToGenerate > 0 ? ` (Còn ${group.availableToGenerate} chưa tạo)` : ''}
                          </span>
                        </div>
                        <div className="flex items-center gap-3 mt-2 text-xs text-on-surface-variant">
                          <span className="flex items-center gap-1"><Calendar size={12}/> {formatDate(group.eventDate)}</span>
                          <span className="flex items-center gap-1"><MapPin size={12}/> {group.venue || 'N/A'}</span>
                        </div>
                      </div>
                    </div>
                    
                    <div className="flex items-center justify-between sm:justify-end gap-4 border-t border-outline-variant sm:border-0 pt-4 sm:pt-0 mt-2 sm:mt-0">
                      {isExpired && (
                        <span className="text-xs font-bold text-error bg-error/10 px-2 py-1 rounded-md">Đã qua sự kiện</span>
                      )}
                      
                      {!isExpired && group.availableToGenerate > 0 && (
                        <button 
                          onClick={(e) => { e.stopPropagation(); handleGenerateTicket(group.concertId, group.ticketTypeId); }}
                          disabled={generating === groupId}
                          className="px-4 py-2 bg-primary text-on-primary text-sm font-bold rounded-lg hover:bg-primary/90 disabled:opacity-50"
                        >
                          {generating === groupId ? 'Đang tạo...' : 'Tạo vé'}
                        </button>
                      )}

                      <div className="w-8 h-8 rounded-full bg-surface-container flex items-center justify-center text-on-surface">
                        {isExpanded ? <ChevronUp size={20} /> : <ChevronDown size={20} />}
                      </div>
                    </div>
                  </div>

                  {/* Expanded Tickets List */}
                  {isExpanded && (
                    <div className="border-t border-outline-variant bg-background/50 p-4 sm:p-6 grid gap-3 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
                      {group.tickets.map((ticket, index) => {
                        const isUsed = ticket.status === 'USED';
                        
                        return (
                          <div 
                            key={ticket.id}
                            onClick={() => navigate(`/my-tickets/${ticket.id}`)}
                            className={`flex items-center justify-between p-4 rounded-xl border cursor-pointer transition-all hover:-translate-y-1 ${
                              isUsed ? 'border-outline-variant bg-surface-container opacity-60' : 'border-primary/30 bg-surface hover:shadow-lg hover:border-primary'
                            }`}
                          >
                            <div className="flex items-center gap-3">
                              <div className={`p-2 rounded-lg ${isUsed ? 'bg-outline-variant/20 text-outline-variant' : 'bg-primary/10 text-primary'}`}>
                                <QrCode size={20} />
                              </div>
                              <div>
                                <p className="font-bold text-sm text-on-surface">Vé #{index + 1}</p>
                                <p className="text-xs text-on-surface-variant font-mono mt-0.5">{ticket.qrCode.substring(0, 8)}</p>
                              </div>
                            </div>
                            
                            <div>
                              <span className={`px-2 py-1 rounded-md text-[10px] font-bold uppercase ${
                                isUsed ? 'bg-surface-container-high text-outline-variant' : 
                                isExpired ? 'bg-error/10 text-error' : 
                                'bg-success/10 text-success'
                              }`}>
                                {isUsed ? 'Đã sử dụng' : isExpired ? 'Hết hạn' : 'Sẵn sàng'}
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
