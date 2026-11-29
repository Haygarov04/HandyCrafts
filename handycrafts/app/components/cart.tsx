"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { currentCm, maxQty, priceFor, sizesFor, type ProductId } from "@/lib/catalog";

export type CartItem = {
  draftId: string;
  product: ProductId;
  subject?: "person" | "pet";
  people?: number;
  label: string;
  cm: number;
  price: number;
  qty: number;
  previewUrl: string;
};

type Cart = {
  items: CartItem[];
  count: number;
  total: number;
  ready: boolean;
  open: boolean;
  setOpen: (open: boolean) => void;
  add: (item: CartItem) => void;
  setQty: (draftId: string, qty: number) => void;
  remove: (draftId: string) => void;
  clear: () => void;
};

const STORAGE = "hc_cart_v1";

function upToDate(item: CartItem): CartItem {
  const cm = currentCm(item.product, item.cm);
  const subject = item.subject || (item.product === "keychain" ? "pet" : "person");
  const people = item.people || 1;
  if (priceFor(item.product, cm, people, subject) !== null) return { ...item, cm };
  const size = sizesFor(item.product, subject)[0];
  return size ? { ...item, cm: size.cm, price: priceFor(item.product, size.cm, people, subject) ?? item.price } : { ...item, cm };
}
const CartContext = createContext<Cart | null>(null);

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [ready, setReady] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE) || "[]");
      // Older carts may hold the renamed sizes (10 → 14 cm, 15 → 17 cm); same price, new name.
      // A size no longer made for this subject (a 14 cm figurine of a person) moves to the smallest one on offer.
      // eslint-disable-next-line react-hooks/set-state-in-effect -- hydrate from storage once
      if (Array.isArray(saved)) setItems(saved.filter((item) => item && item.draftId).map((item: CartItem) => upToDate(item)));
    } catch {}
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    try {
      localStorage.setItem(STORAGE, JSON.stringify(items));
    } catch {}
  }, [items, ready]);

  const add = useCallback((item: CartItem) => {
    setItems((list) => [...list.filter((entry) => entry.draftId !== item.draftId), item]);
    setOpen(true);
  }, []);

  const setQty = useCallback((draftId: string, qty: number) => {
    setItems((list) =>
      list.map((item) =>
        item.draftId === draftId ? { ...item, qty: Math.min(maxQty, Math.max(1, qty)) } : item
      )
    );
  }, []);

  const remove = useCallback((draftId: string) => {
    setItems((list) => list.filter((item) => item.draftId !== draftId));
  }, []);

  const clear = useCallback(() => setItems([]), []);

  const value = useMemo(
    () => ({
      items,
      ready,
      open,
      setOpen,
      add,
      setQty,
      remove,
      clear,
      count: items.reduce((sum, item) => sum + item.qty, 0),
      total: items.reduce((sum, item) => sum + item.qty * item.price, 0),
    }),
    [items, ready, open, add, setQty, remove, clear]
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const cart = useContext(CartContext);
  if (!cart) throw new Error("useCart outside CartProvider");
  return cart;
}
