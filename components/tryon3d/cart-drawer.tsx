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
      <div onClick={onClose} className={`absolute inset-0 bg-nuit/50 backdrop-blur-[2px] transition-opacity duration-300 ${open ? "opacity-100" : "opacity-0"}`} />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-label="Votre panier"
        tabIndex={-1}
        className={`absolute inset-y-0 right-0 flex w-full max-w-sm flex-col bg-chaux shadow-2xl outline-none transition-transform duration-300 ${open ? "translate-x-0" : "translate-x-full"}`}
      >
        <div className="flex items-center justify-between border-b border-border px-6 py-5">
          <h2 className="font-serif text-3xl">Votre panier</h2>
          <button type="button" onClick={onClose} aria-label="Fermer le panier" className="grid size-11 place-items-center rounded-lg text-xl hover:bg-[#e6d8c2]">×</button>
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
                      <p className="text-xs text-muted">Taille {l.size}, {p.colorName.toLowerCase()}</p>
                    </div>
                    <p className="font-medium">{formatPrice(p.price * l.qty)}</p>
                  </div>
                  <div className="inline-flex w-fit items-center rounded-lg border border-atlas/30 bg-white text-sm">
                    <button type="button" onClick={() => setQty(l.id, l.size, l.qty - 1)} aria-label={`Retirer un ${p.name}`} className="size-10">−</button>
                    <span aria-live="polite" className="w-6 text-center">{l.qty}</span>
                    <button type="button" onClick={() => setQty(l.id, l.size, l.qty + 1)} aria-label={`Ajouter un ${p.name}`} className="size-10">+</button>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>

        {suggestion && (
          <div className="border-t border-border px-6 py-4">
            <p className="font-serif text-xl">Complétez le look</p>
            <div className="mt-3 flex items-center gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={suggestion.image} alt="" className="h-14 w-12 rounded-md bg-white object-contain" />
              <div className="flex-1 text-sm">
                <p className="font-medium">{suggestion.name}</p>
                <p className="text-xs text-muted">{formatPrice(suggestion.price)}</p>
              </div>
              <button type="button" onClick={() => { onTry(suggestion.id); onClose(); }} className="btn-second !min-h-10 !px-4 !text-sm">
                Essayer
              </button>
            </div>
          </div>
        )}

        <div className="space-y-3 border-t border-border px-6 py-5">
          <div className="flex justify-between text-sm"><span>Sous-total</span><span className="font-medium">{formatPrice(total)}</span></div>
          <Link href="/commande" className="btn-achat w-full">Commander</Link>
          <Link href="/panier" className="block text-center text-[15px] text-muted underline underline-offset-4">Voir le panier complet</Link>
        </div>
      </div>
    </div>
  );
}
