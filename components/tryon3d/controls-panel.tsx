"use client";

import Link from "next/link";
import { BODIES, BODY_SIZES, type BodySize, type BodyType } from "@/lib/tryon3d/body-config";
import { formatPrice, type Product } from "@/lib/products";

export type View = "face" | "profil" | "dos";
export const VIEW_ANGLES: Record<View, number> = { face: 0, profil: -Math.PI / 2, dos: Math.PI };

const chip = (on: boolean) =>
  `rounded-full border px-4 py-1.5 text-sm transition outline-none focus-visible:ring-2 focus-visible:ring-ring ${on ? "border-foreground bg-foreground text-background" : "border-border bg-card hover:border-foreground"}`;

/** Barre sous la vue 3D : Face / Profil / Dos et rotation automatique. */
export function ViewToolbar({ view, onView, autoRotate, onAutoRotate }: {
  view: View | null;
  onView: (v: View) => void;
  autoRotate: boolean;
  onAutoRotate: (on: boolean) => void;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex gap-2" role="group" aria-label="Angle de vue">
        {(["face", "profil", "dos"] as const).map((v) => (
          <button key={v} type="button" aria-pressed={view === v} aria-label={`Vue ${v}`} onClick={() => onView(v)} className={chip(view === v)}>
            {v === "face" ? "Face" : v === "profil" ? "Profil" : "Dos"}
          </button>
        ))}
      </div>
      <button type="button" aria-pressed={autoRotate} aria-label="Rotation automatique" onClick={() => onAutoRotate(!autoRotate)} className={chip(autoRotate)}>
        {autoRotate ? "Rotation : activée" : "Rotation : arrêtée"}
      </button>
    </div>
  );
}

export interface ControlsPanelProps {
  products: Product[];
  product: Product;
  onProduct: (id: string) => void;
  bodyType: BodyType;
  onBodyType: (t: BodyType) => void;
  bodySize: BodySize;
  onBodySize: (s: BodySize) => void;
  size: string;
  onSize: (s: string) => void;
  onAdd: () => void;
  added: boolean;
}

/** Panneau latéral : morphologie, taille, choix de l'article, total et ajout au panier. */
export function ControlsPanel({ products, product: p, onProduct, bodyType, onBodyType, bodySize, onBodySize, size, onSize, onAdd, added }: ControlsPanelProps) {
  return (
    <div className="flex flex-col gap-6">
      <div>
        <p className="text-xs uppercase tracking-widest text-muted">Essayage virtuel</p>
        <h1 className="mt-1 text-2xl font-medium tracking-tight">{p.name}</h1>
        <p className="mt-1 text-sm text-muted">{p.colorName} · {p.category}</p>
      </div>

      <fieldset>
        <legend className="mb-2 text-sm font-medium">Mannequin</legend>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Type de mannequin">
          {(Object.keys(BODIES) as BodyType[]).map((t) => (
            <button key={t} type="button" aria-pressed={bodyType === t} aria-label={`Mannequin ${BODIES[t].label}`} onClick={() => onBodyType(t)} className={chip(bodyType === t)}>
              {BODIES[t].label}
            </button>
          ))}
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2" role="group" aria-label="Silhouette du mannequin">
          <span className="mr-1 text-xs text-muted">Silhouette</span>
          {(Object.keys(BODY_SIZES) as BodySize[]).map((s) => (
            <button key={s} type="button" aria-pressed={bodySize === s} aria-label={`Silhouette ${s}`} onClick={() => onBodySize(s)} className={`${chip(bodySize === s)} px-3 py-1`}>
              {s}
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className="mb-2 text-sm font-medium">Taille du vêtement</legend>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Taille du vêtement">
          {p.sizes.map((s) => (
            <button key={s} type="button" aria-pressed={size === s} aria-label={`Taille ${s}`} onClick={() => onSize(s)} className={`h-11 w-12 rounded-lg border text-sm transition outline-none focus-visible:ring-2 focus-visible:ring-ring ${size === s ? "border-foreground bg-foreground text-background" : "border-border bg-card hover:border-foreground"}`}>
              {s}
            </button>
          ))}
        </div>
        <p className="mt-2 text-xs text-muted">Une taille au-dessus de la silhouette tombe plus ample, une taille en dessous serre.</p>
      </fieldset>

      <fieldset>
        <legend className="mb-2 text-sm font-medium">Article</legend>
        <ul className="grid grid-cols-4 gap-2">
          {products.map((item) => (
            <li key={item.id}>
              <button type="button" aria-pressed={item.id === p.id} aria-label={`Essayer ${item.name}`} title={item.name} onClick={() => onProduct(item.id)} className={`block aspect-[4/5] w-full rounded-xl border bg-card p-1 outline-none transition focus-visible:ring-2 focus-visible:ring-ring ${item.id === p.id ? "border-foreground ring-1 ring-foreground" : "border-border hover:border-foreground"}`}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={item.image} alt="" className="h-full w-full object-contain" />
              </button>
            </li>
          ))}
        </ul>
      </fieldset>

      <div className="rounded-2xl border border-border bg-card p-4">
        <div className="flex items-baseline justify-between text-sm">
          <span className="text-muted">Total · taille {size}</span>
          <span className="text-lg font-medium">{formatPrice(p.price)}</span>
        </div>
        <button type="button" onClick={onAdd} aria-label={`Ajouter ${p.name} en taille ${size} au panier`} className="mt-4 w-full rounded-full bg-foreground px-6 py-3.5 text-sm font-medium text-background transition hover:opacity-90">
          {added ? "Ajouté au panier ✓" : "Ajouter au panier"}
        </button>
        <div className="mt-3 flex justify-between text-sm">
          <Link href={`/produit/${p.id}`} className="text-muted hover:text-foreground">Fiche produit</Link>
          {added && <Link href="/panier" className="underline">Voir le panier</Link>}
        </div>
      </div>
    </div>
  );
}
