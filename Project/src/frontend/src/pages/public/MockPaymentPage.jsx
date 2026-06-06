import { useState, useEffect } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import Button from '../../components/Button/Button';
import { QrCode, ShieldCheck, ArrowLeft, Loader2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { formatCurrency } from '../../utils/formatCurrency';
import { useLanguage } from '../../contexts/LanguageContext';

export default function MockPaymentPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { t } = useLanguage();
  
  const orderId = searchParams.get('orderId');
  const amount = searchParams.get('amount');
  
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!orderId || !amount) {
      toast.error('Thông tin thanh toán không hợp lệ');
      navigate('/');
    }
  }, [orderId, amount, navigate]);

  const simulatePayment = async () => {
    setLoading(true);
    try {
      const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
      const response = await fetch(`${apiUrl}/payments/webhook`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          orderId,
          status: 'PAID',
          paymentMethod: 'MOCK',
          paymentRef: `mock_txn_${Date.now()}`,
          signature: 'mock_secret_signature'
        }),
      });

      const data = await response.json();

      if (response.ok) {
        toast.success('Thanh toán giả lập thành công!');
        navigate(`/orders/pending/${orderId}`);
      } else {
        throw new Error(data.error || 'Lỗi giả lập thanh toán');
      }
    } catch (err) {
      toast.error(err.message);
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-background pt-24 pb-20 px-4">
      <div className="max-w-md mx-auto">
        <button 
          onClick={() => navigate(`/orders/pending/${orderId}`)}
          className="flex items-center text-on-surface-variant hover:text-primary mb-6 transition-colors"
        >
          <ArrowLeft size={20} className="mr-2" />
          Quay lại đơn hàng
        </button>

        <div className="bg-surface border border-outline-variant rounded-2xl p-8 shadow-xl text-center relative overflow-hidden">
          <div className="absolute top-0 left-0 w-full h-1.5 bg-primary" />
          
          <div className="flex justify-center mb-4">
            <div className="p-3 bg-primary/10 rounded-full">
              <QrCode size={32} className="text-primary" />
            </div>
          </div>
          
          <h2 className="font-sora text-2xl font-bold mb-2">Cổng Thanh Toán Giả Lập</h2>
          <p className="text-on-surface-variant text-sm mb-6">Đây là môi trường dev. Nhấn nút bên dưới để mô phỏng Webhook từ ngân hàng trả về server.</p>

          <div className="bg-surface-container rounded-xl p-4 text-left mb-8 border border-outline-variant">
             <div className="flex justify-between mb-2">
               <span className="text-outline-variant font-medium">Mã đơn hàng</span>
               <span className="font-mono font-bold text-right text-sm">{orderId}</span>
             </div>
             <div className="flex justify-between pt-2 border-t border-outline-variant">
               <span className="text-outline-variant font-medium">Số tiền</span>
               <span className="font-bold text-primary-fixed-dim text-lg text-right">
                 {amount ? formatCurrency(amount) : '0 ₫'}
               </span>
             </div>
          </div>

          <div className="aspect-square w-48 mx-auto bg-white rounded-xl p-2 border-2 border-dashed border-outline-variant flex items-center justify-center mb-8">
            <QrCode size={120} className="text-outline-variant opacity-50" />
            <div className="absolute font-sora font-bold text-outline-variant rotate-[-45deg]">
              QR DEMO
            </div>
          </div>

          <div className="space-y-4">
            <Button 
              fullWidth 
              size="lg" 
              onClick={simulatePayment}
              disabled={loading}
              className="shadow-[0_4px_20px_rgba(157,0,255,0.3)]"
            >
              {loading ? (
                <><Loader2 className="animate-spin mr-2" size={20} /> Đang xử lý...</>
              ) : (
                'Mô Phỏng Thanh Toán Thành Công'
              )}
            </Button>
            
            <div className="flex items-center justify-center gap-2 text-xs font-medium text-success">
              <ShieldCheck size={14} /> Môi trường kiểm thử an toàn
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
