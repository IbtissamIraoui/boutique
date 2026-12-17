"use client";

import * as React from "react";
import { ProductCard } from "@/components/product-card";
import { DEPARTMENTS, departmentOf, getDepartment, PRODUCTS, type Category, type DepartmentId } from "@/lib/products";

const chip = (on: boolean) =>
  `rounded-full border px-4 py-1.5 text-sm transition ${on ? "border-foreground bg-foreground text-background" : "border-border bg-card text-muted hover:text-foreground"}`;

export function CatalogueView({ initialDepartment, initialCategory }: { initialDepartment: DepartmentId | null; initialCategory: Category | null }) {
  const [dept, setDept] = React.useState<DepartmentId | null>(initialDepartment);
  const [cat, setCat] = React.useState<Category | null>(initialCategory);
  const current = getDepartment(dept ?? undefined);

  // Garde le filtre dans l'adresse, pour pouvoir partager ou recharger la page.
  React.useEffect(() => {
    const q = new URLSearchParams();
    if (dept) q.set("rayon", dept);
    if (cat) q.set("categorie", cat);
    const s = q.toString();
    window.history.replaceState(null, "", s ? `/catalogue?${s}` : "/catalogue");
  }, [dept, cat]);

  const list = PRODUCTS.filter((p) => (cat ? p.category === cat : !dept || departmentOf(p.category).id === dept));
  const count = (id: DepartmentId) => PRODUCTS.filter((p) => departmentOf(p.category).id === id).length;

  return (
    <div className="mx-auto max-w-6xl px-6 py-12">
      <h1 className="text-3xl font-medium tracking-tight">{current ? current.label : "Catalogue"}</h1>
      <p className="mt-1 text-sm text-muted">{list.length} article{list.length > 1 ? "s" : ""}</p>

      <div className="mt-6 flex flex-wrap gap-2" role="group" aria-label="Filtrer par rayon">
        <button type="button" aria-pressed={!dept} onClick={() => { setDept(null); setCat(null); }} className={chip(!dept)}>
          Tout <span className="opacity-60">{PRODUCTS.length}</span>
        </button>
        {DEPARTMENTS.map((d) => (
          <button key={d.id} type="button" aria-pressed={dept === d.id} onClick={() => { setDept(d.id); setCat(null); }} className={chip(dept === d.id)}>
            {d.label} <span className="opacity-60">{count(d.id)}</span>
          </button>
        ))}
      </div>

      {current && current.categories.length > 1 && (
        <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label={`Filtrer les ${current.label.toLowerCase()}`}>
          <button type="button" aria-pressed={!cat} onClick={() => setCat(null)} className={`${chip(!cat)} py-1 text-xs`}>Tous les {current.label.toLowerCase()}</button>
          {current.categories.map((c) => (
            <button key={c} type="button" aria-pressed={cat === c} onClick={() => setCat(c)} className={`${chip(cat === c)} py-1 text-xs`}>{c}</button>
          ))}
        </div>
      )}

      <div className="mt-8 grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
        {list.map((p) => <ProductCard key={p.id} product={p} />)}
      </div>
    </div>
  );
}
