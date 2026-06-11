import { useState, useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import orderService from '../../services/orderService';
import Button from '../../components/Button/Button';
import { formatCurrency } from '../../utils/formatCurrency';
import { formatDate } from '../../utils/formatDate';
import { CreditCard, Clock, Shield, ArrowLeft, User, Mail, Phone } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import Input from '../../components/Input/Input';
import { useLanguage } from '../../contexts/LanguageContext';
import { useCart } from '../../contexts/CartContext';
import toast from 'react-hot-toast';

export default function CheckoutPage() {
  const { t } = useLanguage();
  const location = useLocation();
  const navigate = useNavigate();
  const { removeFromCart } = useCart();
  const order = location.state;

  const { isAuthenticated, user } = useAuth();
  const [paymentMethod, setPaymentMethod] = useState('VNPAY');
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [guestName, setGuestName] = useState(user?.fullName || '');
  const [guestEmail, setGuestEmail] = useState(user?.email || '');
  const [guestPhone, setGuestPhone] = useState(user?.phone || '');
  const [guestFacebook, setGuestFacebook] = useState(user?.facebookLink || '');
  const [loading, setLoading] = useState(false);
  const paymentLockRef = useRef(false);
  const [timeLeft, setTimeLeft] = useState(10 * 60); // 10 min local countdown

  const PAYMENT_METHODS = [
    { key: 'VNPAY', label: 'VNPAY', desc: t('checkout.paymentDescVnpay') || 'Thanh toán qua ví VNPAY hoặc Thẻ ngân hàng', icon: '💳', color: 'bg-primary-container text-on-primary-container text-primary' },
    { key: 'MOCK', label: 'Thanh toán Mẫu (Test)', desc: 'Bỏ qua thanh toán, chuyển thẳng sang trạng thái chờ xác nhận', icon: '🧪', color: 'bg-secondary-container text-on-secondary-container text-secondary' },
  ];

  const selectedMethod = PAYMENT_METHODS.find(m => m.key === paymentMethod) || PAYMENT_METHODS[0];

  const [createdOrderId, setCreatedOrderId] = useState(null);
  const [createdOrderData, setCreatedOrderData] = useState(null);
  const [initError, setInitError] = useState('');
  const initAttempted = useRef(false); // prevent double init in strict mode

  useEffect(() => {
    if (!order || initAttempted.current) return;
    initAttempted.current = true;

    if (!isAuthenticated) {
      setInitError(t('checkout.error.missingInfo') || 'Vui lòng đăng nhập để đặt vé');
      return;
    }

    const initOrder = async () => {
      try {
        const itemsPayload = order.cartItems 
          ? order.cartItems.map(i => ({ ticketTypeId: i.ticketTypeId, quantity: i.quantity }))
          : [{ ticketTypeId: order.ticketTypeId, quantity: order.quantity }];

        const result = await orderService.createOrder({
          concertId: order.concertId,
          items: itemsPayload,
          idempotencyKey: `order-${Date.now()}-${Math.random()}`,
          guestName: user?.fullName || '',
          guestEmail: user?.email || '',
          guestPhone: user?.phone || '',
          guestFacebook: user?.facebookLink || ''
        });

        setCreatedOrderId(result.order.id);
        setCreatedOrderData(result.order);

        // Remove ordered items from cart
        itemsPayload.forEach(item => {
          removeFromCart(item.ticketTypeId);
        });

        // Calculate timer
        const createdAtTime = new Date(result.order.createdAt).getTime();
        const expiryTime = createdAtTime + 10 * 60 * 1000 + 30000;

        const timer = setInterval(() => {
          setTimeLeft(t => {
            const diff = Math.floor((expiryTime - Date.now()) / 1000);
            if (diff <= 0) {
              clearInterval(timer);
              navigate('/');
              return 0;
            }
            return diff;
          });
        }, 1000);

        return () => clearInterval(timer);
      } catch (err) {
        setInitError(err.response?.data?.error || err.message || 'Lỗi khi khởi tạo đơn hàng');
      }
    };

    initOrder();
  }, [order, navigate, isAuthenticated, user]);

  if (!order) return null;

  const mins = Math.floor(Math.max(0, timeLeft) / 60);
  const secs = Math.max(0, timeLeft) % 60;

  const handlePlaceOrder = async () => {
    if (!createdOrderId || paymentLockRef.current) return;
    paymentLockRef.current = true;
    setLoading(true);
    let navigating = false;
    try {
      const result = await orderService.payOrder(createdOrderId, paymentMethod);
      if (result.payment && result.payment.paymentUrl) {
        if (paymentMethod === 'MOCK') {
          navigating = true;
          navigate('/process', { state: { paymentUrl: result.payment.paymentUrl, orderId: createdOrderId } });
        } else {
          window.open(result.payment.paymentUrl, '_blank');
          navigating = true;
          navigate(`/orders/pending/${createdOrderId}`);
        }
      } else {
        navigating = true;
        navigate(`/orders/pending/${createdOrderId}`);
      }
    } catch (err) {
      toast.error(err.response?.data?.error || err.message || t('checkout.error.createOrderFailed'));
    } finally {
      if (!navigating) {
        paymentLockRef.current = false;
        setLoading(false);
      }
    }
  };

  return (
    <div className="min-h-screen bg-background pt-24 pb-20 px-4">
      <div className="max-w-3xl mx-auto">
        <button className="flex items-center gap-2 text-on-surface-variant hover:text-primary transition-colors mb-6 font-semibold" onClick={() => navigate(-1)}>
          <ArrowLeft size={18} /> {t('checkout.back')}
        </button>
        
        <h2 className="font-sora text-3xl md:text-4xl font-bold mb-8">{t('checkout.title')}</h2>

        {initError ? (
          <div className="bg-error-container text-on-error-container p-6 rounded-2xl flex flex-col items-center justify-center text-center gap-4 shadow-sm border border-error/20">
            <Shield size={48} className="text-error" />
            <h3 className="font-sora text-xl font-bold">Không thể khởi tạo đơn hàng</h3>
            <p className="font-medium text-sm max-w-md">{initError}</p>
            <Button onClick={() => navigate(-1)} variant="outline" className="mt-2">Quay lại</Button>
          </div>
        ) : !createdOrderId ? (
          <div className="flex flex-col items-center justify-center py-20 gap-4">
            <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin"></div>
            <p className="text-on-surface-variant font-medium text-sm animate-pulse">Đang giữ chỗ vé cho bạn...</p>
          </div>
        ) : (
          <>
            <div className="bg-warning/10 border border-warning/30 rounded-xl p-4 flex items-center justify-center gap-3 text-warning font-semibold mb-8 shadow-sm">
          <Clock size={20} className="animate-pulse" />
          <span>{t('checkout.ticketHoldTime')} <strong className="font-sora text-xl ml-2">{String(mins).padStart(2,'0')}:{String(secs).padStart(2,'0')}</strong></span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-5 gap-8">
          {/* Order summary */}
          <div className="md:col-span-2 space-y-6">
            <div className="bg-surface border border-outline-variant rounded-2xl p-6 shadow-lg">
              <h4 className="font-sora font-bold text-lg mb-4 border-b border-outline-variant pb-2">{t('checkout.orderDetails')}</h4>
              
              {order.fromCart ? (
                <div className="mb-6 space-y-4">
                  <div className="font-bold text-on-surface text-lg leading-tight mb-4">{t('checkout.cartItems')}</div>
                  {order.cartItems.map((item, idx) => (
                    <div key={idx} className="flex justify-between items-center border-b border-outline-variant pb-3 last:border-0 last:pb-0">
                      <div>
                        <div className="font-bold text-sm text-on-surface">{item.name}</div>
                        <div className="text-xs text-outline-variant mt-1">{t('checkout.quantity')}: <span className="text-primary font-bold">{item.quantity}</span></div>
                      </div>
                      <div className="font-bold text-sm text-on-surface">{formatCurrency(item.price * item.quantity)}</div>
                    </div>
                  ))}
                </div>
              ) : (
                <>
                  <div className="mb-6">
                    <div className="font-bold text-on-surface text-lg leading-tight mb-2">{order.concertTitle}</div>
                    <div className="flex items-center gap-2 text-sm font-bold bg-surface-container w-fit px-3 py-1.5 rounded-lg border border-outline-variant mb-2">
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
                    <span className="text-outline-variant">{t('checkout.unitPrice')}</span>
                    <span>{formatCurrency(order.unitPrice)}</span>
                  </div>
                  <div className="flex justify-between text-sm font-medium mb-4">
                    <span className="text-outline-variant">{t('checkout.quantity')}</span>
                    <span className="text-primary font-bold">× {order.quantity}</span>
                  </div>
                </>
              )}
              
              <div className="h-px bg-[#2C2C31] w-full mb-4" />
              
              <div className="flex flex-col gap-1">
                <span className="text-sm font-semibold text-outline-variant uppercase tracking-wider">{t('checkout.totalAmount')}</span>
                <strong className="font-sora text-2xl text-secondary">{formatCurrency(order.totalAmount)}</strong>
              </div>
            </div>

            {!isAuthenticated && (
              <div className="bg-surface border border-outline-variant rounded-2xl p-6 shadow-lg">
                <h4 className="font-sora font-bold text-lg mb-4 border-b border-outline-variant pb-2">{t('checkout.customerInfo')}</h4>
                <div className="space-y-4">
                  <Input 
                    icon={User} 
                    placeholder={t('checkout.fullName')} 
                    value={guestName} 
                    onChange={e => setGuestName(e.target.value)} 
                  />
                  <Input 
                    icon={Mail} 
                    type="email" 
                    placeholder={t('checkout.emailPlaceholder')} 
                    value={guestEmail} 
                    onChange={e => setGuestEmail(e.target.value)} 
                  />
                  <Input 
                    icon={Phone} 
                    placeholder={t('checkout.phone')} 
                    value={guestPhone} 
                    onChange={e => setGuestPhone(e.target.value)} 
                  />
                  <Input 
                    icon={User} 
                    placeholder={t('checkout.facebookOptional')} 
                    value={guestFacebook} 
                    onChange={e => setGuestFacebook(e.target.value)} 
                  />
                </div>
              </div>
            )}
          </div>

          {/* Payment method */}
          <div className="md:col-span-3 space-y-6">
            <div className="bg-surface border border-outline-variant rounded-2xl p-6 shadow-lg h-full flex flex-col">
              <h4 className="font-sora font-bold text-lg mb-6 pb-2 border-b border-outline-variant">{t('checkout.paymentMethod')}</h4>
              
              <div className="flex flex-col gap-4 mb-8 flex-1">
                <div className="flex items-center p-4 rounded-xl border-2 text-left border-primary bg-primary/5 shadow-[0_4px_20px_rgba(157,0,255,0.15)] transition-all">
                  <div className={`w-12 h-12 rounded-xl flex items-center justify-center text-2xl mr-4 ${selectedMethod.color}`}>
                    {selectedMethod.icon}
                  </div>
                  <div className="flex-1">
                    <div className="font-bold text-on-surface text-base">{selectedMethod.label}</div>
                    <div className="text-xs text-on-surface-variant font-medium mt-0.5">{selectedMethod.desc}</div>
                  </div>
                  <button onClick={() => setIsPaymentModalOpen(true)} className="text-primary font-bold text-sm bg-primary/10 hover:bg-primary/20 rounded-lg px-4 py-2 transition-colors ml-2 shrink-0">
                    Thay đổi
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-center gap-2 text-xs font-semibold text-success bg-success/10 py-3 px-4 rounded-lg border border-success/20 mb-6">
                <Shield size={16} /> {t('checkout.securePayment')}
              </div>

              <Button fullWidth size="lg" loading={loading} onClick={handlePlaceOrder} id="confirm-payment-btn" className="shadow-xl">
                {loading ? t('common.processing') : `${t('checkout.createOrder')} ${formatCurrency(order.totalAmount)}`}
              </Button>
            </div>
          </div>
        </div>
        </>
        )}
      </div>

      {isPaymentModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in duration-200">
          <div className="bg-surface border border-outline-variant rounded-2xl w-full max-w-md p-6 shadow-2xl animate-in zoom-in-95 duration-200">
            <h3 className="font-sora text-xl font-bold mb-4">Chọn phương thức thanh toán</h3>
            <div className="flex flex-col gap-3">
              {PAYMENT_METHODS.map(m => (
                <button key={m.key}
                  className={`flex items-center p-4 rounded-xl border-2 text-left transition-all duration-300
                    ${paymentMethod === m.key 
                      ? 'border-primary bg-primary/5' 
                      : 'border-outline-variant bg-surface-container hover:border-outline-variant hover:bg-surface-container-highest'}`}
                  onClick={() => {
                    setPaymentMethod(m.key);
                    setIsPaymentModalOpen(false);
                  }}>
                  <div className={`w-12 h-12 rounded-xl flex items-center justify-center text-2xl mr-4 ${m.color}`}>
                    {m.icon}
                  </div>
                  <div className="flex-1">
                    <div className="font-bold text-on-surface text-base">{m.label}</div>
                    <div className="text-xs text-on-surface-variant font-medium mt-0.5">{m.desc}</div>
                  </div>
                  <div className={`w-6 h-6 rounded-full border-2 flex items-center justify-center transition-colors
                    ${paymentMethod === m.key ? 'border-primary' : 'border-outline-variant'}`}>
                    {paymentMethod === m.key && <div className="w-3 h-3 rounded-full bg-primary" />}
                  </div>
                </button>
              ))}
            </div>
            <div className="mt-6 flex justify-end">
              <Button variant="outline" onClick={() => setIsPaymentModalOpen(false)}>Đóng</Button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
