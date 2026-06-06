import { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import ticketService from '../../services/ticketService';
import { LoadingSpinner } from '../../components/LoadingSpinner/LoadingSpinner';
import { formatDate, formatTime } from '../../utils/formatDate';
import { QrCode, Download, Share2, MapPin, Calendar, Clock, Ticket, ArrowLeft, ShieldAlert } from 'lucide-react';
import QRCode from 'qrcode';
import html2canvas from 'html2canvas';
import toast from 'react-hot-toast';
import { useLanguage } from '../../contexts/LanguageContext';

export default function TicketDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { t } = useLanguage();
  const [ticket, setTicket] = useState(null);
  const [loading, setLoading] = useState(true);
  const ticketRef = useRef(null);
  const canvasRef = useRef(null);

  useEffect(() => {
    ticketService.getTicketById(id)
      .then(res => {
        setTicket(res.ticket);
      })
      .catch(err => {
        toast.error('Không tìm thấy vé');
        navigate('/my-tickets');
      })
      .finally(() => setLoading(false));
  }, [id, navigate]);

  useEffect(() => {
    if (canvasRef.current && ticket?.qrCode) {
      QRCode.toCanvas(canvasRef.current, ticket.qrCode, {
        width: 250,
        margin: 2,
        color: { dark: '#121214', light: '#ffffff' },
      });
    }
  }, [ticket]);

  const handleDownload = async () => {
    if (!ticketRef.current) return;
    try {
      const canvas = await html2canvas(ticketRef.current, { scale: 2, backgroundColor: null });
      const link = document.createElement('a');
      link.download = `ticket-${ticket.Order.Concert.title}-${ticket.TicketType.name}.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
      toast.success('Đã lưu ảnh vé thành công!');
    } catch (err) {
      toast.error('Lỗi khi lưu ảnh');
    }
  };

  const handleShare = async () => {
    try {
      if (navigator.share) {
        await navigator.share({
          title: `Vé: ${ticket.Order.Concert.title}`,
          text: `Đây là vé ${ticket.TicketType.name} của sự kiện ${ticket.Order.Concert.title}. Vui lòng không chia sẻ mã QR cho người lạ!`,
          url: window.location.href,
        });
      } else {
        await navigator.clipboard.writeText(window.location.href);
        toast.success('Đã sao chép liên kết vé!');
      }
    } catch (err) {
      if (err.name !== 'AbortError') {
        toast.error('Không thể chia sẻ');
      }
    }
  };

  if (loading) return <div className="min-h-screen flex items-center justify-center"><LoadingSpinner text="Đang tải chi tiết vé..." /></div>;
  if (!ticket) return null;

  const isExpired = ticket.Order.Concert.eventDate && new Date(ticket.Order.Concert.eventDate) < new Date();
  const color = '#06b6d4'; // default color or based on ticket type

  return (
    <div className="min-h-screen bg-background pt-24 pb-20 px-4">
      <div className="max-w-md mx-auto">
        <button 
          onClick={() => navigate('/my-tickets')}
          className="flex items-center text-on-surface-variant hover:text-primary mb-6 transition-colors font-medium"
        >
          <ArrowLeft size={20} className="mr-2" />
          Quay lại danh sách vé
        </button>

        {/* Ticket Container */}
        <div 
          id="ticket-view" 
          ref={ticketRef}
          className="bg-surface border border-outline-variant rounded-2xl shadow-2xl relative overflow-hidden mb-6"
        >
          <div className="absolute top-0 left-0 w-full h-1.5" style={{ background: color }} />
          
          <div className="p-6 text-center border-b border-outline-variant bg-gradient-to-b from-[#1A1A1E] to-surface">
            <h2 className="font-sora text-xl font-extrabold text-on-surface mb-2">{ticket.Order.Concert.title}</h2>
            <div className="inline-block px-4 py-1 rounded-full text-sm font-bold text-white shadow-sm" style={{ background: color }}>
              {ticket.TicketType.name}
            </div>
          </div>

          <div className="p-6">
            <div className="space-y-4 mb-6">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-primary/10 rounded-lg text-primary"><Calendar size={20} /></div>
                <div>
                  <p className="text-xs text-outline-variant uppercase font-semibold">Thời gian</p>
                  <p className="font-bold text-on-surface">{formatDate(ticket.Order.Concert.eventDate)}</p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <div className="p-2 bg-tertiary/10 rounded-lg text-tertiary"><MapPin size={20} /></div>
                <div>
                  <p className="text-xs text-outline-variant uppercase font-semibold">Địa điểm</p>
                  <p className="font-bold text-on-surface">{ticket.Order.Concert.venue || 'Đang cập nhật'}</p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <div className="p-2 bg-secondary/10 rounded-lg text-secondary"><Ticket size={20} /></div>
                <div>
                  <p className="text-xs text-outline-variant uppercase font-semibold">Khu vực / Chỗ ngồi</p>
                  <p className="font-bold text-on-surface">{ticket.TicketType.zoneId || 'General'}</p>
                </div>
              </div>
            </div>

            <div className="relative border-t-2 border-dashed border-outline-variant pt-6 flex flex-col items-center">
              <div className="absolute -top-3 -left-9 w-6 h-6 rounded-full bg-background border-r border-outline-variant" />
              <div className="absolute -top-3 -right-9 w-6 h-6 rounded-full bg-background border-l border-outline-variant" />
              
              {ticket.status === 'SUCCESS' || ticket.status === 'UNUSED' && !isExpired ? (
                <>
                  <div className="bg-white p-3 rounded-2xl shadow-inner mb-3">
                    <canvas ref={canvasRef} />
                  </div>
                  <p className="text-xs text-outline-variant font-mono">{ticket.qrCode.substring(0, 8)}...{ticket.qrCode.substring(ticket.qrCode.length - 8)}</p>
                </>
              ) : (
                <div className="py-10 flex flex-col items-center opacity-50">
                  <QrCode size={64} className="mb-4" />
                  <span className="text-lg font-bold text-error">
                    {ticket.status === 'USED' ? 'Đã sử dụng' : isExpired ? 'Đã hết hạn' : 'Đã hủy'}
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Warning & Actions */}
        <div className="bg-error-container/20 border border-error/30 rounded-xl p-4 mb-6 flex items-start gap-3">
          <ShieldAlert className="text-error shrink-0 mt-0.5" size={20} />
          <p className="text-sm text-on-surface">
            <strong className="text-error">Bảo mật vé:</strong> Bất kỳ ai có mã QR này đều có thể check-in. Chỉ chia sẻ vé cho người bạn tin tưởng.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <button 
            onClick={handleDownload}
            disabled={ticket.status !== 'SUCCESS' && ticket.status !== 'UNUSED'}
            className="flex items-center justify-center gap-2 py-3 rounded-xl bg-surface-container hover:bg-primary/20 transition-all font-bold text-primary border border-primary/30 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Download size={20} /> Lưu hình ảnh
          </button>
          <button 
            onClick={handleShare}
            className="flex items-center justify-center gap-2 py-3 rounded-xl bg-primary hover:bg-primary-hover text-on-primary transition-all font-bold shadow-lg"
          >
            <Share2 size={20} /> Chia sẻ vé
          </button>
        </div>

      </div>
    </div>
  );
}
