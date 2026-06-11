import { useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ShieldCheck, ArrowLeft } from 'lucide-react';
import toast from 'react-hot-toast';
import { useLanguage } from '../../contexts/LanguageContext';

export default function ProcessPaymentPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const { t } = useLanguage();
  
  const paymentUrl = location.state?.paymentUrl;
  const orderId = location.state?.orderId;

  useEffect(() => {
    if (!paymentUrl) {
      toast.error('Không tìm thấy đường dẫn thanh toán!');
      navigate('/');
    }
  }, [paymentUrl, navigate]);

  if (!paymentUrl) return null;

  return (
    <div className="min-h-screen bg-background pt-24 pb-0 flex flex-col">
      <div className="max-w-5xl mx-auto w-full px-4 mb-4 flex items-center justify-between">
        <button 
          onClick={() => navigate(orderId ? `/orders/pending/${orderId}` : '/')}
          className="flex items-center text-on-surface-variant hover:text-primary transition-colors font-medium"
        >
          <ArrowLeft size={18} className="mr-2" /> Quay lại đơn hàng
        </button>
        <div className="flex items-center gap-2 text-xs font-medium text-success bg-success/10 px-3 py-1.5 rounded-full border border-success/20">
          <ShieldCheck size={14} /> Kênh thanh toán an toàn
        </div>
      </div>

      <div className="flex-1 w-full bg-white relative shadow-2xl">
        <iframe 
          src={paymentUrl}
          title="Payment Gateway"
          className="w-full h-full border-0 min-h-[700px]"
          allow="payment"
        />
      </div>
    </div>
  );
}
