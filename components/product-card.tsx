import Link from "next/link";
import { displayName, formatPrice, isPhoto, type Product } from "@/lib/products";

export function ProductCard({ product: p }: { product: Product }) {
  // Les vraies photos remplissent le cadre ; les détourages restent entiers avec une marge.
  const fit = isPhoto(p) ? "object-cover" : "object-contain object-top px-5 pt-5";
  return (
    <article className="group relative flex flex-col">
      <div className="relative aspect-[4/5] overflow-hidden rounded-md bg-[#e4e0d1]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img style={{ objectPosition: p.focus }} src={p.image} alt="" loading="lazy" className={`absolute inset-0 size-full ${fit} transition duration-300 ${p.backImage ? "group-hover:opacity-0" : "group-hover:scale-[1.03]"}`} />
        {p.backImage && (
          // eslint-disable-next-line @next/next/no-img-element
          <img style={{ objectPosition: p.focus }} src={p.backImage} alt="" loading="lazy" className={`absolute inset-0 size-full ${fit} opacity-0 transition-opacity duration-300 group-hover:opacity-100`} />
        )}
      </div>
      <h3 className="mt-4 font-serif text-[1.35rem] leading-tight">
        {/* Toute la carte mène à la fiche ; « Essayer » reste cliquable au-dessus. */}
        <Link href={`/produit/${p.id}`} className="after:absolute after:inset-0">{displayName(p)}</Link>
      </h3>
      <div className="mt-1.5 flex items-center justify-between gap-3 text-[15px]">
        <p className="tabular-nums">{formatPrice(p.price)}</p>
        <Link href={`/essayage?product=${p.id}`} aria-label={`Essayer ${p.name} en cabine`} className="relative z-10 -my-2 py-2 text-terre-fonce underline underline-offset-4 hover:text-terre">
          Essayer
        </Link>
      </div>
    </article>
  );
}
