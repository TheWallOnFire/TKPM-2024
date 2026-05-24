import { useState, useEffect, useRef } from 'react';
import ticketService from '../../services/ticketService';
import { LoadingSpinner } from '../../components/LoadingSpinner/LoadingSpinner';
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

export default function MyTicketsPage() {
  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState(null);

  useEffect(() => {
    ticketService.getMyTickets()
      .then(setTickets)
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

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
    <div className="min-h-screen bg-[#050505] pt-24 pb-20">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-[64px]">
        <div className="flex items-end justify-between mb-10 pb-6 border-b border-[#2C2C31]">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-primary/20 text-primary flex items-center justify-center border border-primary/30">
              <Ticket size={24} />
            </div>
            <div>
              <h2 className="font-sora text-3xl font-extrabold text-on-surface">Vé của tôi</h2>
              <p className="text-sm font-semibold text-outline-variant tracking-wider uppercase mt-1">Đã mua {tickets.length} vé</p>
            </div>
          </div>
        </div>

        {tickets.length === 0 ? (
          <div className="py-20 flex flex-col items-center justify-center border-2 border-dashed border-[#2C2C31] rounded-2xl bg-[#121214] max-w-lg mx-auto">
            <div className="w-20 h-20 bg-surface-container rounded-full flex items-center justify-center text-outline-variant mb-6">
              <QrCode size={32} />
            </div>
            <h3 className="font-sora text-xl font-bold mb-2">Chưa có vé nào</h3>
            <p className="text-on-surface-variant mb-8 text-center px-6">Bạn chưa sở hữu bất kỳ vé concert nào. Khám phá các sự kiện và đặt vé ngay!</p>
            <a href="/" className="px-6 py-3 bg-white text-black font-bold rounded-full hover:bg-gray-200 transition-colors">Khám phá concert</a>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-8">
            {tickets.map(ticket => {
              const isSelected = selected === ticket.id;
              return (
                <div key={ticket.id} 
                  className={`flex flex-col bg-[#121214] rounded-2xl cursor-pointer transition-all duration-500 overflow-hidden shadow-lg border border-[#2C2C31] hover:border-primary/50 group ${isSelected ? 'scale-105 z-10 shadow-[0_20px_40px_rgba(157,0,255,0.2)]' : 'hover:-translate-y-1'}`} 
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
                      <div className="flex items-center gap-2 text-xs font-medium text-on-surface-variant bg-[#1A1A1E] border border-[#2C2C31] p-2 rounded-lg">
                        <Calendar size={14} className="text-primary"/> <span>{formatDate(ticket.concertDate)}</span>
                      </div>
                      <div className="flex items-center gap-2 text-xs font-medium text-on-surface-variant bg-[#1A1A1E] border border-[#2C2C31] p-2 rounded-lg">
                        <Clock size={14} className="text-secondary"/> <span>{formatTime(ticket.concertDate)}</span>
                      </div>
                      <div className="flex items-center gap-2 text-xs font-medium text-on-surface-variant bg-[#1A1A1E] border border-[#2C2C31] p-2 rounded-lg">
                        <MapPin size={14} className="text-tertiary shrink-0"/> <span className="truncate">{ticket.venue}</span>
                      </div>
                    </div>
                    
                    <div className="mt-4 p-3 border border-white/10 rounded-xl bg-white/5 backdrop-blur-sm text-center">
                      <div className="text-[10px] uppercase font-bold text-outline-variant mb-1 tracking-widest">Khu vực / Ghế</div>
                      <div className="font-sora text-lg font-extrabold text-white" style={{ color: ticket.color }}>{ticket.seatInfo}</div>
                    </div>
                  </div>
                  
                  {/* Ticket Divider */}
                  <div className="relative h-6 flex items-center bg-[#121214]">
                    <div className="absolute -left-3 w-6 h-6 rounded-full bg-[#050505] border-r border-[#2C2C31]" />
                    <div className="w-full border-t-2 border-dashed border-[#2C2C31] mx-4 opacity-50" />
                    <div className="absolute -right-3 w-6 h-6 rounded-full bg-[#050505] border-l border-[#2C2C31]" />
                  </div>
                  
                  {/* Ticket Bottom (QR) */}
                  <div className="p-6 bg-[#121214] flex flex-col items-center justify-center text-center">
                    <div className={`transition-all duration-500 bg-white p-2 rounded-2xl shadow-inner ${isSelected ? 'scale-110 mb-6' : 'scale-100 mb-4'}`}>
                      <TicketQR data={ticket.qrData} size={isSelected ? 180 : 120} />
                    </div>
                    <p className="text-xs text-outline-variant mb-4 font-medium italic">
                      {isSelected ? 'Nhấn để thu nhỏ' : 'Nhấn vào vé để phóng to mã QR'}
                    </p>
                    <button 
                      className="flex items-center justify-center gap-2 w-full py-2.5 rounded-xl bg-surface-container hover:bg-primary hover:text-on-primary transition-all text-sm font-bold text-on-surface border border-[#2C2C31]" 
                      onClick={(e) => { e.stopPropagation(); handleDownload(ticket); }}
                    >
                      <Download size={16} /> Tải mã QR về máy
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
