"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCart } from "@/components/cart-provider";

const NAV = [
  { href: "/catalogue", label: "Collection" },
  { href: "/essayage", label: "Cabine 3D" },
];

const RAYONS = [
  { id: "hauts", label: "Hauts" },
  { id: "pantalons", label: "Pantalons" },
  { id: "casquettes", label: "Casquettes" },
  { id: "chaussures", label: "Chaussures" },
];

export function Header({ user }: { user: { name: string } | null }) {
  const { count } = useCart();
  const path = usePathname();
  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/95 backdrop-blur">
      <div className="bg-nuit py-1.5 text-center text-[13px] leading-4 text-chaux/85">
        Livraison offerte dès 800 MAD<span className="max-sm:hidden">, paiement à la livraison partout au Maroc</span>
      </div>
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
        <Link href="/" className="whitespace-nowrap font-serif text-[1.35rem] font-medium tracking-[0.12em]">MAISON ATLAS</Link>
        <nav className="flex items-center gap-1 text-sm sm:gap-2">
          {NAV.map((n) => (
            <Link
              key={n.href}
              href={n.href}
              className={`hidden rounded-lg px-3 py-2 transition sm:block ${path.startsWith(n.href) ? "bg-atlas text-chaux" : "text-muted hover:text-foreground"}`}
            >
              {n.label}
            </Link>
          ))}
          <Link
            href={user ? "/compte" : "/connexion"}
            className="rounded-full px-3 py-2 text-muted transition hover:text-foreground"
            aria-label={user ? "Mon compte" : "Se connecter"}
          >
            <span className="inline-flex items-center gap-2">
              <svg aria-hidden width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6">
                <circle cx="12" cy="8" r="4" />
                <path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" strokeLinecap="round" />
              </svg>
              <span className="hidden md:inline">{user ? user.name.split(" ")[0] : "Connexion"}</span>
            </span>
          </Link>
          <Link href="/panier" className="ml-1 inline-flex items-center gap-2 rounded-lg bg-terre px-4 py-2 font-medium text-white transition hover:bg-terre-fonce">
            Panier
            <span className="min-w-5 rounded bg-white px-1.5 py-0.5 text-center text-xs tabular-nums text-terre-fonce">{count}</span>
          </Link>
        </nav>
      </div>
      {/* La cabine a ses propres rayons, et besoin de toute la hauteur. */}
      {!path.startsWith("/essayage") && <nav aria-label="Rayons" className="mx-auto flex max-w-6xl gap-1 overflow-x-auto px-3 pb-2 text-sm [scrollbar-width:none]">
        <Link href="/essayage" className="shrink-0 rounded-lg px-3 py-1.5 font-medium text-terre transition hover:bg-atlas hover:text-chaux sm:hidden">Cabine 3D</Link>
        {RAYONS.map((r) => (
          <Link key={r.id} href={`/catalogue?rayon=${r.id}`} className="shrink-0 rounded-lg px-3 py-1.5 text-muted transition hover:bg-atlas hover:text-chaux">
            {r.label}
          </Link>
        ))}
      </nav>}
    </header>
  );
}
