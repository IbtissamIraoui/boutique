import Link from "next/link";
import ClothingRailHero, { type RailGarment } from "@/components/ui/product-rail-gallery";
import { ProductCard } from "@/components/product-card";
import { PRODUCTS, formatPrice } from "@/lib/products";

const RAIL_ITEMS: RailGarment[] = PRODUCTS.map((p) => ({
  id: p.id,
  name: p.name,
  description: p.description,
  details: p.details,
  kind: p.kind,
  color: p.color,
  tag: formatPrice(p.price),
  image: p.image,
  backImage: p.backImage,
  sideImage: p.sideImage,
}));

export default function HomePage() {
  return (
    <>
      <ClothingRailHero
        items={RAIL_ITEMS}
        hanger="none"
        autoplay
        eyebrow={`Nouvelle saison · ${PRODUCTS.length} pièces sur le portant`}
        heading="Un portant que vous pouvez feuilleter, directement sur la page."
        caption="Survolez le portant, faites glisser un cintre, cliquez sur une pièce pour voir son dos."
        labels={{ front: "Devant", back: "Dos", close: "Fermer", show: "Afficher" }}
        className="pt-6"
        action={
          <Link key="cta" href="/catalogue" className="inline-block rounded-full bg-foreground px-6 py-3 text-sm font-medium text-background transition hover:-translate-y-px hover:shadow-md">
            Voir tout le catalogue
          </Link>
        }
      />

      <section className="mx-auto mt-20 max-w-6xl px-6">
        <h2 className="text-xl font-medium tracking-tight">Les incontournables</h2>
        <div className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-4">
          {PRODUCTS.slice(0, 4).map((p) => <ProductCard key={p.id} product={p} />)}
        </div>
      </section>
    </>
  );
}
