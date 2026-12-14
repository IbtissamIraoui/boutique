"use client";

import * as React from "react";
import { getProduct } from "@/lib/products";

export type CartLine = { id: string; size: string; qty: number };

type CartCtx = {
  lines: CartLine[];
  count: number;
  total: number;
  add: (id: string, size: string) => void;
  setQty: (id: string, size: string, qty: number) => void;
  clear: () => void;
};

const Ctx = React.createContext<CartCtx | null>(null);
const KEY = "boutique-cart";
const MAX_QTY = 20;

/**
 * Le panier sauvegardé vient du navigateur : il peut être ancien (produit retiré du
 * catalogue, taille supprimée) ou modifié à la main. On ne garde que les lignes valides.
 */
function sanitize(data: unknown): CartLine[] {
  if (!Array.isArray(data)) return [];
  const out: CartLine[] = [];
  for (const item of data) {
    if (!item || typeof item !== "object") continue;
    const { id, size, qty } = item as Record<string, unknown>;
    if (typeof id !== "string" || typeof size !== "string" || typeof qty !== "number") continue;
    const product = getProduct(id);
    if (!product || !product.sizes.includes(size)) continue;
    const n = Math.min(MAX_QTY, Math.floor(qty));
    if (!(n >= 1)) continue;
    const same = out.find((l) => l.id === id && l.size === size);
    if (same) same.qty = Math.min(MAX_QTY, same.qty + n);
    else out.push({ id, size, qty: n });
  }
  return out;
}

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [lines, setLines] = React.useState<CartLine[]>([]);
  const [ready, setReady] = React.useState(false);

  React.useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) setLines(sanitize(JSON.parse(raw)));
    } catch {}
    setReady(true);
  }, []);

  React.useEffect(() => {
    if (!ready) return;
    try { localStorage.setItem(KEY, JSON.stringify(lines)); } catch {}
  }, [lines, ready]);

  const value = React.useMemo<CartCtx>(() => ({
    lines,
    count: lines.reduce((s, l) => s + l.qty, 0),
    total: lines.reduce((s, l) => s + (getProduct(l.id)?.price ?? 0) * l.qty, 0),
    add: (id, size) =>
      setLines((old) => {
        const found = old.find((l) => l.id === id && l.size === size);
        return found
          ? old.map((l) => (l === found ? { ...l, qty: Math.min(MAX_QTY, l.qty + 1) } : l))
          : [...old, { id, size, qty: 1 }];
      }),
    setQty: (id, size, qty) =>
      setLines((old) =>
        qty <= 0
          ? old.filter((l) => !(l.id === id && l.size === size))
          : old.map((l) => (l.id === id && l.size === size ? { ...l, qty: Math.min(MAX_QTY, qty) } : l)),
      ),
    clear: () => setLines([]),
  }), [lines]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useCart() {
  const ctx = React.useContext(Ctx);
  if (!ctx) throw new Error("useCart doit être utilisé dans <CartProvider>");
  return ctx;
}
