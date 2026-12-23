"use client";

import Link from "next/link";
import * as React from "react";
import { useCart } from "@/components/cart-provider";
import { Niche } from "@/components/ui/niche";
import { departmentOf, displayName, formatPrice, isPhoto, sizeLabel, viewLabels, type Product } from "@/lib/products";

export function ProductView({ product: p }: { product: Product }) {
  const { add } = useCart();
  // Taille unique (casquettes) : déjà choisie.
  const [size, setSize] = React.useState<string | null>(p.sizes.length === 1 ? p.sizes[0]! : null);
  const [frontLabel, backLabel] = viewLabels(p);
  const dept = departmentOf(p.category);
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
    <div className="md:grid md:min-h-[calc(100svh-8.5rem)] md:grid-cols-2">
      <div className="mur flex flex-col items-center justify-end px-6 pt-10">
        <Niche border className="w-full max-w-[min(26rem,58vh)]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img style={{ objectPosition: p.focus }} src={face === "back" && p.backImage ? p.backImage : p.image} alt={`${p.name} — ${(face === "front" ? frontLabel : backLabel).toLowerCase()}`} className={`absolute inset-0 h-full w-full ${isPhoto(p) ? "object-cover" : "object-contain px-[9%] pt-[13%]"}`} />
        </Niche>
        {p.backImage && (
        <div className="my-5 flex rounded-lg bg-chaux p-1 text-[15px]" role="group" aria-label="Vue">
          {(["front", "back"] as const).map((f) => (
            <button key={f} type="button" aria-pressed={face === f} onClick={() => setFace(f)} className={`h-10 rounded-md px-5 transition-colors ${face === f ? "bg-atlas text-chaux" : "hover:bg-[#e6d8c2]"}`}>
              {f === "front" ? frontLabel : backLabel}
            </button>
          ))}
        </div>
        )}
      </div>

      <div className="flex max-w-xl flex-col gap-7 px-6 py-12 md:justify-center lg:px-16">
        <Link href={`/catalogue?rayon=${dept.id}`} className="w-fit text-terre-fonce underline underline-offset-4 hover:text-terre">{dept.label}</Link>
        <div>
          <h1 className="titre">{displayName(p)}</h1>
          <p className="mt-3 text-2xl tabular-nums">{formatPrice(p.price)}</p>
        </div>
        <p className="max-w-[52ch] text-lg leading-relaxed">{p.description}</p>
        <ul className="divide-y divide-border border-y border-border text-[15px]">
          {p.details.map((d) => <li key={d} className="py-2.5">{d}</li>)}
        </ul>

        <div>
          <p className="mb-3 text-[15px] font-medium">{sizeLabel(p)} <span className="ml-2 font-normal text-muted">Couleur : {p.colorName}</span></p>
          <div className="flex flex-wrap gap-2" role="group" aria-label={sizeLabel(p)}>
            {p.sizes.map((s) => (
              <button key={s} type="button" aria-pressed={size === s} onClick={() => { setSize(s); setError(false); }} className={`h-12 min-w-12 rounded-lg border px-3 text-[15px] transition-colors ${size === s ? "border-atlas bg-atlas text-chaux" : "border-atlas/30 bg-card hover:border-atlas"}`}>
                {s}
              </button>
            ))}
          </div>
          {error && <p role="alert" className="erreur mt-3">{p.category === "Chaussures" ? "Choisissez une pointure." : "Choisissez une taille."}</p>}
        </div>

        <div className="flex flex-col gap-3">
        <button type="button" onClick={onAdd} className="btn-achat w-full">
          {added ? "Ajouté au panier" : "Ajouter au panier"}
        </button>
        {added && <Link href="/panier" className="w-fit text-terre-fonce underline underline-offset-4">Voir le panier</Link>}
        <Link href={`/essayage?product=${p.id}`} className="btn-second w-full">
          Essayer en cabine
        </Link>
        </div>
      </div>
    </div>
  );
}
