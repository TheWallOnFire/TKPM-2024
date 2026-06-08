import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import toast from 'react-hot-toast';
import ticketService from '../services/ticketService';
import { useAuth } from './AuthContext';

const CartContext = createContext(null);

export function CartProvider({ children }) {
  const { isAuthenticated } = useAuth();
  const [cart, setCart] = useState(() => {
    const saved = localStorage.getItem('ticketbox_cart');
    return saved ? JSON.parse(saved) : [];
  });

  const CART_EXPIRY_MS = 15 * 60 * 1000; // 15 minutes

  useEffect(() => {
    localStorage.setItem('ticketbox_cart', JSON.stringify(cart));
  }, [cart]);

  // Cleanup expired items every 10 seconds
  useEffect(() => {
    const interval = setInterval(() => {
      const now = Date.now();
      setCart(prev => {
        const validItems = prev.filter(item => (now - item.createdAt) < CART_EXPIRY_MS);
        if (validItems.length < prev.length) {
          toast.error('Một số vé trong giỏ hàng đã hết thời gian giữ chỗ và bị xóa.');
        }
        return validItems;
      });
    }, 10000);
    return () => clearInterval(interval);
  }, []);

  const addToCart = useCallback(async (ticketType, quantity, concertId) => {
    try {
      const maxPerUser = ticketType.maxPerUser || 4;
      
      // Calculate current cart quantity for this ticket
      const existingItem = cart.find(item => item.ticketTypeId === ticketType.id);
      const inCartQty = existingItem ? existingItem.quantity : 0;
      
      let purchasedQty = 0;
      
      // Fetch purchased tickets if user is authenticated
      if (isAuthenticated) {
        const myTickets = await ticketService.getMyTickets();
        const purchasedOfThisType = myTickets.filter(
          t => t.ticketTypeId === ticketType.id && t.status !== 'CANCELLED' && t.status !== 'CANCELED'
        );
        purchasedQty = purchasedOfThisType.length;
      }
      
      const totalQty = quantity + inCartQty + purchasedQty;
      
      if (totalQty > maxPerUser) {
        toast.error(
          `Bạn không thể thêm ${quantity} vé này. Giới hạn là ${maxPerUser} vé/người. ` +
          `(Trong giỏ: ${inCartQty}, Đã mua: ${purchasedQty})`
        );
        return false; // Return false indicating failure
      }
      
      setCart(prev => {
        const existing = prev.find(item => item.ticketTypeId === ticketType.id);
        if (existing) {
          return prev.map(item =>
            item.ticketTypeId === ticketType.id
              ? { ...item, quantity: item.quantity + quantity, createdAt: Date.now() }
              : item
          );
        }
        return [...prev, {
          ticketTypeId: ticketType.id,
          name: ticketType.name,
          price: ticketType.price,
          concertId: concertId,
          quantity,
          maxPerUser,
          createdAt: Date.now()
        }];
      });
      toast.success(`Đã thêm ${quantity} vé ${ticketType.name} vào giỏ hàng`);
      return true; // Return true indicating success
    } catch (err) {
      console.error('Add to cart error:', err);
      toast.error('Có lỗi xảy ra khi kiểm tra vé. V vui lòng thử lại.');
      return false;
    }
  }, [cart, isAuthenticated]);

  const removeFromCart = useCallback((ticketTypeId) => {
    setCart(prev => prev.filter(item => item.ticketTypeId !== ticketTypeId));
  }, []);

  const updateQuantity = useCallback(async (ticketTypeId, quantity) => {
    try {
      const item = cart.find(i => i.ticketTypeId === ticketTypeId);
      if (!item) return;
      
      const maxPerUser = item.maxPerUser || 4;
      
      if (quantity > item.quantity) {
        // We are increasing quantity. Need to check purchased tickets.
        let purchasedQty = 0;
        if (isAuthenticated) {
          const myTickets = await ticketService.getMyTickets();
          const purchasedOfThisType = myTickets.filter(
            t => t.ticketTypeId === ticketTypeId && t.status !== 'CANCELLED' && t.status !== 'CANCELED'
          );
          purchasedQty = purchasedOfThisType.length;
        }
        
        if (quantity + purchasedQty > maxPerUser) {
          toast.error(
            `Không thể tăng thêm. Giới hạn là ${maxPerUser} vé/người. (Đã mua: ${purchasedQty})`
          );
          return;
        }
      }
      
      setCart(prev => prev.map(i =>
        i.ticketTypeId === ticketTypeId
          ? { ...i, quantity }
          : i
      ));
    } catch (err) {
      console.error('Update quantity error:', err);
      toast.error('Lỗi kiểm tra số lượng vé.');
    }
  }, [cart, isAuthenticated]);

  const clearCart = useCallback(() => {
    setCart([]);
    localStorage.removeItem('ticketbox_cart');
  }, []);

  const cartCount = cart.reduce((acc, item) => acc + item.quantity, 0);
  const cartTotal = cart.reduce((acc, item) => acc + (parseFloat(item.price) * item.quantity), 0);

  const value = {
    cart,
    addToCart,
    removeFromCart,
    updateQuantity,
    clearCart,
    cartCount,
    cartTotal
  };

  return (
    <CartContext.Provider value={value}>
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error('useCart must be used within a CartProvider');
  }
  return context;
}

export default CartContext;
