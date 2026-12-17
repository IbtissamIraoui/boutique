"use client";

import Link from "next/link";
import { useCart } from "@/components/cart-provider";
import { formatPrice, getProduct } from "@/lib/products";
import { shippingFor } from "@/lib/pricing";

export default function CartPage() {
  const { lines, ready, total, setQty } = useCart();

  if (!ready) return <div className="min-h-[60vh]" aria-busy="true" />;

  if (lines.length === 0) {
    return (
      <div className="mx-auto max-w-xl px-6 py-24 text-center">
        <h1 className="text-2xl font-medium">Votre panier est vide</h1>
        <Link href="/catalogue" className="mt-6 inline-block rounded-full bg-foreground px-6 py-3 text-sm font-medium text-background">Découvrir le catalogue</Link>
      </div>
    );
  }

  return (
    <div className="mx-auto grid max-w-6xl gap-10 px-6 py-12 lg:grid-cols-[1fr_22rem]">
      <div>
        <h1 className="text-3xl font-medium tracking-tight">Panier</h1>
        <ul className="mt-6 divide-y divide-border border-y border-border">
          {lines.map((l) => {
            const p = getProduct(l.id);
            if (!p) return null;
            return (
              <li key={`${l.id}-${l.size}`} className="flex gap-4 py-5">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={p.image} alt={p.name} className="h-28 w-24 rounded-lg bg-card object-contain" />
                <div className="flex flex-1 flex-col justify-between">
                  <div className="flex justify-between gap-4">
                    <div>
                      <Link href={`/produit/${p.id}`} className="text-sm font-medium hover:underline">{p.name}</Link>
                      <p className="text-xs text-muted">Taille {l.size} · {p.colorName}</p>
                    </div>
                    <p className="text-sm font-medium">{formatPrice(p.price * l.qty)}</p>
                  </div>
                  <div className="flex items-center justify-between">
                    <div className="inline-flex items-center rounded-full border border-border bg-card">
                      <button type="button" aria-label="Diminuer la quantité" onClick={() => setQty(l.id, l.size, l.qty - 1)} className="h-8 w-8">−</button>
                      <span className="w-6 text-center text-sm" aria-live="polite">{l.qty}</span>
                      <button type="button" aria-label="Augmenter la quantité" onClick={() => setQty(l.id, l.size, l.qty + 1)} className="h-8 w-8">+</button>
                    </div>
                    <button type="button" onClick={() => setQty(l.id, l.size, 0)} className="text-xs text-muted underline hover:text-foreground">Retirer</button>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      </div>

      <aside className="h-fit rounded-2xl border border-border bg-card p-6">
        <h2 className="text-lg font-medium">Récapitulatif</h2>
        <dl className="mt-4 space-y-2 text-sm">
          <div className="flex justify-between"><dt className="text-muted">Sous-total</dt><dd>{formatPrice(total)}</dd></div>
          <div className="flex justify-between"><dt className="text-muted">Livraison</dt><dd>{shippingFor(total) === 0 ? "Offerte" : formatPrice(shippingFor(total))}</dd></div>
          <div className="flex justify-between border-t border-border pt-3 text-base font-medium"><dt>Total</dt><dd>{formatPrice(total + shippingFor(total))}</dd></div>
        </dl>
        <Link href="/commande" className="mt-6 block rounded-full bg-foreground py-3 text-center text-sm font-medium text-background">Passer la commande</Link>
        <p className="mt-3 text-center text-xs text-muted">Livraison offerte dès 800 MAD</p>
      </aside>
    </div>
  );
}
