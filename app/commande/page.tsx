"use client";

import Link from "next/link";
import * as React from "react";
import { useCart } from "@/components/cart-provider";
import { formatPrice, getProduct } from "@/lib/products";
import { shippingFor } from "@/lib/pricing";

const input = "champ";

export default function CheckoutPage() {
  const { lines, ready, total, clear } = useCart();
  const [done, setDone] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [pending, setPending] = React.useState(false);
  const shipping = shippingFor(total);

  const onSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    setPending(true);
    const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          firstName: f.prenom, lastName: f.nom, phone: f.tel, address: f.adresse, city: f.ville, postalCode: f.cp,
          items: lines.map((l) => ({ id: l.id, size: l.size, qty: l.qty })),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 401) { window.location.href = "/connexion?next=/commande"; return; }
      if (!res.ok) { setError(data.error ?? "La commande n'a pas pu être enregistrée."); return; }
      setDone(data.order.reference);
      clear();
    } catch {
      setError("Serveur injoignable, réessayez.");
    } finally {
      setPending(false);
    }
  };

  if (done) {
    return (
      <div className="mx-auto flex min-h-[60vh] max-w-xl flex-col items-center justify-center px-6 py-24 text-center">
        <h1 className="titre">Merci pour votre commande</h1>
        <p className="mt-5 text-lg leading-relaxed text-muted">Référence <strong>{done}</strong>. Nous vous appellerons pour confirmer la livraison. Paiement à la réception.</p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link href="/compte" className="btn-achat">Suivre ma commande</Link>
          <Link href="/" className="btn-second">Retour à l’accueil</Link>
        </div>
      </div>
    );
  }

  if (!ready) return <div className="min-h-[60vh]" aria-busy="true" />;

  if (lines.length === 0) {
    return (
      <div className="mx-auto flex min-h-[60vh] max-w-xl flex-col items-center justify-center px-6 py-24 text-center">
        <h1 className="titre">Aucun article à commander</h1>
        <Link href="/catalogue" className="btn-achat mt-8">Voir la collection</Link>
      </div>
    );
  }

  return (
    <div className="mx-auto grid max-w-6xl gap-12 px-6 pb-28 pt-14 lg:grid-cols-[1fr_23rem]">
      <form onSubmit={onSubmit} className="space-y-5">
        <h1 className="titre pb-4">Livraison et paiement</h1>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="text-[15px]">Prénom<input name="prenom" required autoComplete="given-name" className={input} /></label>
          <label className="text-[15px]">Nom<input name="nom" required autoComplete="family-name" className={input} /></label>
        </div>
        <label className="block text-[15px]">Téléphone<input name="tel" type="tel" required autoComplete="tel" placeholder="06 12 34 56 78" className={input} /></label>
        <label className="block text-[15px]">Adresse de livraison<input name="adresse" required autoComplete="street-address" className={input} /></label>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="text-[15px]">Ville<input name="ville" required autoComplete="address-level2" className={input} /></label>
          <label className="text-[15px]">Code postal<input name="cp" autoComplete="postal-code" className={input} /></label>
        </div>
        <fieldset className="rounded-lg border border-atlas/30 bg-card p-5">
          <legend className="px-2 text-[15px]">Paiement</legend>
          <label className="flex items-center gap-3"><input type="radio" className="size-4 accent-atlas" name="paiement" defaultChecked /> Paiement à la livraison</label>
          <p className="mt-2 text-[15px] text-muted">Vous réglez au livreur, à la réception de votre colis.</p>
        </fieldset>
        {error && <p role="alert" className="erreur">{error}</p>}
        <button type="submit" disabled={pending} className="btn-achat w-full">{pending ? "Envoi…" : `Confirmer la commande (${formatPrice(total + shipping)})`}</button>
      </form>

      <aside className="h-fit rounded-xl bg-atlas p-7 text-chaux lg:sticky lg:top-40">
        <h2 className="font-serif text-3xl">Votre commande</h2>
        <ul className="mt-6 space-y-3">
          {lines.map((l) => {
            const p = getProduct(l.id);
            return p ? (
              <li key={`${l.id}-${l.size}`} className="flex justify-between gap-3">
                <span>{p.name} <span className="text-chaux/70">({l.size}) × {l.qty}</span></span>
                <span>{formatPrice(p.price * l.qty)}</span>
              </li>
            ) : null;
          })}
        </ul>
        <div className="mt-5 flex justify-between border-t border-chaux/25 pt-4 text-chaux/75"><span>Livraison</span><span>{shipping ? formatPrice(shipping) : "Offerte"}</span></div>
        <div className="mt-3 flex justify-between text-xl"><span>Total</span><span>{formatPrice(total + shipping)}</span></div>
      </aside>
    </div>
  );
}
