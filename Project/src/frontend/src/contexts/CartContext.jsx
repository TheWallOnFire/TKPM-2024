import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import toast from 'react-hot-toast';

const CartContext = createContext(null);

export function CartProvider({ children }) {
  const [cart, setCart] = useState(() => {
    const saved = localStorage.getItem('ticketbox_cart');
    return saved ? JSON.parse(saved) : [];
  });

  useEffect(() => {
    localStorage.setItem('ticketbox_cart', JSON.stringify(cart));
  }, [cart]);

  const addToCart = useCallback((ticketType, quantity, concertId) => {
    try {
      const maxPerUser = ticketType.maxPerUser || 4;
      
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
      return true;
    } catch (err) {
      console.error('Add to cart error:', err);
      toast.error('Có lỗi xảy ra khi thêm vé. Vui lòng thử lại.');
      return false;
    }
  }, []);

  const removeFromCart = useCallback((ticketTypeId) => {
    setCart(prev => prev.filter(item => item.ticketTypeId !== ticketTypeId));
  }, []);

  const updateQuantity = useCallback((ticketTypeId, quantity) => {
    setCart(prev => prev.map(i =>
      i.ticketTypeId === ticketTypeId
        ? { ...i, quantity }
        : i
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
