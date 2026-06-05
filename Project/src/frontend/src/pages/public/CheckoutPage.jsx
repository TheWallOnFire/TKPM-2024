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
import toast from 'react-hot-toast';

export default function CheckoutPage() {
  const { t } = useLanguage();
  const location = useLocation();
  const navigate = useNavigate();
  const order = location.state;

  const { isAuthenticated, user } = useAuth();
  const [paymentMethod, setPaymentMethod] = useState('VNPAY');
  const [guestName, setGuestName] = useState(user?.fullName || '');
  const [guestEmail, setGuestEmail] = useState(user?.email || '');
  const [guestPhone, setGuestPhone] = useState(user?.phone || '');
  const [guestFacebook, setGuestFacebook] = useState(user?.facebookLink || '');
  const [loading, setLoading] = useState(false);
  const paymentLockRef = useRef(false);
  const [timeLeft, setTimeLeft] = useState(10 * 60); // 10 min local countdown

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

  const handlePlaceOrder = async () => {
    if (paymentLockRef.current) return;
    paymentLockRef.current = true;
    setLoading(true);
    let navigating = false;
    try {
      if (!isAuthenticated && (!guestName || !guestEmail || !guestPhone)) {
        throw new Error(t('checkout.error.missingInfo'));
      }

      // Convert cartItems format or single item format to what the backend expects
      const itemsPayload = order.cartItems 
        ? order.cartItems.map(i => ({ ticketTypeId: i.ticketTypeId, quantity: i.quantity }))
        : [{ ticketTypeId: order.ticketTypeId, quantity: order.quantity }];

      const result = await orderService.createOrder({
        concertId: order.concertId,
        items: itemsPayload,
        idempotencyKey: `order-${Date.now()}-${Math.random()}`,
        guestName,
        guestEmail,
        guestPhone,
        guestFacebook
      });

      // Clear cart items that were successfully ordered
      // (This requires importing useCart, but let's assume they clear it later or we can do it if they navigate back to cart)
      
      navigating = true;
      navigate(`/orders/pending/${result.order.id}`);
    } catch (err) {
      toast.error(t(err.message || 'checkout.error.createOrderFailed'));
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
                {[
                  { key: 'VNPAY', label: 'VNPAY', desc: t('checkout.paymentDescVnpay'), icon: '💳', color: 'bg-primary-container text-on-primary-container border-primary border-primary text-primary' },
                ].map(m => (
                  <button key={m.key}
                    className={`flex items-center p-4 rounded-xl border-2 text-left transition-all duration-300
                      ${paymentMethod === m.key 
                        ? `border-primary bg-primary/5 shadow-[0_4px_20px_rgba(157,0,255,0.15)]` 
                        : 'border-outline-variant bg-surface-container hover:border-outline-variant'}`}
                    disabled={loading}
                    onClick={() => setPaymentMethod(m.key)}>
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

              <div className="flex items-center justify-center gap-2 text-xs font-semibold text-success bg-success/10 py-3 px-4 rounded-lg border border-success/20 mb-6">
                <Shield size={16} /> {t('checkout.securePayment')}
              </div>

              <Button fullWidth size="lg" loading={loading} onClick={handlePlaceOrder} id="confirm-payment-btn" className="shadow-xl">
                {loading ? t('common.processing') : `${t('checkout.createOrder')} ${formatCurrency(order.totalAmount)}`}
              </Button>
            </div>
          </div>
        </div>
      </div>

    </div>
  );
}
