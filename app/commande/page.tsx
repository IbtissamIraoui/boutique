"use client";

import Link from "next/link";
import * as React from "react";
import { useCart } from "@/components/cart-provider";
import { formatPrice, getProduct } from "@/lib/products";
import { shippingFor } from "@/lib/pricing";

const input = "w-full rounded-lg border border-border bg-card px-3 py-2.5 text-sm outline-none focus:border-foreground";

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
      <div className="mx-auto max-w-xl px-6 py-24 text-center">
        <h1 className="text-2xl font-medium">Merci pour votre commande !</h1>
        <p className="mt-3 text-sm text-muted">Référence <strong>{done}</strong>. Nous vous appellerons pour confirmer la livraison. Paiement à la réception.</p>
        <div className="mt-6 flex justify-center gap-3">
          <Link href="/compte" className="inline-block rounded-full bg-foreground px-6 py-3 text-sm font-medium text-background">Suivre ma commande</Link>
          <Link href="/" className="inline-block rounded-full border border-border px-6 py-3 text-sm font-medium">Retour à l’accueil</Link>
        </div>
      </div>
    );
  }

  if (!ready) return <div className="min-h-[60vh]" aria-busy="true" />;

  if (lines.length === 0) {
    return (
      <div className="mx-auto max-w-xl px-6 py-24 text-center">
        <h1 className="text-2xl font-medium">Aucun article à commander</h1>
        <Link href="/catalogue" className="mt-6 inline-block underline">Voir le catalogue</Link>
      </div>
    );
  }

  return (
    <div className="mx-auto grid max-w-6xl gap-10 px-6 py-12 lg:grid-cols-[1fr_22rem]">
      <form onSubmit={onSubmit} className="space-y-4">
        <h1 className="text-3xl font-medium tracking-tight">Commande</h1>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="text-sm">Prénom<input name="prenom" required autoComplete="given-name" className={input} /></label>
          <label className="text-sm">Nom<input name="nom" required autoComplete="family-name" className={input} /></label>
        </div>
        <label className="block text-sm">Téléphone<input name="tel" type="tel" required autoComplete="tel" placeholder="06 12 34 56 78" className={input} /></label>
                <label className="block text-sm">Adresse de livraison<input name="adresse" required autoComplete="street-address" className={input} /></label>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="text-sm">Ville<input name="ville" required autoComplete="address-level2" className={input} /></label>
          <label className="text-sm">Code postal<input name="cp" autoComplete="postal-code" className={input} /></label>
        </div>
        <fieldset className="rounded-lg border border-border bg-card p-4 text-sm">
          <legend className="px-1 text-muted">Paiement</legend>
          <label className="flex items-center gap-2"><input type="radio" name="paiement" defaultChecked /> Paiement à la livraison</label>
          <p className="mt-2 text-xs text-muted">Le paiement par carte (Stripe, CMI…) pourra être branché plus tard.</p>
        </fieldset>
        {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
        <button type="submit" disabled={pending} className="w-full rounded-full bg-foreground py-3.5 text-sm font-medium text-background disabled:opacity-60">{pending ? "Envoi…" : `Confirmer la commande · ${formatPrice(total + shipping)}`}</button>
      </form>

      <aside className="h-fit rounded-2xl border border-border bg-card p-6 text-sm">
        <h2 className="text-lg font-medium">Votre commande</h2>
        <ul className="mt-4 space-y-2">
          {lines.map((l) => {
            const p = getProduct(l.id);
            return p ? (
              <li key={`${l.id}-${l.size}`} className="flex justify-between gap-3">
                <span>{p.name} <span className="text-muted">({l.size}) × {l.qty}</span></span>
                <span>{formatPrice(p.price * l.qty)}</span>
              </li>
            ) : null;
          })}
        </ul>
        <div className="mt-4 flex justify-between border-t border-border pt-3 text-muted"><span>Livraison</span><span>{shipping ? formatPrice(shipping) : "Offerte"}</span></div>
        <div className="mt-2 flex justify-between text-base font-medium"><span>Total</span><span>{formatPrice(total + shipping)}</span></div>
      </aside>
    </div>
  );
}
