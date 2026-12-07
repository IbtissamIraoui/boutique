import Link from "next/link";
import { formatPrice, type Product } from "@/lib/products";

export function ProductCard({ product: p }: { product: Product }) {
  return (
    <Link href={`/produit/${p.id}`} className="group block rounded-2xl border border-border bg-card p-4 transition hover:shadow-md">
      <div className="relative aspect-[4/5] overflow-hidden rounded-xl bg-background">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={p.image} alt={p.name} className="absolute inset-0 h-full w-full object-contain p-4 transition-opacity duration-300 group-hover:opacity-0" />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={p.backImage} alt="" className="absolute inset-0 h-full w-full object-contain p-4 opacity-0 transition-opacity duration-300 group-hover:opacity-100" />
      </div>
      <div className="mt-3 flex items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-medium">{p.name}</h3>
          <p className="text-xs text-muted">{p.category}</p>
        </div>
        <p className="text-sm font-medium">{formatPrice(p.price)}</p>
      </div>
    </Link>
  );
}
