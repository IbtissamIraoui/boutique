"use client";

import Link from "next/link";
import { useCart } from "@/components/cart-provider";
import { displayName, formatPrice, getProduct, isPhoto } from "@/lib/products";
import { shippingFor } from "@/lib/pricing";

export default function CartPage() {
  const { lines, ready, total, setQty } = useCart();

  if (!ready) return <div className="min-h-[60vh]" aria-busy="true" />;

  if (lines.length === 0) {
    return (
      <div className="mx-auto flex min-h-[60vh] max-w-xl flex-col items-center justify-center px-6 py-24 text-center">
        <h1 className="titre">Votre panier est vide</h1>
        <p className="mt-4 text-lg text-muted">Composez une tenue en cabine, puis ajoutez-la ici.</p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link href="/essayage" className="btn-achat">Entrer dans la cabine</Link>
          <Link href="/catalogue" className="btn-second">Voir la collection</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto grid max-w-6xl gap-12 px-6 pb-28 pt-14 lg:grid-cols-[1fr_23rem]">
      <div>
        <h1 className="titre">Panier</h1>
        <ul className="mt-10 divide-y divide-border border-y border-border">
          {lines.map((l) => {
            const p = getProduct(l.id);
            if (!p) return null;
            return (
              <li key={`${l.id}-${l.size}`} className="flex gap-5 py-6">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={p.image} alt={p.name} className={`h-36 w-28 shrink-0 rounded-md bg-[#e4e0d1] ${isPhoto(p) ? "object-cover" : "object-contain p-2"}`} />
                <div className="flex flex-1 flex-col justify-between gap-4">
                  <div className="flex justify-between gap-4">
                    <div>
                      <Link href={`/produit/${p.id}`} className="font-serif text-2xl leading-tight underline-offset-4 hover:underline">{displayName(p)}</Link>
                      <p className="mt-1 text-muted">Taille {l.size}, {p.colorName.toLowerCase()}</p>
                    </div>
                    <p className="shrink-0 text-lg tabular-nums">{formatPrice(p.price * l.qty)}</p>
                  </div>
                  <div className="flex items-center justify-between">
                    <div className="inline-flex items-center rounded-lg border border-atlas/30 bg-card">
                      <button type="button" aria-label="Diminuer la quantité" onClick={() => setQty(l.id, l.size, l.qty - 1)} className="size-11 text-lg">−</button>
                      <span className="w-6 text-center tabular-nums" aria-live="polite">{l.qty}</span>
                      <button type="button" aria-label="Augmenter la quantité" onClick={() => setQty(l.id, l.size, l.qty + 1)} className="size-11 text-lg">+</button>
                    </div>
                    <button type="button" onClick={() => setQty(l.id, l.size, 0)} className="py-2 text-[15px] text-muted underline underline-offset-4 hover:text-foreground">Retirer</button>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      </div>

      <aside className="h-fit rounded-xl bg-atlas p-7 text-chaux lg:sticky lg:top-40">
        <h2 className="font-serif text-3xl">Récapitulatif</h2>
        <dl className="mt-6 space-y-3">
          <div className="flex justify-between"><dt className="text-chaux/75">Sous-total</dt><dd>{formatPrice(total)}</dd></div>
          <div className="flex justify-between"><dt className="text-chaux/75">Livraison</dt><dd>{shippingFor(total) === 0 ? "Offerte" : formatPrice(shippingFor(total))}</dd></div>
          <div className="flex justify-between border-t border-chaux/25 pt-4 text-xl"><dt>Total</dt><dd>{formatPrice(total + shippingFor(total))}</dd></div>
        </dl>
        <Link href="/commande" className="btn-laiton mt-7 w-full">Passer la commande</Link>
        <p className="mt-4 text-center text-sm text-chaux/75">Livraison offerte dès 800 MAD</p>
      </aside>
    </div>
  );
}
