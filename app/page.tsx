import Link from "next/link";
import ClothingRailHero, { type RailGarment } from "@/components/ui/product-rail-gallery";
import { Niche } from "@/components/ui/niche";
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

/** Le portant prend les couleurs de la cabine : mur vert, tringle en laiton, textes couleur chaux. */
const ON_WALL = {
  "--color-foreground": "#f4ecdf",
  "--color-muted-foreground": "#e0c48d",
  "--color-ring": "#d9b266",
} as React.CSSProperties;

export default function HomePage() {
  return (
    <>
      <div className="mur" style={ON_WALL}>
        <ClothingRailHero
          items={RAIL_ITEMS}
          hanger="none"
          autoplay
          heading="Choisissez sur le portant, essayez en cabine"
          caption="Faites glisser un cintre, ou cliquez sur une pièce pour voir son dos."
          labels={{ front: "Devant", back: "Dos", close: "Fermer", show: "Afficher" }}
          className="!bg-transparent pb-6 pt-4"
          action={
            <div key="cta" className="flex flex-wrap justify-center gap-3">
              <Link href="/essayage" className="btn-laiton">Entrer dans la cabine</Link>
              <Link href="/catalogue" className="btn border border-chaux/50 text-chaux hover:bg-chaux hover:text-nuit">Voir la collection</Link>
            </div>
          }
        />
      </div>

      <section className="mx-auto max-w-6xl px-6 py-20 sm:py-28" aria-labelledby="rayons">
        <h2 id="rayons" className="titre-2">Nos rayons</h2>
        <div className="mt-10 grid grid-cols-2 gap-x-5 gap-y-10 md:grid-cols-4">
          {DEPARTMENTS.map((d) => {
            const items = PRODUCTS.filter((p) => departmentOf(p.category).id === d.id);
            const cover = items[0]!;
            return (
              <Link key={d.id} href={`/catalogue?rayon=${d.id}`} className="group block text-center">
                <Niche border>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img style={{ objectPosition: cover.focus }} src={cover.image} alt="" className={`absolute inset-0 size-full transition-transform duration-500 group-hover:scale-[1.04] ${isPhoto(cover) ? "object-cover mix-blend-multiply" : "object-contain px-[12%] pt-[12%]"}`} />
                </Niche>
                <span className="mt-4 block font-serif text-2xl underline-offset-4 group-hover:underline">{d.label}</span>
                <span className="text-sm text-muted">{items.length} articles</span>
              </Link>
            );
          })}
        </div>
      </section>

      <section className="mur overflow-hidden text-chaux" aria-labelledby="cabine">
        <div className="mx-auto grid max-w-6xl items-end gap-12 px-6 pt-20 md:grid-cols-2">
          <div className="pb-4 md:self-center md:pb-20">
            <h2 id="cabine" className="titre">Une cabine d&apos;essayage, sans sortir de chez vous</h2>
            <p className="mt-6 max-w-[46ch] text-lg leading-relaxed text-chaux/80">
              Choisissez une personne, habillez-la du haut aux chaussures et tournez autour. Quand la tenue vous plaît, ajoutez-la au panier en une fois.
            </p>
            <Link href="/essayage" className="btn-laiton mt-8">Entrer dans la cabine</Link>
          </div>
          <div className="mx-auto grid w-full max-w-lg grid-cols-2 gap-4">
            {[
              { src: "/images/cabine-femme.webp", alt: "Avatar femme portant le sweat lilas" },
              { src: "/images/cabine-homme.webp", alt: "Avatar homme portant la chemise Oxford bleu ciel" },
            ].map((x) => (
              <Niche key={x.src} border className="!aspect-[23/40]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={x.src} alt={x.alt} loading="lazy" className="absolute inset-x-0 bottom-0 mx-auto h-[86%] w-full object-contain object-bottom" />
              </Niche>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-6 py-20 sm:py-28" aria-labelledby="finir">
        <div className="flex flex-wrap items-baseline justify-between gap-4">
          <h2 id="finir" className="titre-2">Pour finir la tenue</h2>
          <Link href="/catalogue" className="text-terre-fonce underline underline-offset-4 hover:text-terre">Toute la collection</Link>
        </div>
        <div className="mt-10 grid grid-cols-2 gap-x-5 gap-y-10 md:grid-cols-4">
          {["jean-brut", "casquette-delavee", "sneaker-daim", "derby-cognac"].map((id) => {
            const p = PRODUCTS.find((x) => x.id === id)!;
            return <ProductCard key={p.id} product={p} />;
          })}
        </div>
      </section>
    </>
  );
}
