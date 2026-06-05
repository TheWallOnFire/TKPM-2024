import { useState, useEffect, useRef } from 'react';
import ticketService from '../../services/ticketService';
import { LoadingSpinner } from '../../components/LoadingSpinner/LoadingSpinner';
import Pagination from '../../components/Pagination/Pagination';
import { formatDate, formatTime } from '../../utils/formatDate';
import { QrCode, Download, MapPin, Calendar, Clock, Ticket } from 'lucide-react';
import QRCode from 'qrcode';

function TicketQR({ data, size = 180 }) {
  const canvasRef = useRef(null);
  useEffect(() => {
    if (canvasRef.current && data) {
      QRCode.toCanvas(canvasRef.current, data, {
        width: size, margin: 2,
        color: { dark: '#121214', light: '#ffffff' },
      });
    }
  }, [data, size]);
  return <canvas ref={canvasRef} className="rounded-xl mx-auto shadow-md" />;
}

import { useLanguage } from '../../contexts/LanguageContext';

const PAGE_SIZE = 8;

export default function MyTicketsPage() {
  const { t } = useLanguage();
  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState(null);
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ total: 0, page: 1, limit: PAGE_SIZE, totalPages: 1 });

  useEffect(() => {
    setLoading(true);
    setSelected(null);
    ticketService.getMyTicketsPage({ page, limit: PAGE_SIZE })
      .then(res => {
        setTickets(res.tickets);
        setPagination(res.pagination);
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [page]);

  const handleDownload = (ticket) => {
    const canvas = document.createElement('canvas');
    QRCode.toCanvas(canvas, ticket.qrData, { width: 400, margin: 2 }, () => {
      const link = document.createElement('a');
      link.download = `ticket-${ticket.id}.png`;
      link.href = canvas.toDataURL();
      link.click();
    });
  };

  if (loading) return <div className="min-h-screen flex items-center justify-center"><LoadingSpinner text="Đang tải vé..." /></div>;

  return (
    <div className="min-h-screen bg-background pt-24 pb-20">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-[64px]">
        <div className="flex items-end justify-between mb-10 pb-6 border-b border-outline-variant">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-primary-container text-on-primary-container border-primary text-primary flex items-center justify-center border border-primary">
              <Ticket size={24} />
            </div>
            <div>
              <h2 className="font-sora text-3xl font-extrabold text-on-surface">{t('ticket.myTickets')}</h2>
              <p className="text-sm font-semibold text-outline-variant tracking-wider uppercase mt-1">
                {t('ticket.boughtCount').replace('{count}', pagination.total)}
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
              Hệ thống của chúng tôi xuất vé hoàn toàn tự động. Nếu bạn vừa thanh toán thành công nhưng chưa thấy vé ở đây, xin vui lòng đợi thêm ít phút và tải lại trang.
            </p>
          </div>
        </div>

        {tickets.length === 0 ? (
          <div className="py-20 flex flex-col items-center justify-center border-2 border-dashed border-outline-variant rounded-2xl bg-surface max-w-lg mx-auto">
            <div className="w-20 h-20 bg-surface-container rounded-full flex items-center justify-center text-outline-variant mb-6">
              <QrCode size={32} />
            </div>
            <h3 className="font-sora text-xl font-bold mb-2">{t('ticket.emptyTitle')}</h3>
            <p className="text-on-surface-variant mb-8 text-center px-6">{t('ticket.emptyDesc')}</p>
            <a href="/" className="px-6 py-3 bg-white text-black font-bold rounded-full hover:bg-gray-200 transition-colors">{t('ticket.explore')}</a>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-8">
            {tickets.map(ticket => {
              const isSelected = selected === ticket.id;
              return (
                <div key={ticket.id} 
                  className={`flex flex-col bg-surface rounded-2xl cursor-pointer transition-all duration-500 overflow-hidden shadow-lg border border-outline-variant hover:border-primary/50 group ${isSelected ? 'scale-105 z-10 shadow-[0_20px_40px_rgba(157,0,255,0.2)]' : 'hover:-translate-y-1'}`} 
                  onClick={() => setSelected(isSelected ? null : ticket.id)}
                >
                  {/* Ticket Top */}
                  <div className="p-6 relative overflow-hidden bg-gradient-to-b from-[#1A1A1E] to-[#121214]">
                    <div className="absolute top-0 left-0 w-full h-1" style={{ background: ticket.color }} />
                    <div className="inline-block px-3 py-1 rounded-full text-xs font-bold text-white mb-4 shadow-sm" style={{ background: ticket.color }}>
                      {ticket.ticketType}
                    </div>
                    <h4 className="font-sora text-lg font-bold text-on-surface mb-4 leading-tight group-hover:text-primary-fixed-dim transition-colors">{ticket.concertTitle}</h4>
                    
                    <div className="space-y-2 mb-4">
                      <div className="flex items-center gap-2 text-xs font-medium text-on-surface-variant bg-surface-container border border-outline-variant p-2 rounded-lg">
                        <Calendar size={14} className="text-primary"/> <span>{t('ticket.event')}: {formatDate(ticket.concertDate)}</span>
                      </div>
                      <div className="flex items-center gap-2 text-xs font-medium text-on-surface-variant bg-surface-container border border-outline-variant p-2 rounded-lg">
                        <MapPin size={14} className="text-tertiary shrink-0"/> <span className="truncate">{ticket.venue}</span>
                      </div>
                      {ticket.purchaseDate && (
                        <div className="flex items-center gap-2 text-xs font-medium text-on-surface-variant bg-surface-container border border-outline-variant p-2 rounded-lg">
                          <Clock size={14} className="text-secondary"/> <span>{t('ticket.bought')}: {formatDate(ticket.purchaseDate)}</span>
                        </div>
                      )}
                      <div className="flex items-center gap-2 text-xs font-medium text-on-surface-variant bg-surface-container border border-outline-variant p-2 rounded-lg">
                        <span className={`px-2 py-0.5 rounded-full font-bold uppercase tracking-wider text-[10px] ${
                          ticket.status === 'SUCCESS' ? 'bg-primary-container text-on-primary-container border-primary text-primary border border-primary' : 
                          ticket.status === 'PENDING' ? 'bg-secondary-container text-on-secondary-container text-secondary border border-secondary' : 
                          'bg-error-container text-on-error-container text-error border border-error'
                        }`}>
                          {ticket.status === 'SUCCESS' ? t('ticket.statusPaid') : ticket.status === 'PENDING' ? t('ticket.statusPending') : t('ticket.statusCancelled')}
                        </span>
                      </div>
                    </div>
                    
                    <div className="mt-4 p-3 border border-outline-variant rounded-xl bg-surface-container-high backdrop-blur-sm text-center">
                      <div className="text-[10px] uppercase font-bold text-outline-variant mb-1 tracking-widest">{t('ticket.seatInfo')}</div>
                      <div className="font-sora text-lg font-extrabold text-white" style={{ color: ticket.color }}>{ticket.seatInfo}</div>
                    </div>
                  </div>
                  
                  {/* Ticket Divider */}
                  <div className="relative h-6 flex items-center bg-surface">
                    <div className="absolute -left-3 w-6 h-6 rounded-full bg-background border-r border-outline-variant" />
                    <div className="w-full border-t-2 border-dashed border-outline-variant mx-4 opacity-50" />
                    <div className="absolute -right-3 w-6 h-6 rounded-full bg-background border-l border-outline-variant" />
                  </div>
                  
                  {/* Ticket Bottom (QR) */}
                  <div className="p-6 bg-surface flex flex-col items-center justify-center text-center">
                    {ticket.status === 'SUCCESS' && (!ticket.expiryDate || new Date(ticket.expiryDate) > new Date()) ? (
                      <>
                        <div className={`transition-all duration-500 bg-white p-2 rounded-2xl shadow-inner ${isSelected ? 'scale-110 mb-6' : 'scale-100 mb-4'}`}>
                          <TicketQR data={ticket.qrData} size={isSelected ? 180 : 120} />
                        </div>
                        <p className="text-xs text-outline-variant mb-4 font-medium italic">
                          {isSelected ? t('ticket.clickToMinimize') : t('ticket.clickToZoom')}
                        </p>
                        <button 
                          className="flex items-center justify-center gap-2 w-full py-2.5 rounded-xl bg-surface-container hover:bg-primary hover:text-on-primary transition-all text-sm font-bold text-on-surface border border-outline-variant" 
                          onClick={(e) => { e.stopPropagation(); handleDownload(ticket); }}
                        >
                          <Download size={16} /> {t('ticket.downloadQr')}
                        </button>
                      </>
                    ) : (
                      <div className="py-8 flex flex-col items-center opacity-50">
                        <QrCode size={48} className="mb-2" />
                        <span className="text-sm font-bold">
                          {ticket.status === 'PENDING' ? t('ticket.notPaid') : ticket.status === 'CANCEL' ? t('ticket.statusCancelled') : t('ticket.expired')}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {!loading && tickets.length > 0 && (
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
