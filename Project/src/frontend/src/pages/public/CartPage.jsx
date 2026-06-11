import { useNavigate, Link } from 'react-router-dom';
import { useCart } from '../../contexts/CartContext';
import { useLanguage } from '../../contexts/LanguageContext';
import { ShoppingCart, Trash2, ArrowRight, Ticket, AlertCircle, Info, Calendar } from 'lucide-react';
import { formatCurrency } from '../../utils/formatCurrency';
import Button from '../../components/Button/Button';
import { useState, useEffect, useMemo } from 'react';
import concertService from '../../services/concertService';
import orderService from '../../services/orderService';

export default function CartPage() {
  const { cart, removeFromCart, updateQuantity, clearCart, cartTotal } = useCart();
  const { t } = useLanguage();
  const navigate = useNavigate();
  const [stockMap, setStockMap] = useState({});
  const [concertMap, setConcertMap] = useState({});
  const [isCheckoutLoading, setIsCheckoutLoading] = useState(false);

  // Fetch real-time stock and concert details
  useEffect(() => {
    if (cart.length === 0) return;
    
    const fetchConcertsAndStock = async () => {
      const concertIds = [...new Set(cart.map(item => item.concertId))];
      try {
        const newStockMap = { ...stockMap };
        const newConcertMap = { ...concertMap };
        for (const cid of concertIds) {
          const concert = await concertService.getById(cid);
          if (concert) {
            newConcertMap[cid] = concert.title;
            if (concert.ticketTypes) {
              concert.ticketTypes.forEach(tt => {
                newStockMap[tt.id] = tt.remainingQuantity;
              });
            }
          }
        }
        setStockMap(newStockMap);
        setConcertMap(newConcertMap);
      } catch (err) {
        console.error('Failed to fetch real-time stock and concerts', err);
      }
    };
    
    fetchConcertsAndStock();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cart.length]);

  const handleCheckoutGroup = async (concertId, itemsToCheckout) => {
    if (!itemsToCheckout || itemsToCheckout.length === 0) return;
    
    const total = itemsToCheckout.reduce((acc, item) => acc + (item.price * item.quantity), 0);
    const firstItem = itemsToCheckout[0];
    
    setIsCheckoutLoading(true);
    try {
      // 1. Validate cart with backend
      const payload = {
        concertId: concertId,
        items: itemsToCheckout.map(item => ({
          ticketTypeId: item.ticketTypeId,
          quantity: item.quantity
        }))
      };
      
      const res = await orderService.validateCart(payload);
      if (res.valid) {
        // 2. If valid, proceed to checkout
        navigate('/checkout', { state: {
          concertId: concertId,
          ticketTypeId: firstItem.ticketTypeId,
          ticketTypeName: firstItem.name,
          unitPrice: firstItem.price,
          quantity: firstItem.quantity,
          totalAmount: total,
          fromCart: true,
          cartItems: itemsToCheckout
        }});
      }
    } catch (err) {
      if (err.response && err.response.data && err.response.data.errors) {
        alert(err.response.data.errors.join('\n'));
      } else if (err.response && err.response.data && err.response.data.error) {
        alert(err.response.data.error);
      } else {
        alert('Có lỗi xảy ra khi kiểm tra giỏ hàng.');
      }
    } finally {
      setIsCheckoutLoading(false);
    }
  };

  const handleDelete = (ticketTypeId) => {
    if (window.confirm(t('cart.confirmDelete') || 'Bạn có chắc chắn muốn xóa vé này?')) {
      removeFromCart(ticketTypeId);
    }
  };

  // Group cart items by concertId
  const groupedCart = useMemo(() => {
    return cart.reduce((acc, item) => {
      if (!acc[item.concertId]) {
        acc[item.concertId] = [];
      }
      acc[item.concertId].push(item);
      return acc;
    }, {});
  }, [cart]);

  return (
    <div className="min-h-screen bg-background pt-24 pb-20">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-[64px]">
        <div className="flex items-end justify-between mb-10 pb-6 border-b border-outline-variant">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-primary-container text-on-primary-container flex items-center justify-center border border-primary">
              <ShoppingCart size={24} />
            </div>
            <div>
              <h2 className="font-sora text-3xl font-extrabold text-on-surface">{t('cart.title')}</h2>
              <p className="text-sm font-semibold text-outline-variant tracking-wider uppercase mt-1">
                {cart.length} {t('cart.ticketTypeCount')}
              </p>
            </div>
          </div>
          {cart.length > 0 && (
            <button 
              onClick={clearCart}
              className="flex items-center gap-2 text-error hover:text-error hover:bg-error-container px-4 py-2 rounded-lg transition-colors text-sm font-bold"
            >
              <Trash2 size={16} /> {t('cart.deleteAll')}
            </button>
          )}
        </div>

        {cart.length === 0 ? (
          <div className="py-20 flex flex-col items-center justify-center border-2 border-dashed border-outline-variant rounded-2xl bg-surface max-w-lg mx-auto">
            <div className="w-20 h-20 bg-surface-container rounded-full flex items-center justify-center text-outline-variant mb-6">
              <ShoppingCart size={32} />
            </div>
            <h3 className="font-sora text-xl font-bold mb-2">{t('cart.emptyTitle')}</h3>
            <p className="text-on-surface-variant mb-8 text-center px-6">{t('cart.emptyDesc')}</p>
            <Button onClick={() => navigate('/')}>
              {t('ticket.explore')}
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-10">
            <div className="lg:col-span-2 space-y-8">
              {Object.entries(groupedCart).map(([concertId, items]) => {
                const groupTotal = items.reduce((sum, item) => sum + (item.price * item.quantity), 0);
                
                return (
                  <div key={concertId} className="bg-surface border border-outline-variant rounded-3xl overflow-hidden shadow-sm">
                    {/* Concert Header */}
                    <div className="bg-surface-container-low px-6 py-4 border-b border-outline-variant flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <Calendar className="text-primary" size={20} />
                        <Link to={`/concerts/${concertId}`} className="hover:underline">
                          <h3 className="font-sora text-lg font-bold text-on-surface">
                            {concertMap[concertId] || 'Đang tải sự kiện...'}
                          </h3>
                        </Link>
                      </div>
                    </div>

                    {/* Ticket Items */}
                    <div className="divide-y divide-outline-variant">
                      {items.map((item) => (
                        <div key={item.ticketTypeId} className="p-6 flex flex-col sm:flex-row items-start sm:items-center gap-6 relative">
                          <div className="absolute top-0 left-0 w-1.5 h-full bg-primary/20" />
                          
                          <div className="flex-1">
                            <h4 className="font-sora text-base font-bold text-on-surface mb-2">{item.name}</h4>
                            <div className="flex items-center gap-4 text-sm text-on-surface-variant font-medium">
                              <span className="flex items-center gap-1.5"><Ticket size={16} className="text-primary"/> {t('cart.ticketType')}: {item.ticketTypeId.split('-')[0]}...</span>
                              <span className="flex items-center gap-1.5 text-primary">
                                <Info size={16} /> Còn lại: {stockMap[item.ticketTypeId] !== undefined ? stockMap[item.ticketTypeId] : '...'}
                              </span>
                            </div>
                          </div>

                          <div className="flex items-center gap-6 w-full sm:w-auto justify-between sm:justify-start">
                            <div className="flex items-center gap-3 bg-surface-container border border-outline-variant rounded-full p-1">
                              <button 
                                className="w-8 h-8 flex items-center justify-center rounded-full text-on-surface hover:bg-surface-container transition-colors disabled:opacity-30" 
                                onClick={() => updateQuantity(item.ticketTypeId, Math.max(1, item.quantity - 1))} 
                                disabled={item.quantity <= 1}
                              >
                                -
                              </button>
                              <span className="font-bold text-base w-6 text-center">{item.quantity}</span>
                              <button 
                                className="w-8 h-8 flex items-center justify-center rounded-full text-on-surface hover:bg-surface-container transition-colors" 
                                onClick={() => updateQuantity(item.ticketTypeId, item.quantity + 1)}
                              >
                                +
                              </button>
                            </div>

                            <div className="text-right w-24">
                              <div className="font-bold text-primary-fixed-dim text-base">{formatCurrency(item.price * item.quantity)}</div>
                            </div>

                            <button 
                              onClick={() => handleDelete(item.ticketTypeId)}
                              className="p-2 text-outline-variant hover:text-error hover:bg-error-container rounded-lg transition-colors disabled:opacity-50"
                              title={t('cart.deleteTicket')}
                              disabled={isCheckoutLoading}
                            >
                              <Trash2 size={20} />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Group Footer & Checkout */}
                    <div className="bg-surface-container-lowest px-6 py-4 border-t border-outline-variant flex items-center justify-between">
                      <div className="font-medium text-on-surface-variant">
                        Tổng cộng sự kiện này: <strong className="text-secondary font-sora text-xl ml-2">{formatCurrency(groupTotal)}</strong>
                      </div>
                      <Button 
                        size="md" 
                        onClick={() => handleCheckoutGroup(concertId, items)} 
                        disabled={isCheckoutLoading}
                        className="shadow-[0_0_15px_rgba(157,0,255,0.2)]"
                      >
                        {isCheckoutLoading ? '...' : 'Thanh toán sự kiện này'} <ArrowRight size={18} className="ml-2" />
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="lg:col-span-1">
              <div className="bg-surface/90 backdrop-blur-xl border border-outline-variant rounded-[24px] p-6 shadow-2xl sticky top-24">
                <h4 className="font-sora text-xl font-bold mb-6 pb-4 border-b border-outline-variant">{t('cart.summary')}</h4>
                
                <div className="space-y-4 mb-6">
                  <div className="flex justify-between text-on-surface-variant font-medium">
                    <span>{t('cart.totalTickets')}</span>
                    <span>{cart.reduce((sum, item) => sum + item.quantity, 0)} {t('cart.tickets')}</span>
                  </div>
                  <div className="flex justify-between text-on-surface-variant font-medium">
                    <span>Tổng số sự kiện</span>
                    <span>{Object.keys(groupedCart).length}</span>
                  </div>
                  <div className="flex justify-between text-on-surface-variant font-medium">
                    <span>{t('cart.transactionFee')}</span>
                    <span className="text-success">{t('cart.free')}</span>
                  </div>
                </div>

                <div className="h-px bg-outline-variant mb-6" />

                <div className="flex justify-between items-end mb-8">
                  <span className="font-bold text-on-surface">{t('cart.totalAmount')}</span>
                  <strong className="font-sora text-2xl text-secondary">{formatCurrency(cartTotal)}</strong>
                </div>

                {Object.keys(groupedCart).length > 1 ? (
                  <div className="p-4 bg-error-container text-on-error-container rounded-xl text-sm font-medium flex items-start gap-3">
                    <AlertCircle size={20} className="shrink-0 mt-0.5" />
                    <p>Hệ thống chỉ hỗ trợ thanh toán riêng lẻ cho từng sự kiện. Vui lòng chọn <strong>"Thanh toán sự kiện này"</strong> ở trên.</p>
                  </div>
                ) : (
                  <Button fullWidth size="lg" onClick={() => {
                    const firstConcertId = Object.keys(groupedCart)[0];
                    handleCheckoutGroup(firstConcertId, groupedCart[firstConcertId]);
                  }} className="shadow-[0_0_20px_rgba(157,0,255,0.3)]" disabled={isCheckoutLoading}>
                    {isCheckoutLoading ? 'Đang kiểm tra...' : <>{t('cart.checkoutAll')} <ArrowRight size={20} className="ml-2" /></>}
                  </Button>
                )}

                <div className="mt-6 flex items-start gap-3 p-4 bg-secondary-container text-on-secondary-container rounded-xl text-sm font-medium">
                  <AlertCircle size={20} className="shrink-0 mt-0.5" />
                  <p>{t('cart.warning')}</p>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
