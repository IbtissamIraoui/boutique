import Link from "next/link";
import ClothingRailHero, { type RailGarment } from "@/components/ui/product-rail-gallery";
import { ProductCard } from "@/components/product-card";
import { DEPARTMENTS, departmentOf, formatPrice, isPhoto, PRODUCTS } from "@/lib/products";

// Le portant n'accueille que ce qui se suspend à un cintre : les hauts.
const TOPS = PRODUCTS.filter((p) => departmentOf(p.category).id === "hauts");

const RAIL_ITEMS: RailGarment[] = TOPS.map((p) => ({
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
        eyebrow={`Nouvelle saison · ${TOPS.length} pièces sur le portant`}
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

      <section className="mx-auto mt-20 max-w-6xl px-6" aria-labelledby="rayons">
        <h2 id="rayons" className="text-xl font-medium tracking-tight">Nos rayons</h2>
        <div className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-4">
          {DEPARTMENTS.map((d) => {
            const items = PRODUCTS.filter((p) => departmentOf(p.category).id === d.id);
            const cover = items[0]!;
            return (
              <Link key={d.id} href={`/catalogue?rayon=${d.id}`} className="group rounded-2xl border border-border bg-card p-4 transition hover:shadow-md">
                <div className="relative aspect-square overflow-hidden rounded-xl bg-background">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img style={{ objectPosition: cover.focus }} src={cover.image} alt="" className={`absolute inset-0 h-full w-full transition duration-300 group-hover:scale-105 ${isPhoto(cover) ? "object-cover" : "object-contain p-4"}`} />
                </div>
                <div className="mt-3 flex items-baseline justify-between">
                  <span className="text-sm font-medium">{d.label}</span>
                  <span className="text-xs text-muted">{items.length} articles</span>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      <section className="mx-auto mt-16 max-w-6xl px-6">
        <h2 className="text-xl font-medium tracking-tight">Compléter le look</h2>
        <div className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-4">
          {["jean-brut", "casquette-delavee", "sneaker-daim", "derby-cognac"].map((id) => {
            const p = PRODUCTS.find((x) => x.id === id)!;
            return <ProductCard key={p.id} product={p} />;
          })}
        </div>
      </section>
    </>
  );
}
