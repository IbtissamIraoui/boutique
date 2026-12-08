"use client";

import Link from "next/link";
import * as React from "react";
import { useCart } from "@/components/cart-provider";
import { formatPrice, getProduct, type Product } from "@/lib/products";

/** Panier qui glisse depuis la droite après un ajout, avec une suggestion pour compléter le look. */
export function CartDrawer({ open, onClose, suggestion, onTry }: {
  open: boolean;
  onClose: () => void;
  suggestion?: Product;
  onTry: (id: string) => void;
}) {
  const { lines, total, setQty } = useCart();
  const panel = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (!open) return;
    panel.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  return (
    <div className={`absolute inset-0 z-40 ${open ? "" : "pointer-events-none invisible delay-300"}`} aria-hidden={!open} inert={!open}>
      <div onClick={onClose} className={`absolute inset-0 bg-stone-900/25 backdrop-blur-[2px] transition-opacity duration-300 ${open ? "opacity-100" : "opacity-0"}`} />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-label="Votre panier"
        tabIndex={-1}
        className={`absolute inset-y-0 right-0 flex w-full max-w-sm flex-col bg-[#fbf7f0] shadow-2xl outline-none transition-transform duration-300 ${open ? "translate-x-0" : "translate-x-full"}`}
      >
        <div className="flex items-center justify-between border-b border-border px-6 py-5">
          <h2 className="font-serif text-xl">Votre panier</h2>
          <button type="button" onClick={onClose} aria-label="Fermer le panier" className="rounded-full p-2 text-stone-500 hover:bg-stone-200/60 hover:text-stone-900">✕</button>
        </div>

        <ul className="flex-1 divide-y divide-border overflow-y-auto px-6">
          {lines.length === 0 && <li className="py-10 text-center text-sm text-muted">Votre panier est vide.</li>}
          {lines.map((l) => {
            const p = getProduct(l.id);
            if (!p) return null;
            return (
              <li key={`${l.id}-${l.size}`} className="flex gap-4 py-4">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={p.image} alt="" className="h-20 w-16 rounded-lg bg-white object-contain" />
                <div className="flex flex-1 flex-col justify-between">
                  <div className="flex justify-between gap-3 text-sm">
                    <div>
                      <p className="font-medium">{p.name}</p>
                      <p className="text-xs text-muted">Taille {l.size} · {p.colorName}</p>
                    </div>
                    <p className="font-medium">{formatPrice(p.price * l.qty)}</p>
                  </div>
                  <div className="inline-flex w-fit items-center rounded-full border border-border bg-white text-sm">
                    <button type="button" onClick={() => setQty(l.id, l.size, l.qty - 1)} aria-label={`Retirer un ${p.name}`} className="px-3 py-1">−</button>
                    <span aria-live="polite" className="w-6 text-center">{l.qty}</span>
                    <button type="button" onClick={() => setQty(l.id, l.size, l.qty + 1)} aria-label={`Ajouter un ${p.name}`} className="px-3 py-1">+</button>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>

        {suggestion && (
          <div className="border-t border-border px-6 py-4">
            <p className="text-xs uppercase tracking-[0.18em] text-muted">Complétez le look</p>
            <div className="mt-3 flex items-center gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={suggestion.image} alt="" className="h-14 w-12 rounded-md bg-white object-contain" />
              <div className="flex-1 text-sm">
                <p className="font-medium">{suggestion.name}</p>
                <p className="text-xs text-muted">{formatPrice(suggestion.price)}</p>
              </div>
              <button type="button" onClick={() => { onTry(suggestion.id); onClose(); }} className="rounded-full border border-stone-900 px-3 py-1.5 text-xs font-medium hover:bg-stone-900 hover:text-white">
                Essayer
              </button>
            </div>
          </div>
        )}

        <div className="space-y-3 border-t border-border px-6 py-5">
          <div className="flex justify-between text-sm"><span>Sous-total</span><span className="font-medium">{formatPrice(total)}</span></div>
          <Link href="/commande" className="block rounded-full bg-stone-900 py-3 text-center text-sm font-medium text-white hover:bg-stone-800">Commander</Link>
          <Link href="/panier" className="block text-center text-xs text-muted underline-offset-4 hover:underline">Voir le panier complet</Link>
        </div>
      </div>
    </div>
  );
}
