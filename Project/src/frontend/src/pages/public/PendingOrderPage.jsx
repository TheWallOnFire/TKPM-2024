import { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import orderService from '../../services/orderService';
import Button from '../../components/Button/Button';
import { formatCurrency } from '../../utils/formatCurrency';
import { Clock, Shield, CheckCircle, XCircle, ArrowRight } from 'lucide-react';
import toast from 'react-hot-toast';
import { formatDateRaw } from '../../utils/formatDate';
import { useLanguage } from '../../contexts/LanguageContext';
import { useCart } from '../../contexts/CartContext';

export default function PendingOrderPage() {
  const { t } = useLanguage();
  const { removeFromCart } = useCart();
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [payLoading, setPayLoading] = useState(false);
  const [cancelLoading, setCancelLoading] = useState(false);
  const [timeLeft, setTimeLeft] = useState(0);
  const [isExpired, setIsExpired] = useState(false);
  const payLockRef = useRef(false);
  const validationAttempted = useRef(false);

  useEffect(() => {
    const handleReturnUrl = async () => {
      const searchParams = new URLSearchParams(location.search);
      if (searchParams.toString().length > 0 && !validationAttempted.current) {
        validationAttempted.current = true;
        try {
          // Put the order into VALIDATING state immediately
          await orderService.markValidating(id);
          setOrder(prev => prev ? { ...prev, status: 'VALIDATING' } : null);
          
          // Construct payload from search params
          const payload = {};
          for (const [key, value] of searchParams.entries()) {
            payload[key] = value;
          }

          // Trigger 3-Layer backend validation
          const result = await orderService.validateReturn(payload);
          if (result.success) {
            setOrder(result.order);
            toast.success('Xác thực giao dịch thành công!');
          }
        } catch (err) {
          toast.error(err.response?.data?.error || 'Xác thực giao dịch thất bại.');
          setOrder(prev => prev ? { ...prev, status: 'CANCEL' } : null);
        }
      }
      fetchOrder();
    };

    handleReturnUrl();
  }, [id, location.search]);

  const fetchOrder = async () => {
    try {
      const data = await orderService.getOrder(id);
      setOrder(data.order);
      
      // Cleanup cart if order is no longer pending (success or cancelled)
      if (data.order.status === 'SUCCESS' || data.order.status === 'PAID' || data.order.status === 'CANCEL') {
        if (data.order.items) {
          data.order.items.forEach(item => {
            removeFromCart(item.ticketTypeId);
          });
        }
      }
      
      // Calculate time left based on createdAt
      const createdAt = new Date(data.order.createdAt).getTime();
      const expiryTime = createdAt + 10 * 60 * 1000; // 10 mins
      
      const updateTimer = () => {
        const now = Date.now();
        const diff = Math.floor((expiryTime - now) / 1000);
        
        if (diff <= 0 || data.order.status !== 'PENDING') {
          setTimeLeft(0);
          if (data.order.status === 'PENDING') {
            setIsExpired(true);
            if (data.order.items) {
              data.order.items.forEach(item => {
                removeFromCart(item.ticketTypeId);
              });
            }
          }
        } else {
          setTimeLeft(diff);
        }
      };
      
      updateTimer();
      const interval = setInterval(updateTimer, 1000);
      return () => clearInterval(interval);
      
    } catch (err) {
      toast.error(t('pending.error.notFound'));
      navigate('/');
    } finally {
      setLoading(false);
    }
  };

  const handlePay = async () => {
    if (payLockRef.current) return;
    payLockRef.current = true;
    setPayLoading(true);
    let redirecting = false;
    try {
      const result = await orderService.payOrder(id);
      if (result.payment && result.payment.paymentUrl) {
        window.open(result.payment.paymentUrl, '_blank');
      } else {
        toast.error(result.payment?.message || t('pending.error.paymentFailed'));
      }
    } catch (err) {
      toast.error(t(err.message) || t('pending.error.paymentFailed'));
    } finally {
      if (!redirecting) {
        payLockRef.current = false;
        setPayLoading(false);
      }
    }
  };

  const handleCancelOrder = async () => {
    setCancelLoading(true);
    try {
      await orderService.cancelOrder(id);
      
      // Remove cancelled items from the cart
      if (order && order.items) {
        order.items.forEach(item => {
          removeFromCart(item.ticketTypeId);
        });
      }
      
      toast.success(t('pending.cancelSuccess'));
      setOrder(prev => ({ ...prev, status: 'CANCEL' }));
      setTimeLeft(0);
      setIsExpired(true);
    } catch (err) {
      toast.error(t(err.message) || t('pending.error.cancelFailed'));
    } finally {
      setCancelLoading(false);
    }
  };

  if (loading) {
    return <div className="min-h-screen pt-32 flex justify-center"><div className="w-10 h-10 border-4 border-primary border-t-transparent rounded-full animate-spin" /></div>;
  }

  if (!order) return null;

  const mins = Math.floor(timeLeft / 60);
  const secs = timeLeft % 60;

  return (
    <div className="min-h-screen bg-background pt-24 pb-20 px-4">
      <div className="max-w-xl mx-auto">
        <div className="bg-surface border border-outline-variant rounded-2xl p-8 shadow-xl text-center relative overflow-hidden">
          <div className="absolute top-0 left-0 w-full h-1.5 bg-primary" />
          
          <h2 className="font-sora text-2xl font-bold mb-2">
            {order.status === 'PENDING' && !isExpired ? t('pending.title') : 
             order.status === 'VALIDATING' && !isExpired ? 'Đang xử lý giao dịch' :
             (order.status === 'SUCCESS' || order.status === 'PAID') ? 'Chi tiết đơn hàng' :
             'Đơn hàng đã huỷ'}
          </h2>
          <p className="text-on-surface-variant text-sm mb-6">{t('pending.orderId')} <span className="font-mono text-on-surface">{order.id}</span></p>

          {order.status === 'PENDING' && !isExpired ? (
            <>
              <div className="inline-flex items-center gap-3 bg-warning/10 text-warning px-6 py-4 rounded-xl border border-warning/20 mb-8">
                <Clock className="animate-pulse" size={24} />
                <div className="text-left">
                  <div className="text-xs font-bold uppercase tracking-wide">{t('pending.timeLeft')}</div>
                  <div className="font-sora font-extrabold text-2xl">
                    {String(mins).padStart(2, '0')}:{String(secs).padStart(2, '0')}
                  </div>
                </div>
              </div>
              <p className="text-sm text-on-surface-variant mb-6 px-4">
                {t('pending.instruction')}
              </p>
            </>
          ) : order.status === 'VALIDATING' && !isExpired ? (
            <div className="inline-flex flex-col items-center gap-3 text-warning mb-8">
              <Clock className="animate-spin" size={48} />
              <div className="font-sora text-xl font-bold">Đang chờ xác thực...</div>
              <p className="text-sm text-on-surface-variant max-w-sm">Hệ thống đang kiểm tra giao dịch của bạn với ngân hàng. Vui lòng không tắt trang này.</p>
            </div>
          ) : (order.status === 'SUCCESS' || order.status === 'PAID') ? (
            <div className="inline-flex flex-col items-center gap-3 text-success mb-8">
              <CheckCircle size={48} />
              <div className="font-sora text-xl font-bold">Thanh toán thành công!</div>
              <p className="text-sm text-on-surface-variant max-w-sm">Hệ thống đang tiến hành xuất vé tự động. Vui lòng kiểm tra Lịch sử giao dịch hoặc Vé của tôi sau ít phút.</p>
            </div>
          ) : (
             <div className="inline-flex flex-col items-center gap-3 text-error mb-8">
              <XCircle size={48} />
              <div className="font-sora text-xl font-bold">{t('pending.cancelledOrExpired')}</div>
              <p className="text-sm text-on-surface-variant">{t('pending.expiredDesc')}</p>
            </div>
          )}

          <div className="bg-surface-container rounded-xl p-4 text-left mb-8 border border-outline-variant">
             <div className="flex justify-between mb-2">
               <span className="text-outline-variant font-medium">{t('pending.event')}</span>
               <span className="font-bold text-right">{order.Concert?.title}</span>
             </div>
             <div className="flex justify-between mb-2">
               <span className="text-outline-variant font-medium">{t('pending.ticketCount')}</span>
               <span className="font-bold text-right">{order.items?.reduce((a, b) => a + b.quantity, 0)} {t('cart.tickets')}</span>
             </div>
             <div className="flex justify-between mb-2">
               <span className="text-outline-variant font-medium">{t('pending.totalAmount')}</span>
               <span className="font-bold text-primary-fixed-dim text-lg text-right">{formatCurrency(order.totalAmount)}</span>
             </div>
             <div className="flex justify-between mt-4 pt-4 border-t border-outline-variant">
               <span className="text-outline-variant font-medium">{t('pending.orderTime')}</span>
               <span className="font-mono text-sm text-right">{formatDateRaw(order.createdAt)}</span>
             </div>
             
             {order.items && order.items.length > 0 && (
               <div className="mt-4 pt-4 border-t border-outline-variant">
                 <span className="text-outline-variant font-medium block mb-2">Chi tiết vé</span>
                 <div className="space-y-2">
                   {order.items.map((item, idx) => (
                     <div key={idx} className="flex justify-between items-center text-sm">
                       <span className="text-on-surface">Vé {item.TicketType?.name || 'Thường'}</span>
                       <span className="font-bold">x{item.quantity}</span>
                     </div>
                   ))}
                 </div>
               </div>
             )}
          </div>

          {order.status === 'PENDING' && !isExpired && (
            <div className="space-y-4">
              <Button fullWidth size="lg" loading={payLoading} disabled={cancelLoading} onClick={handlePay} className="shadow-[0_4px_20px_rgba(157,0,255,0.3)] text-lg">
                {payLoading ? t('common.processing') : <>{t('pending.payNow')} <ArrowRight size={20} className="ml-2" /></>}
              </Button>
              <Button fullWidth variant="outline" loading={cancelLoading} disabled={cancelLoading} onClick={handleCancelOrder} className="text-error border-error hover:bg-error/10 hover:text-error">
                {t('pending.cancelOrder')}
              </Button>
              <div className="flex items-center justify-center gap-2 text-xs font-medium text-success">
                <Shield size={14} /> {t('pending.securePayment')}
              </div>
            </div>
          )}
          
          {(order.status === 'SUCCESS' || order.status === 'PAID' || order.status === 'VALIDATING' || isExpired) && (
            <div className="flex gap-3">
              {(order.status === 'SUCCESS' || order.status === 'PAID' || order.status === 'VALIDATING') && (
                <Button fullWidth onClick={() => navigate('/history')} className="shadow-[0_4px_20px_rgba(157,0,255,0.3)]">
                  Lịch sử giao dịch
                </Button>
              )}
              <Button variant="outline" fullWidth onClick={() => navigate('/')}>
                {t('pending.backHome')}
              </Button>
            </div>
          )}

        </div>
      </div>
    </div>
  );
}
