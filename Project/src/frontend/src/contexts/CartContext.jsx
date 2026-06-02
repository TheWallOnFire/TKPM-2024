import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import toast from 'react-hot-toast';

const CartContext = createContext(null);

export function CartProvider({ children }) {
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

  const addToCart = useCallback((ticketType, quantity, concertId) => {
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
        createdAt: Date.now()
      }];
    });
    toast.success(`Đã thêm ${quantity} vé ${ticketType.name} vào giỏ hàng`);
  }, []);

  const removeFromCart = useCallback((ticketTypeId) => {
    setCart(prev => prev.filter(item => item.ticketTypeId !== ticketTypeId));
  }, []);

  const updateQuantity = useCallback((ticketTypeId, quantity) => {
    setCart(prev => prev.map(item =>
      item.ticketTypeId === ticketTypeId
        ? { ...item, quantity }
        : item
    ));
  }, []);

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
