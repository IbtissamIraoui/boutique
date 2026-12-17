"use client";

import * as React from "react";
import { getProduct } from "@/lib/products";

export type CartLine = { id: string; size: string; qty: number };

type CartCtx = {
  lines: CartLine[];
  /** Faux tant que le panier enregistré dans le navigateur n'a pas été relu. */
  ready: boolean;
  count: number;
  total: number;
  add: (id: string, size: string) => void;
  setQty: (id: string, size: string, qty: number) => void;
  clear: () => void;
};

const Ctx = React.createContext<CartCtx | null>(null);
const KEY = "boutique-cart";

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [lines, setLines] = React.useState<CartLine[]>([]);
  const [ready, setReady] = React.useState(false);

  React.useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) setLines(JSON.parse(raw));
    } catch {}
    setReady(true);
  }, []);

  React.useEffect(() => {
    if (!ready) return;
    try { localStorage.setItem(KEY, JSON.stringify(lines)); } catch {}
  }, [lines, ready]);

  const value = React.useMemo<CartCtx>(() => ({
    lines,
    ready,
    count: lines.reduce((s, l) => s + l.qty, 0),
    total: lines.reduce((s, l) => s + (getProduct(l.id)?.price ?? 0) * l.qty, 0),
    add: (id, size) =>
      setLines((old) => {
        const found = old.find((l) => l.id === id && l.size === size);
        return found
          ? old.map((l) => (l === found ? { ...l, qty: l.qty + 1 } : l))
          : [...old, { id, size, qty: 1 }];
      }),
    setQty: (id, size, qty) =>
      setLines((old) =>
        qty <= 0
          ? old.filter((l) => !(l.id === id && l.size === size))
          : old.map((l) => (l.id === id && l.size === size ? { ...l, qty } : l)),
      ),
    clear: () => setLines([]),
  }), [lines, ready]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useCart() {
  const ctx = React.useContext(Ctx);
  if (!ctx) throw new Error("useCart doit être utilisé dans <CartProvider>");
  return ctx;
}
