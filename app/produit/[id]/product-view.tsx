"use client";

import Link from "next/link";
import * as React from "react";
import { useCart } from "@/components/cart-provider";
import { formatPrice, type Product } from "@/lib/products";

export function ProductView({ product: p }: { product: Product }) {
  const { add } = useCart();
  const [size, setSize] = React.useState<string | null>(null);
  const [face, setFace] = React.useState<"front" | "back">("front");
  const [added, setAdded] = React.useState(false);
  const [error, setError] = React.useState(false);

  const onAdd = () => {
    if (!size) { setError(true); return; }
    add(p.id, size);
    setAdded(true);
    setTimeout(() => setAdded(false), 2000);
  };

  return (
    <div className="mx-auto grid max-w-6xl gap-10 px-6 py-12 md:grid-cols-2">
      <div>
        <div className="relative aspect-[4/5] rounded-2xl border border-border bg-card">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={face === "front" ? p.image : p.backImage} alt={`${p.name} — ${face === "front" ? "face" : "dos"}`} className="absolute inset-0 h-full w-full object-contain p-6" />
        </div>
        <div className="mt-4 flex justify-center gap-6 text-sm" role="group" aria-label="Face ou dos">
          {(["front", "back"] as const).map((f) => (
            <button key={f} type="button" aria-pressed={face === f} onClick={() => setFace(f)} className={`border-b pb-1 ${face === f ? "border-foreground text-foreground" : "border-transparent text-muted"}`}>
              {f === "front" ? "Face" : "Dos"}
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-col gap-5">
        <Link href="/catalogue" className="text-sm text-muted hover:text-foreground">← Retour au catalogue</Link>
        <div>
          <p className="text-xs uppercase tracking-widest text-muted">{p.category}</p>
          <h1 className="mt-1 text-3xl font-medium tracking-tight">{p.name}</h1>
          <p className="mt-2 text-xl">{formatPrice(p.price)}</p>
        </div>
        <p className="text-sm leading-relaxed text-muted">{p.description}</p>
        <ul className="flex flex-wrap gap-2">
          {p.details.map((d) => <li key={d} className="rounded-full border border-border px-3 py-1 text-xs text-muted">{d}</li>)}
        </ul>

        <div>
          <p className="mb-2 text-sm font-medium">Taille · <span className="font-normal text-muted">{p.colorName}</span></p>
          <div className="flex gap-2" role="group" aria-label="Taille">
            {p.sizes.map((s) => (
              <button key={s} type="button" aria-pressed={size === s} onClick={() => { setSize(s); setError(false); }} className={`h-11 w-12 rounded-lg border text-sm transition ${size === s ? "border-foreground bg-foreground text-background" : "border-border bg-card hover:border-foreground"}`}>
                {s}
              </button>
            ))}
          </div>
          {error && <p role="alert" className="mt-2 text-sm text-red-600">Choisissez une taille.</p>}
        </div>

        <button type="button" onClick={onAdd} className="rounded-full bg-foreground px-6 py-3.5 text-sm font-medium text-background transition hover:opacity-90">
          {added ? "Ajouté au panier ✓" : "Ajouter au panier"}
        </button>
        {added && <Link href="/panier" className="text-sm underline">Voir le panier</Link>}
        <Link href={`/essayage?product=${p.id}`} className="rounded-full border border-foreground px-6 py-3.5 text-center text-sm font-medium transition hover:bg-foreground hover:text-background">
          Essayer sur le mannequin
        </Link>
      </div>
    </div>
  );
}
