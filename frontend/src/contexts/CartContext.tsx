import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { Product } from '../types';

/**
 * Shopping cart, kept in localStorage: survives reloads, shared between tabs.
 * Prices here are only for display — the server recomputes everything from
 * the database when the order is placed (Api\OrderController::store).
 */
export interface CartItem {
  product_id: number;
  slug: string;
  name: string;
  price: number;
  image_url: string | null;
  quantity: number;
  /** Max orderable quantity (product stock) — refreshed on the cart page. */
  stock: number;
  /** False when the product became unavailable since it was added. */
  available: boolean;
}

interface CartContextType {
  items: CartItem[];
  count: number;
  total: number;
  add: (product: Product, quantity?: number) => void;
  setQuantity: (productId: number, quantity: number) => void;
  remove: (productId: number) => void;
  clear: () => void;
  /** Updates name/price/stock/availability from fresh product data. */
  refresh: (products: Product[], missingIds?: number[]) => void;
}

const KEY = 'motorelm_cart';
const MAX_QTY = 99;
const CartContext = createContext<CartContextType | null>(null);

function load(): CartItem[] {
  try {
    const data = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(data) ? data.filter(i => i && typeof i.product_id === 'number') : [];
  } catch {
    return [];
  }
}

const clamp = (qty: number, stock: number) => Math.max(1, Math.min(Math.floor(qty) || 1, stock > 0 ? stock : 1, MAX_QTY));

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>(load);

  useEffect(() => {
    try { localStorage.setItem(KEY, JSON.stringify(items)); } catch { /* storage full/blocked */ }
  }, [items]);

  // Keep several open tabs in sync
  useEffect(() => {
    const onStorage = (e: StorageEvent) => { if (e.key === KEY) setItems(load()); };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const add = useCallback((p: Product, quantity = 1) => {
    setItems(prev => {
      const existing = prev.find(i => i.product_id === p.id);
      if (existing) {
        return prev.map(i => i.product_id === p.id ? { ...i, quantity: clamp(i.quantity + quantity, p.stock), stock: p.stock } : i);
      }
      return [...prev, {
        product_id: p.id, slug: p.slug, name: p.name, price: Number(p.price),
        image_url: p.image_url, quantity: clamp(quantity, p.stock), stock: p.stock, available: p.is_available,
      }];
    });
  }, []);

  const setQuantity = useCallback((productId: number, quantity: number) => {
    setItems(prev => prev.map(i => i.product_id === productId ? { ...i, quantity: clamp(quantity, i.stock) } : i));
  }, []);

  const remove = useCallback((productId: number) => {
    setItems(prev => prev.filter(i => i.product_id !== productId));
  }, []);

  const clear = useCallback(() => setItems([]), []);

  const refresh = useCallback((products: Product[], missingIds: number[] = []) => {
    setItems(prev => prev.map(i => {
      if (missingIds.includes(i.product_id)) return { ...i, available: false };
      const p = products.find(x => x.id === i.product_id);
      if (!p) return i;
      return {
        ...i, name: p.name, price: Number(p.price), image_url: p.image_url, stock: p.stock,
        available: p.is_available && p.stock > 0,
        quantity: p.stock > 0 ? Math.min(i.quantity, p.stock) : i.quantity,
      };
    }));
  }, []);

  const value = useMemo<CartContextType>(() => ({
    items,
    count: items.reduce((n, i) => n + i.quantity, 0),
    total: items.filter(i => i.available).reduce((n, i) => n + i.price * i.quantity, 0),
    add, setQuantity, remove, clear, refresh,
  }), [items, add, setQuantity, remove, clear, refresh]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used inside CartProvider');
  return ctx;
}
