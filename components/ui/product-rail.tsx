"use client";

import Link from "next/link";
import * as React from "react";
import { formatPrice, type Product } from "@/lib/products";

/** Portant de vêtements interactif : les pièces se balancent, la pièce survolée se soulève et montre son dos. */
export function ProductRail({ items }: { items: Product[] }) {
  const [active, setActive] = React.useState<string | null>(null);

  return (
    <div className="relative w-full">
      {/* Barre du portant */}
      <div aria-hidden className="absolute inset-x-0 top-3 z-0 h-2 rounded-full bg-gradient-to-b from-stone-300 via-stone-400 to-stone-500 shadow" />
      <ul className="relative z-10 flex snap-x gap-2 overflow-x-auto px-6 pb-8 pt-1 [scrollbar-width:none]">
        {items.map((p, i) => {
          const on = active === p.id;
          return (
            <li key={p.id} className="snap-center shrink-0">
              <Link
                href={`/produit/${p.id}`}
                aria-label={`${p.name}, ${formatPrice(p.price)}`}
                onMouseEnter={() => setActive(p.id)}
                onMouseLeave={() => setActive(null)}
                onFocus={() => setActive(p.id)}
                onBlur={() => setActive(null)}
                className="group block w-40 origin-top outline-none sm:w-48"
                style={{ animation: `swing 1.6s ${i * 90}ms ease-out both` }}
              >
                {/* crochet */}
                <span aria-hidden className="mx-auto block h-5 w-[3px] rounded-full bg-stone-400" />
                <span
                  className={`relative mx-auto block aspect-[200/310] transition-transform duration-500 ease-out ${on ? "-translate-y-2 scale-105" : "scale-95 [transform:perspective(900px)_rotateY(-28deg)]"}`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={on ? p.backImage : p.image}
                    alt={p.name}
                    draggable={false}
                    className="h-full w-full select-none object-contain object-top drop-shadow-xl"
                  />
                </span>
                <span className="mt-3 block text-center">
                  <span className="block text-sm font-medium">{p.name}</span>
                  <span className="block text-xs text-muted">{formatPrice(p.price)}</span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
