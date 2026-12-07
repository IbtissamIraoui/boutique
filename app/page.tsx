import Link from "next/link";
import { ProductRail } from "@/components/ui/product-rail";
import { ProductCard } from "@/components/product-card";
import { PRODUCTS } from "@/lib/products";

export default function HomePage() {
  return (
    <>
      <section className="overflow-hidden pt-14 text-center">
        <p className="text-[11px] font-medium uppercase tracking-[0.28em] text-muted">Nouvelle saison · {PRODUCTS.length} pièces sur le portant</p>
        <h1 className="mx-auto mt-3 max-w-2xl text-balance px-6 text-3xl font-medium tracking-tight sm:text-5xl">
          Un portant que vous pouvez feuilleter, directement sur la page.
        </h1>
        <p className="mx-auto mt-3 max-w-md px-6 text-sm text-muted">
          Survolez une pièce pour la mettre en avant et voir son dos. Cliquez pour la découvrir.
        </p>
        <div className="mt-10">
          <ProductRail items={PRODUCTS} />
        </div>
        <Link href="/catalogue" className="inline-block rounded-full bg-foreground px-6 py-3 text-sm font-medium text-background transition hover:-translate-y-px hover:shadow-md">
          Voir tout le catalogue
        </Link>
      </section>

      <section className="mx-auto mt-20 max-w-6xl px-6">
        <h2 className="text-xl font-medium tracking-tight">Les incontournables</h2>
        <div className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-4">
          {PRODUCTS.slice(0, 4).map((p) => <ProductCard key={p.id} product={p} />)}
        </div>
      </section>
    </>
  );
}
