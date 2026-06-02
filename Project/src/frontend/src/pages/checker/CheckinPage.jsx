import { useState } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { QrCode, Search, CheckCircle, XCircle } from 'lucide-react';
import Button from '../../components/Button/Button';
import Input from '../../components/Input/Input';
import toast from 'react-hot-toast';

export default function CheckinPage() {
  const { user } = useAuth();
  const [ticketCode, setTicketCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [lastScanned, setLastScanned] = useState(null);

  const handleScan = (e) => {
    e.preventDefault();
    if (!ticketCode.trim()) return;
    
    setLoading(true);
    // Simulate API call to check-in
    setTimeout(() => {
      const code = ticketCode.toUpperCase();
      const isSuccess = code.length > 5 && !code.includes('INVALID');
      
      const scannedData = {
        code,
        time: new Date().toLocaleTimeString(),
        status: isSuccess ? 'SUCCESS' : 'FAILED',
        message: isSuccess ? 'Check-in thành công!' : 'Vé không hợp lệ hoặc đã sử dụng.',
        details: isSuccess ? {
          holder: 'Nguyễn Văn A',
          seat: 'Khu VIP - Hàng 3',
          type: 'VIP'
        } : null
      };

      setLastScanned(scannedData);
      setTicketCode('');
      setLoading(false);

      if (isSuccess) {
        toast.success(scannedData.message);
      } else {
        toast.error(scannedData.message);
      }
    }, 600);
  };

  return (
    <div className="max-w-[800px] mx-auto p-4 sm:p-8 animate-in fade-in slide-in-from-bottom-4 duration-500 min-h-[80vh] flex flex-col justify-center">
      <div className="bg-surface/80 backdrop-blur-[20px] border border-outline-variant rounded-3xl p-6 sm:p-10 shadow-2xl relative overflow-hidden">
        <div className="absolute -top-40 -right-40 w-80 h-80 bg-secondary/10 rounded-full blur-[80px] pointer-events-none" />
        <div className="absolute -bottom-40 -left-40 w-80 h-80 bg-primary-container text-on-primary-container border-primary rounded-full blur-[80px] pointer-events-none" />

        <div className="text-center mb-8 relative z-10">
          <div className="w-16 h-16 mx-auto bg-gradient-to-br from-secondary-container to-secondary flex items-center justify-center rounded-2xl text-white mb-4 shadow-[0_0_20px_rgba(236,72,153,0.3)]">
            <QrCode size={32} />
          </div>
          <h1 className="font-sora text-3xl font-bold text-on-surface">Cổng Check-in</h1>
          <p className="text-on-surface-variant mt-2">
            Nhân sự: <span className="font-bold text-secondary">{user?.name}</span>
          </p>
        </div>

        <form onSubmit={handleScan} className="max-w-[400px] mx-auto space-y-4 relative z-10">
          <Input 
            label="Mã vé / QR Data" 
            placeholder="Nhập hoặc quét mã vé..." 
            value={ticketCode}
            onChange={(e) => setTicketCode(e.target.value)}
            icon={Search}
            autoFocus
          />
          <Button 
            type="submit" 
            fullWidth 
            loading={loading} 
            disabled={!ticketCode.trim()}
            className="bg-gradient-to-r from-secondary-container to-secondary hover:shadow-[0_4px_15px_rgba(236,72,153,0.3)]"
          >
            Kiểm tra vé
          </Button>
        </form>

        {lastScanned && (
          <div className="mt-10 pt-8 border-t border-outline-variant max-w-[500px] mx-auto relative z-10">
            <div className={`p-6 rounded-2xl border ${
              lastScanned.status === 'SUCCESS' 
                ? 'bg-success/5 border-success/20' 
                : 'bg-error/5 border-error/20'
            }`}>
              <div className="flex items-start gap-4">
                <div className={`p-3 rounded-full ${
                  lastScanned.status === 'SUCCESS' ? 'bg-success/20 text-success' : 'bg-error-container text-on-error-container text-error'
                }`}>
                  {lastScanned.status === 'SUCCESS' ? <CheckCircle size={28} /> : <XCircle size={28} />}
                </div>
                <div className="flex-1">
                  <h3 className={`font-sora text-xl font-bold mb-1 ${
                    lastScanned.status === 'SUCCESS' ? 'text-success' : 'text-error'
                  }`}>
                    {lastScanned.message}
                  </h3>
                  <div className="text-sm text-on-surface-variant space-y-1 mt-3">
                    <p>Mã vé: <span className="font-mono text-on-surface">{lastScanned.code}</span></p>
                    <p>Thời gian: <span className="font-mono text-on-surface">{lastScanned.time}</span></p>
                    
                    {lastScanned.details && (
                      <div className="mt-3 pt-3 border-t border-outline-variant/50 space-y-1">
                        <p>Khách hàng: <span className="font-bold text-on-surface">{lastScanned.details.holder}</span></p>
                        <p>Hạng vé: <span className="font-bold text-primary">{lastScanned.details.type}</span></p>
                        <p>Vị trí: <span className="font-bold text-on-surface">{lastScanned.details.seat}</span></p>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
