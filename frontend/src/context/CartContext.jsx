import { createContext, useContext, useEffect, useState } from 'react';

const CartContext = createContext(null);
const CART_KEY = 'to_food_cart';

export function CartProvider({ children }) {
  const [items, setItems] = useState(() => {
    try {
      const saved = localStorage.getItem(CART_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(CART_KEY, JSON.stringify(items));
    } catch {
      // ignore
    }
  }, [items]);

  const addItem = (foodItem) => {
    setItems((prev) => {
      const existing = prev.find((i) => i._id === foodItem._id);
      if (existing) {
        return prev.map((i) =>
          i._id === foodItem._id ? { ...i, quantity: Math.min(20, i.quantity + 1) } : i
        );
      }
      return [...prev, { ...foodItem, quantity: 1 }];
    });
  };

  const updateQuantity = (id, qty) => {
    const n = Number(qty);
    if (n <= 0) {
      setItems((prev) => prev.filter((i) => i._id !== id));
      return;
    }
    setItems((prev) =>
      prev.map((i) => (i._id === id ? { ...i, quantity: Math.min(20, n) } : i))
    );
  };

  const removeItem = (id) => {
    setItems((prev) => prev.filter((i) => i._id !== id));
  };

  const clearCart = () => {
    setItems([]);
  };

  const totalCount = items.reduce((acc, i) => acc + i.quantity, 0);
  const totalAmount = items.reduce((acc, i) => acc + i.price * i.quantity, 0);

  return (
    <CartContext.Provider
      value={{
        items,
        totalCount,
        totalAmount,
        addItem,
        updateQuantity,
        removeItem,
        clearCart,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used inside CartProvider');
  return ctx;
}
