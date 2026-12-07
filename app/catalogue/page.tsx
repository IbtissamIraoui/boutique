"use client";

import * as React from "react";
import { ProductCard } from "@/components/product-card";
import { PRODUCTS } from "@/lib/products";

const CATS = ["Tout", "T-shirts", "Chemises", "Mailles", "Sweats"] as const;

export default function CataloguePage() {
  const [cat, setCat] = React.useState<(typeof CATS)[number]>("Tout");
  const list = cat === "Tout" ? PRODUCTS : PRODUCTS.filter((p) => p.category === cat);

  return (
    <div className="mx-auto max-w-6xl px-6 py-12">
      <h1 className="text-3xl font-medium tracking-tight">Catalogue</h1>
      <div className="mt-6 flex flex-wrap gap-2" role="group" aria-label="Filtrer par catégorie">
        {CATS.map((c) => (
          <button
            key={c}
            type="button"
            aria-pressed={cat === c}
            onClick={() => setCat(c)}
            className={`rounded-full border px-4 py-1.5 text-sm transition ${cat === c ? "border-foreground bg-foreground text-background" : "border-border bg-card text-muted hover:text-foreground"}`}
          >
            {c}
          </button>
        ))}
      </div>
      <div className="mt-8 grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
        {list.map((p) => <ProductCard key={p.id} product={p} />)}
      </div>
    </div>
  );
}
