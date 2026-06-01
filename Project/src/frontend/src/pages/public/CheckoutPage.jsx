import { useState, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import orderService from '../../services/orderService';
import Button from '../../components/Button/Button';
import { formatCurrency } from '../../utils/formatCurrency';
import { formatDate } from '../../utils/formatDate';
import { CreditCard, Clock, Shield, ArrowLeft } from 'lucide-react';

export default function CheckoutPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const order = location.state;

  const [paymentMethod, setPaymentMethod] = useState('VNPAY');
  const [loading, setLoading] = useState(false);
  const [timeLeft, setTimeLeft] = useState(15 * 60); // 15 min

  useEffect(() => {
    if (!order) { navigate('/'); return; }
    const timer = setInterval(() => {
      setTimeLeft(t => {
        if (t <= 1) { clearInterval(timer); navigate('/'); return 0; }
        return t - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [order, navigate]);

  if (!order) return null;

  const mins = Math.floor(timeLeft / 60);
  const secs = timeLeft % 60;

  const [showMomo, setShowMomo] = useState(false);
  const [createdOrder, setCreatedOrder] = useState(null);

  const handlePayment = async () => {
    setLoading(true);
    try {
      const result = await orderService.createOrder({
        concertId: order.concertId,
        ticketTypeId: order.ticketTypeId,
        quantity: order.quantity,
        paymentMethod,
      });

      if (paymentMethod === 'MOMO') {
        setCreatedOrder(result.order);
        setShowMomo(true);
        setLoading(false);
        return;
      }

      await orderService.confirmPayment(result.order.id);
      navigate('/payment-result', { state: { status: 'success', orderId: result.order.id, ...order } });
    } catch (err) {
      navigate('/payment-result', { state: { status: 'failed', message: err.message, ...order } });
    } finally {
      if (paymentMethod !== 'MOMO') setLoading(false);
    }
  };

  const confirmMomoPayment = async () => {
    setLoading(true);
    try {
      await orderService.confirmPayment(createdOrder.id);
      navigate('/payment-result', { state: { status: 'success', orderId: createdOrder.id, ...order } });
    } catch (err) {
      navigate('/payment-result', { state: { status: 'failed', message: err.message, ...order } });
    } finally {
      setLoading(false);
      setShowMomo(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#050505] pt-24 pb-20 px-4">
      <div className="max-w-3xl mx-auto">
        <button className="flex items-center gap-2 text-on-surface-variant hover:text-primary transition-colors mb-6 font-semibold" onClick={() => navigate(-1)}>
          <ArrowLeft size={18} /> Quay lại
        </button>
        
        <h2 className="font-sora text-3xl md:text-4xl font-bold mb-8">Thanh toán</h2>

        <div className="bg-warning/10 border border-warning/30 rounded-xl p-4 flex items-center justify-center gap-3 text-warning font-semibold mb-8 shadow-sm">
          <Clock size={20} className="animate-pulse" />
          <span>Thời gian giữ vé: <strong className="font-sora text-xl ml-2">{String(mins).padStart(2,'0')}:{String(secs).padStart(2,'0')}</strong></span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-5 gap-8">
          {/* Order summary */}
          <div className="md:col-span-2 space-y-6">
            <div className="bg-[#121214] border border-[#2C2C31] rounded-2xl p-6 shadow-lg">
              <h4 className="font-sora font-bold text-lg mb-4 border-b border-[#2C2C31] pb-2">Chi tiết đơn hàng</h4>
              
              <div className="mb-6">
                <div className="font-bold text-on-surface text-lg leading-tight mb-2">{order.concertTitle}</div>
                <div className="flex items-center gap-2 text-sm font-bold bg-[#1A1A1E] w-fit px-3 py-1.5 rounded-lg border border-[#2C2C31] mb-2">
                  <span className="w-3 h-3 rounded-full" style={{ background: order.color }} />
                  {order.ticketTypeName}
                </div>
                <div className="text-xs text-on-surface-variant font-medium mt-3 flex flex-col gap-1">
                  <span>{formatDate(order.concertDate)}</span>
                  <span>{order.venue}</span>
                </div>
              </div>
              
              <div className="h-px bg-[#2C2C31] w-full mb-4" />
              
              <div className="flex justify-between text-sm font-medium mb-3">
                <span className="text-outline-variant">Đơn giá</span>
                <span>{formatCurrency(order.unitPrice)}</span>
              </div>
              <div className="flex justify-between text-sm font-medium mb-4">
                <span className="text-outline-variant">Số lượng</span>
                <span className="text-primary font-bold">× {order.quantity}</span>
              </div>
              
              <div className="h-px bg-[#2C2C31] w-full mb-4" />
              
              <div className="flex flex-col gap-1">
                <span className="text-sm font-semibold text-outline-variant uppercase tracking-wider">Tổng thanh toán</span>
                <strong className="font-sora text-2xl text-secondary">{formatCurrency(order.totalAmount)}</strong>
              </div>
            </div>
          </div>

          {/* Payment method */}
          <div className="md:col-span-3 space-y-6">
            <div className="bg-[#121214] border border-[#2C2C31] rounded-2xl p-6 shadow-lg h-full flex flex-col">
              <h4 className="font-sora font-bold text-lg mb-6 pb-2 border-b border-[#2C2C31]">Phương thức thanh toán</h4>
              
              <div className="flex flex-col gap-4 mb-8 flex-1">
                {[
                  { key: 'VNPAY', label: 'VNPAY', desc: 'Thẻ ATM nội địa / Visa / Master', icon: '💳', color: 'bg-primary/10 border-primary/30 text-primary' },
                  { key: 'MOMO', label: 'Ví MoMo', desc: 'Thanh toán qua ứng dụng MoMo', icon: '📱', color: 'bg-[#a50064]/20 border-[#a50064]/50 text-[#ffade1]' },
                ].map(m => (
                  <button key={m.key}
                    className={`flex items-center p-4 rounded-xl border-2 text-left transition-all duration-300
                      ${paymentMethod === m.key 
                        ? `border-primary bg-primary/5 shadow-[0_4px_20px_rgba(157,0,255,0.15)]` 
                        : 'border-[#2C2C31] bg-[#1A1A1E] hover:border-outline-variant'}`}
                    onClick={() => setPaymentMethod(m.key)}>
                    <div className={`w-12 h-12 rounded-xl flex items-center justify-center text-2xl mr-4 ${m.color}`}>
                      {m.icon}
                    </div>
                    <div className="flex-1">
                      <div className="font-bold text-on-surface text-base">{m.label}</div>
                      <div className="text-xs text-on-surface-variant font-medium mt-0.5">{m.desc}</div>
                    </div>
                    <div className={`w-6 h-6 rounded-full border-2 flex items-center justify-center transition-colors
                      ${paymentMethod === m.key ? 'border-primary' : 'border-[#2C2C31]'}`}>
                      {paymentMethod === m.key && <div className="w-3 h-3 rounded-full bg-primary" />}
                    </div>
                  </button>
                ))}
              </div>

              <div className="flex items-center justify-center gap-2 text-xs font-semibold text-success bg-success/10 py-3 px-4 rounded-lg border border-success/20 mb-6">
                <Shield size={16} /> Giao dịch được mã hóa và bảo mật tuyệt đối 256-bit
              </div>

              <Button fullWidth size="lg" loading={loading} onClick={handlePayment} id="confirm-payment-btn" className="shadow-xl">
                <CreditCard size={20} className="mr-2" /> Xác nhận thanh toán {formatCurrency(order.totalAmount)}
              </Button>
            </div>
          </div>
        </div>
      </div>

      {showMomo && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm animate-in fade-in duration-300 px-4">
          <div className="bg-white rounded-3xl p-8 max-w-sm w-full text-center relative overflow-hidden shadow-[0_20px_60px_rgba(165,0,100,0.4)] animate-in zoom-in-95 duration-300">
            <div className="absolute top-0 left-0 right-0 h-2 bg-[#a50064]" />
            <div className="w-16 h-16 bg-[#a50064] rounded-2xl mx-auto flex items-center justify-center mb-6 shadow-lg">
              <span className="text-white font-sora font-bold text-xl">MoMo</span>
            </div>
            
            <h3 className="text-[#a50064] font-sora font-bold text-xl mb-1">Thanh toán vé Concert</h3>
            <p className="text-gray-500 text-sm mb-6">Quét mã QR bằng ứng dụng MoMo</p>
            
            <div className="bg-gray-100 p-4 rounded-2xl mb-6 inline-block mx-auto border-2 border-dashed border-gray-300">
              {/* Fake QR Code */}
              <div className="w-48 h-48 bg-white border border-gray-200 rounded-xl flex items-center justify-center">
                <div className="w-40 h-40 bg-[url('https://upload.wikimedia.org/wikipedia/commons/d/d0/QR_code_for_mobile_English_Wikipedia.svg')] bg-contain bg-no-repeat bg-center opacity-80" />
              </div>
            </div>
            
            <div className="flex justify-between items-center bg-gray-50 p-4 rounded-xl mb-6">
              <span className="text-gray-600 text-sm font-medium">Tổng tiền:</span>
              <span className="text-[#a50064] font-sora font-bold text-xl">{formatCurrency(order.totalAmount)}</span>
            </div>
            
            <div className="flex gap-3">
              <button 
                className="flex-1 py-3 px-4 bg-gray-200 text-gray-700 font-bold rounded-xl hover:bg-gray-300 transition-colors"
                onClick={() => { setShowMomo(false); setCreatedOrder(null); }}
                disabled={loading}
              >
                Hủy
              </button>
              <button 
                className="flex-1 py-3 px-4 bg-[#a50064] text-white font-bold rounded-xl hover:bg-[#80004d] transition-colors shadow-lg"
                onClick={confirmMomoPayment}
                disabled={loading}
              >
                {loading ? 'Đang xử lý...' : 'Mô phỏng Quét'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
