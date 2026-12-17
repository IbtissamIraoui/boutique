import Link from "next/link";
import { formatPrice, isPhoto, type Product } from "@/lib/products";

export function ProductCard({ product: p }: { product: Product }) {
  // Les vraies photos remplissent le cadre ; les détourages restent entiers avec une marge.
  const fit = isPhoto(p) ? "object-cover" : "object-contain p-4";
  return (
    <div className="group flex flex-col rounded-2xl border border-border bg-card p-4 transition hover:shadow-md">
      <Link href={`/produit/${p.id}`} className="block">
        <div className="relative aspect-[4/5] overflow-hidden rounded-xl bg-background">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img style={{ objectPosition: p.focus }} src={p.image} alt={p.name} loading="lazy" className={`absolute inset-0 h-full w-full ${fit} transition duration-300 ${p.backImage ? "group-hover:opacity-0" : "group-hover:scale-105"}`} />
          {p.backImage && (
            // eslint-disable-next-line @next/next/no-img-element
            <img style={{ objectPosition: p.focus }} src={p.backImage} alt="" loading="lazy" className={`absolute inset-0 h-full w-full ${fit} opacity-0 transition-opacity duration-300 group-hover:opacity-100`} />
          )}
        </div>
        <div className="mt-3 flex items-start justify-between gap-3">
          <div>
            <h3 className="text-sm font-medium">{p.name}</h3>
            <p className="text-xs text-muted">{p.category}</p>
          </div>
          <p className="text-sm font-medium">{formatPrice(p.price)}</p>
        </div>
      </Link>
      <Link
        href={`/essayage?product=${p.id}`}
        aria-label={`Essayer ${p.name} sur le mannequin`}
        className="mt-3 rounded-full border border-border px-3 py-1.5 text-center text-xs font-medium text-muted transition hover:border-foreground hover:text-foreground"
      >
        Essayer sur le mannequin
      </Link>
    </div>
  );
}
