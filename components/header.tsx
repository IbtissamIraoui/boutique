"use client";

import Link from "next/link";
import { useCart } from "@/components/cart-provider";

export function Header() {
  const { count } = useCart();
  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/85 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
        <Link href="/" className="text-lg font-semibold tracking-tight">MAISON ATLAS</Link>
        <nav className="flex items-center gap-6 text-sm">
          <Link href="/catalogue" className="text-muted hover:text-foreground">Catalogue</Link>
          <Link href="/essayage" className="text-muted hover:text-foreground">Essayage 3D</Link>
          <Link href="/panier" className="relative rounded-full bg-foreground px-4 py-2 font-medium text-background">
            Panier
            {count > 0 && (
              <span className="ml-2 rounded-full bg-background px-1.5 py-0.5 text-xs text-foreground">{count}</span>
            )}
          </Link>
        </nav>
      </div>
    </header>
  );
}
