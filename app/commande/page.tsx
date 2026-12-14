"use client";

import Link from "next/link";
import * as React from "react";
import { useCart } from "@/components/cart-provider";
import { formatPrice, getProduct, shippingFor } from "@/lib/products";

const input = "w-full rounded-lg border border-border bg-card px-3 py-2.5 text-sm outline-none focus:border-foreground aria-[invalid=true]:border-red-600";

type Errors = Record<string, string>;

/** Champ du formulaire avec son message d'erreur renvoyé par le serveur. */
function Field({ name, label, errors, className = "block text-sm", ...props }: { name: string; label: string; errors: Errors } & React.InputHTMLAttributes<HTMLInputElement>) {
  const err = errors[name];
  return (
    <label className={className}>
      {label}
      <input name={name} aria-invalid={err ? true : undefined} aria-describedby={err ? `${name}-err` : undefined} className={input} {...props} />
      {err && <span id={`${name}-err`} className="mt-1 block text-xs text-red-600">{err}</span>}
    </label>
  );
}

export default function CheckoutPage() {
  const { lines, total, clear } = useCart();
  const [done, setDone] = React.useState<string | null>(null);
  const [pending, setPending] = React.useState(false);
  const [errors, setErrors] = React.useState<Errors>({});
  const [formError, setFormError] = React.useState<string | null>(null);
  const shipping = shippingFor(total);

  const onSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (pending) return;
    setPending(true);
    setErrors({});
    setFormError(null);
    const customer = Object.fromEntries(new FormData(e.currentTarget));
    try {
      const res = await fetch("/api/commande", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ customer, lines }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrors(data.fields ?? {});
        setFormError(data.fields?.lines ?? data.error ?? "La commande n'a pas pu être envoyée.");
        return;
      }
      setDone(data.reference);
      clear();
      window.scrollTo(0, 0);
    } catch {
      setFormError("Connexion impossible. Vérifiez votre réseau puis réessayez.");
    } finally {
      setPending(false);
    }
  };

  if (done) {
    return (
      <div className="mx-auto max-w-xl px-6 py-24 text-center">
        <h1 className="text-2xl font-medium">Merci pour votre commande !</h1>
        <p className="mt-3 text-sm text-muted">Référence <strong>{done}</strong>. Nous vous appellerons pour confirmer la livraison. Paiement à la réception.</p>
        <Link href="/" className="mt-6 inline-block rounded-full bg-foreground px-6 py-3 text-sm font-medium text-background">Retour à l'accueil</Link>
      </div>
    );
  }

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
          <Field name="prenom" label="Prénom" errors={errors} className="text-sm" required autoComplete="given-name" />
          <Field name="nom" label="Nom" errors={errors} className="text-sm" required autoComplete="family-name" />
        </div>
        <Field name="tel" label="Téléphone" errors={errors} type="tel" required autoComplete="tel" placeholder="06 12 34 56 78" />
        <Field name="email" label="E-mail (optionnel)" errors={errors} type="email" autoComplete="email" />
        <Field name="adresse" label="Adresse de livraison" errors={errors} required autoComplete="street-address" />
        <div className="grid gap-4 sm:grid-cols-2">
          <Field name="ville" label="Ville" errors={errors} className="text-sm" required autoComplete="address-level2" />
          <Field name="cp" label="Code postal (optionnel)" errors={errors} className="text-sm" inputMode="numeric" autoComplete="postal-code" />
        </div>
        <fieldset className="rounded-lg border border-border bg-card p-4 text-sm">
          <legend className="px-1 text-muted">Paiement</legend>
          <label className="flex items-center gap-2"><input type="radio" name="paiement" value="livraison" defaultChecked /> Paiement à la livraison</label>
          <p className="mt-2 text-xs text-muted">Le paiement par carte (Stripe, CMI…) pourra être branché plus tard.</p>
        </fieldset>
        {formError && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{formError}</p>}
        <button type="submit" disabled={pending} className="w-full rounded-full bg-foreground py-3.5 text-sm font-medium text-background disabled:opacity-60">
          {pending ? "Envoi en cours…" : `Confirmer la commande · ${formatPrice(total + shipping)}`}
        </button>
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
