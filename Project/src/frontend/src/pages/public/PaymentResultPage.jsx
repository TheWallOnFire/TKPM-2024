import { useLocation, Link } from 'react-router-dom';
import Button from '../../components/Button/Button';
import { CheckCircle, XCircle, Ticket, Home } from 'lucide-react';
import { formatCurrency } from '../../utils/formatCurrency';
import { useEffect, useState, useRef } from 'react';
import { useLanguage } from '../../contexts/LanguageContext';

function Confetti() {
  const [pieces] = useState(() =>
    Array.from({ length: 50 }, (_, i) => ({
      id: i,
      left: `${Math.random() * 100}%`,
      delay: `${Math.random() * 3}s`,
      duration: `${2 + Math.random() * 3}s`,
      color: ['#ec4899','#f59e0b','#06b6d4','#10b981','#8b5cf6','#ffffff'][Math.floor(Math.random() * 6)],
      size: 6 + Math.random() * 8,
    }))
  );
  return (
    <div className="fixed inset-0 pointer-events-none z-50 overflow-hidden">
      {pieces.map(p => (
        <div key={p.id} className="absolute top-[-10%] opacity-0 rounded-sm animate-confetti"
          style={{ left:p.left, animationDelay:p.delay, animationDuration:p.duration,
            backgroundColor:p.color, width:p.size, height:p.size }} />
      ))}
    </div>
  );
}

export default function PaymentResultPage() {
  const { t } = useLanguage();
  const location = useLocation();
  const [data, setData] = useState(location.state || {});
  const [isSuccess, setIsSuccess] = useState(data.status === 'success');
  const [loading, setLoading] = useState(false);
  const validationAttempted = useRef(false);

  useEffect(() => {
    const handleReturn = async () => {
      const searchParams = new URLSearchParams(location.search);
      if (searchParams.toString().length > 0 && !validationAttempted.current) {
        validationAttempted.current = true;
        setLoading(true);
        try {
          const payload = {};
          for (const [key, value] of searchParams.entries()) {
            payload[key] = value;
          }

          // Import orderService dynamically or ensure it's available
          const { default: orderService } = await import('../../services/orderService');
          
          const result = await orderService.validateReturn(payload);
          if (result.success) {
            setData({ status: 'success', message: 'Giao dịch thành công', totalAmount: result.order.totalAmount });
            setIsSuccess(true);
          } else {
            setData({ status: 'failed', message: 'Giao dịch thất bại hoặc đã bị huỷ.' });
            setIsSuccess(false);
          }
        } catch (err) {
          setData({ 
            status: 'failed', 
            message: err.response?.data?.error || 'Xác thực giao dịch thất bại. Nếu bạn đã thanh toán, vui lòng chờ hệ thống cập nhật.' 
          });
          setIsSuccess(false);
        } finally {
          setLoading(false);
        }
      }
    };

    handleReturn();
  }, [location.search]);

  if (loading) {
    return <div className="min-h-screen pt-32 flex justify-center"><div className="w-10 h-10 border-4 border-primary border-t-transparent rounded-full animate-spin" /></div>;
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-background">
      {isSuccess && <Confetti />}
      <div className="relative w-full max-w-md bg-surface/90 backdrop-blur-xl border border-outline-variant rounded-[24px] p-8 md:p-10 text-center shadow-2xl overflow-hidden">
        
        {/* Glow behind card */}
        <div className={`absolute top-0 left-1/2 -translate-x-1/2 w-[200px] h-[200px] rounded-full blur-[80px] pointer-events-none -z-10 opacity-30 ${isSuccess ? 'bg-success' : 'bg-error'}`} />

        <div className={`w-24 h-24 mx-auto rounded-full flex items-center justify-center mb-6 shadow-xl ${isSuccess ? 'bg-success/20 text-success border-4 border-success/30' : 'bg-error-container text-on-error-container text-error border-4 border-error'}`}>
          {isSuccess ? <CheckCircle size={56} /> : <XCircle size={56} />}
        </div>
        
        <h2 className="font-sora text-2xl font-extrabold mb-3 text-on-surface">
          {isSuccess ? t('payment.successTitle') : t('payment.failedTitle')}
        </h2>
        
        <p className="text-sm font-medium text-on-surface-variant leading-relaxed mb-6 px-4">
          {isSuccess
            ? 'Thanh toán thành công! Hệ thống đang tiến hành xuất vé tự động. Vui lòng kiểm tra Lịch sử giao dịch hoặc Vé của tôi sau ít phút.'
            : data.message || t('payment.defaultError')}
        </p>
        
        {isSuccess && data.totalAmount && (
          <div className="bg-surface-container border border-outline-variant rounded-xl p-4 mb-8">
            <span className="text-xs font-semibold text-outline-variant uppercase tracking-wider block mb-1">{t('checkout.totalAmount')}</span>
            <span className="font-sora text-2xl font-bold text-primary-fixed-dim">{formatCurrency(data.totalAmount)}</span>
          </div>
        )}
        
        <div className="flex flex-col gap-3">
          {isSuccess && (
            <div className="flex gap-3">
              <Link to="/history" className="flex-1">
                <Button fullWidth size="lg" className="shadow-lg">
                  <Ticket size={18} className="mr-2" /> Lịch sử GD
                </Button>
              </Link>
              <Link to="/my-tickets" className="flex-1">
                <Button variant="outline" fullWidth size="lg" className="shadow-lg">
                  Vé của tôi
                </Button>
              </Link>
            </div>
          )}
          <Link to="/">
            <Button variant={isSuccess ? "ghost" : "primary"} fullWidth size="lg">
              <Home size={18} className="mr-2" /> {t('payment.home')}
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
}
