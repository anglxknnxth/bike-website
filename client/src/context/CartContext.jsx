import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';

const CART_KEY = 'padyak_cart';
const CartContext = createContext(null);

export const variantText = (v) => [v?.color, v?.size].filter(Boolean).join(' / ');

/** Picks the variant for an "add to cart": an explicit variant, a color name (older callers) or the only variant. */
function resolveVariant(product, variantOrColor) {
  const vs = product.variants || [];
  if (variantOrColor && typeof variantOrColor === 'object') return variantOrColor;
  if (typeof variantOrColor === 'string' && variantOrColor) return vs.find((v) => v.color === variantOrColor) || null;
  return vs.length === 1 ? vs[0] : vs.find((v) => v.stock > 0) || vs[0] || null;
}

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
    const qtyInCart = (key) => items.filter((i) => i.key === key).reduce((s, i) => s + i.qty, 0);

    /** add(product, qty, variant | colorName, options) */
    const add = (product, qty = 1, variantOrColor = null, { silent = false, openDrawer = true } = {}) => {
      const v = resolveVariant(product, variantOrColor);
      const stock = v ? v.stock : product.stock;
      const key = `${product.id}|${v?.id || ''}`;
      const allowed = Math.max(0, Math.min(qty, stock - qtyInCart(key)));
      if (allowed <= 0) {
        toast.error(stock > 0 ? `You already have all ${stock} in your bag` : 'Sold out');
        return false;
      }
      setItems((prev) => {
        const existing = prev.find((i) => i.key === key);
        if (existing) return prev.map((i) => (i.key === key ? { ...i, qty: i.qty + allowed, stock, price: product.price } : i));
        return [
          ...prev,
          {
            key,
            productId: product.id,
            variantId: v?.id || '',
            slug: product.slug,
            name: product.name,
            price: product.price,
            image: (v?.color && product.colorImages?.[v.color]) || product.images?.[0] || '',
            color: v?.color || '',
            size: v?.size || '',
            qty: allowed,
            stock,
          },
        ];
      });
      if (!silent) toast.success(`Added to bag: ${product.name}${variantText(v) ? ` (${variantText(v)})` : ''}`);
      if (openDrawer) setDrawerOpen(true);
      return true;
    };

    const setQty = (key, qty) =>
      setItems((prev) => prev.map((i) => (i.key === key ? { ...i, qty: Math.max(0, Math.min(qty, i.stock ?? 99)) } : i)).filter((i) => i.qty > 0));

    const remove = (key) => setItems((prev) => prev.filter((i) => i.key !== key));
    const clear = () => setItems([]);

    return {
      items,
      count: items.reduce((s, i) => s + i.qty, 0),
      subtotal: items.reduce((s, i) => s + i.price * i.qty, 0),
      qtyInCart,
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
