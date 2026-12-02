import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';

const CART_KEY = 'padyak_cart';
const CartContext = createContext(null);

const lineKey = (productId, color) => `${productId}|${color || ''}`;

function loadCart() {
  try {
    const items = JSON.parse(localStorage.getItem(CART_KEY) || '[]');
    return Array.isArray(items) ? items : [];
  } catch {
    return [];
  }
}

export function CartProvider({ children }) {
  const [items, setItems] = useState(loadCart);
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    localStorage.setItem(CART_KEY, JSON.stringify(items));
  }, [items]);

  // Keep tabs in sync.
  useEffect(() => {
    const onStorage = (e) => e.key === CART_KEY && setItems(loadCart());
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const value = useMemo(() => {
    const qtyOfProduct = (productId) => items.filter((i) => i.productId === productId).reduce((s, i) => s + i.qty, 0);

    const add = (product, qty = 1, color = '', { silent = false, openDrawer = true } = {}) => {
      const inCart = qtyOfProduct(product.id);
      const allowed = Math.max(0, Math.min(qty, product.stock - inCart));
      if (allowed <= 0) {
        toast.error(product.stock > 0 ? `You already have all ${product.stock} in your cart` : 'Sold out');
        return false;
      }
      const key = lineKey(product.id, color);
      setItems((prev) => {
        const existing = prev.find((i) => i.key === key);
        if (existing) return prev.map((i) => (i.key === key ? { ...i, qty: i.qty + allowed, stock: product.stock, price: product.price } : i));
        return [
          ...prev,
          { key, productId: product.id, slug: product.slug, name: product.name, price: product.price, image: product.images?.[0] || '', color, qty: allowed, stock: product.stock },
        ];
      });
      if (!silent) toast.success(`Added to cart: ${product.name}`);
      if (openDrawer) setDrawerOpen(true);
      return true;
    };

    const setQty = (key, qty) =>
      setItems((prev) =>
        prev
          .map((i) => {
            if (i.key !== key) return i;
            const others = prev.filter((x) => x.productId === i.productId && x.key !== key).reduce((s, x) => s + x.qty, 0);
            return { ...i, qty: Math.max(0, Math.min(qty, (i.stock ?? 99) - others)) };
          })
          .filter((i) => i.qty > 0),
      );

    const remove = (key) => setItems((prev) => prev.filter((i) => i.key !== key));
    const clear = () => setItems([]);

    return {
      items,
      count: items.reduce((s, i) => s + i.qty, 0),
      subtotal: items.reduce((s, i) => s + i.price * i.qty, 0),
      add,
      setQty,
      remove,
      clear,
      drawerOpen,
      setDrawerOpen,
    };
  }, [items, drawerOpen]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export const useCart = () => useContext(CartContext);
