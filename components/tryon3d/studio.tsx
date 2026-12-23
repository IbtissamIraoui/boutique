"use client";

import dynamic from "next/dynamic";
import * as React from "react";
import { useCart } from "@/components/cart-provider";
import { defaultSize, DEPARTMENTS, departmentOf, formatPrice, getProduct, PRODUCTS, slotOf, TRY_ON_PRODUCTS, type Product, type Slot } from "@/lib/products";
import type { Gender } from "@/lib/tryon3d/avatar-assets";
import { CartDrawer } from "./cart-drawer";
import type { Yaw } from "./scene";

// La scène WebGL n'est chargée que dans le navigateur, et seulement sur /essayage.
const TryOnScene = dynamic(() => import("./scene"), { ssr: false, loading: () => null });

class SceneBoundary extends React.Component<{ fallback: React.ReactNode; children: React.ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(error: unknown) { console.error("Essayage 3D indisponible :", error); }
  render() { return this.state.failed ? this.props.fallback : this.props.children; }
}

function hasWebGL() {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
}

function usePrefersReducedMotion() {
  const [reduced, setReduced] = React.useState(false);
  React.useEffect(() => {
    const m = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(m.matches);
    update();
    m.addEventListener("change", update);
    return () => m.removeEventListener("change", update);
  }, []);
  return reduced;
}

/** Filtres de la cabine : tous les articles ou un rayon. */
const CATEGORIES = ["Tout", ...DEPARTMENTS.map((d) => d.label)] as const;
type Category = (typeof CATEGORIES)[number];
const inCategory = (c: Category) => (c === "Tout" ? PRODUCTS : PRODUCTS.filter((x) => departmentOf(x.category).label === c));

/** Tenue portée : un haut toujours, le reste facultatif. */
type Outfit = { top: string } & Partial<Record<Exclude<Slot, "top">, string>>;
const SLOT_LABEL: Record<Slot, string> = { top: "Haut", bottom: "Pantalon", cap: "Casquette", shoes: "Chaussures" };
const SLOT_ORDER: Slot[] = ["cap", "top", "bottom", "shoes"];
const SLOT_OF_DEPT: Record<string, Slot> = { hauts: "top", pantalons: "bottom", casquettes: "cap", chaussures: "shoes" };
const getTop = (id: string) => TRY_ON_PRODUCTS.find((x) => x.id === id) ?? TRY_ON_PRODUCTS[0]!;

function startOutfit(id: string): Outfit {
  const item = getProduct(id);
  const outfit: Outfit = { top: TRY_ON_PRODUCTS[0]!.id };
  if (item) outfit[slotOf(item)] = id;
  return outfit;
}

const VIEWS = { face: 0, profil: Math.PI / 2, dos: Math.PI } as const;
type View = keyof typeof VIEWS;

/** Décor de boutique : arche, grand logo, rideau, sol et banc en bois (CSS, aucun fichier). */
function Decor() {
  return (
    <div aria-hidden className="absolute inset-0 overflow-hidden bg-[#e7d3b6]">
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_35%,#f6e8d3_0%,#ecd9bd_38%,#d9bf9b_80%)]" />
      {/* arche */}
      <div className="absolute bottom-[20%] left-1/2 h-[78%] w-[min(54%,560px)] -translate-x-1/2 rounded-t-full bg-[linear-gradient(180deg,#f3e3cc,#e8d2b1)] shadow-[inset_0_18px_50px_rgba(120,80,40,0.18),inset_0_-10px_30px_rgba(255,255,255,0.25)]" />
      {/* grand logo derrière la personne */}
      <p className="absolute left-1/2 top-[13%] -translate-x-1/2 select-none whitespace-nowrap font-serif text-[clamp(3.2rem,9.5vw,8.5rem)] leading-none tracking-[0.02em] text-[#fffaf1]/85 [text-shadow:0_2px_24px_rgba(160,110,60,0.18)]">
        MAISON ATLAS
      </p>
      {/* rideau */}
      <div className="absolute inset-y-0 left-0 w-[11%] bg-[repeating-linear-gradient(90deg,#b4532b_0px,#c9673a_18px,#9c4423_36px,#c25f34_54px)] opacity-95 shadow-[12px_0_40px_rgba(80,30,10,0.25)]" />
      {/* sol */}
      <div className="absolute inset-x-0 bottom-0 h-[22%] bg-[linear-gradient(180deg,#d6bd99,#c9ad86)]" />
      <div className="absolute inset-x-0 bottom-[22%] h-px bg-[#c5a77f]" />
      {/* banc en bois */}
      <div className="absolute bottom-[14%] right-[3%] hidden h-[9%] w-[22%] rounded-sm bg-[linear-gradient(180deg,#d8b98e,#c29e6f)] shadow-[0_18px_30px_rgba(90,60,30,0.25)] md:block" />
      <div className="absolute bottom-[9%] right-[4%] hidden h-[5%] w-[20%] bg-[#b38e60] md:block" />
    </div>
  );
}

function SceneLoading() {
  return (
    <div role="status" className="absolute inset-0 z-10 flex items-center justify-center">
      <span className="animate-pulse rounded-full bg-white/60 px-4 py-2 text-xs text-stone-700 backdrop-blur">Préparation de la cabine…</span>
    </div>
  );
}

const glass = "border border-white/50 bg-white/30 shadow-[0_8px_30px_rgba(90,60,30,0.12)] backdrop-blur-md";

function ProductCard({ p, size, onClick }: { p: Product; size: "lg" | "sm"; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`Essayer ${p.name}, ${formatPrice(p.price)}`}
      className={`${glass} group flex flex-col items-center rounded-2xl p-3 text-center transition hover:-translate-y-1 hover:bg-white/45 ${size === "lg" ? "w-40 xl:w-44" : "w-28 opacity-80 xl:w-32"}`}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={p.image} alt="" className={`${size === "lg" ? "h-36" : "h-24"} w-full object-contain drop-shadow-[0_10px_12px_rgba(60,40,20,0.22)] transition group-hover:scale-105`} />
      <span className={`mt-2 line-clamp-2 text-stone-800 ${size === "lg" ? "text-xs" : "text-[11px]"}`}>{p.name}</span>
      <span className={`font-medium text-stone-900 ${size === "lg" ? "text-sm" : "text-xs"}`}>{formatPrice(p.price)}</span>
    </button>
  );
}

const at = <T,>(list: T[], i: number) => list[((i % list.length) + list.length) % list.length]!;

export function TryOnStudio({ initialId }: { initialId: string }) {
  const { add, count } = useCart();
  const reduced = usePrefersReducedMotion();
  const [id, setId] = React.useState(initialId); // article mis en avant (barre d'achat)
  const [outfit, setOutfit] = React.useState<Outfit>(() => startOutfit(initialId));
  const [sizes, setSizes] = React.useState<Record<string, string>>({});
  const [category, setCategory] = React.useState<Category>("Tout");
  const [gender, setGender] = React.useState<Gender>("homme");
  const [view, setView] = React.useState<View | null>("face");
  const [autoRotate, setAutoRotate] = React.useState(false);
  const [drawer, setDrawer] = React.useState(false);
  const [webgl, setWebgl] = React.useState<boolean | null>(null);
  const [announce, setAnnounce] = React.useState("");
  const yaw = React.useRef<Yaw>({ target: 0, current: 0 });

  const p = getProduct(id) ?? TRY_ON_PRODUCTS[0]!;
  const top = getTop(outfit.top);
  const worn = (s: Slot) => (outfit[s] ? getProduct(outfit[s]!) : undefined);
  const sizeOf = (x: Product) => sizes[x.id] ?? defaultSize(x);
  const list = inCategory(category);
  const index = Math.max(0, list.findIndex((x) => x.id === p.id));
  // Pastilles de couleur : même coupe pour un haut, même catégorie sinon.
  const variants = PRODUCTS.filter((x) => (slotOf(p) === "top" ? x.garment === p.garment : x.category === p.category));
  const pieces = SLOT_ORDER.map((s) => worn(s)).filter((x): x is Product => !!x);
  // « Complétez le look » : un article pour un emplacement encore vide.
  const suggestion = PRODUCTS.find((x) => !outfit[slotOf(x)]);

  React.useEffect(() => { setWebgl(hasWebGL()); }, []);

  const choose = React.useCallback((next: string) => {
    const item = getProduct(next);
    if (!item) return;
    // La transition garde la tenue actuelle affichée pendant le chargement du nouveau modèle.
    React.startTransition(() => {
      setId(next);
      setOutfit((o) => ({ ...o, [slotOf(item)]: next }));
    });
    setAnnounce(`${SLOT_LABEL[slotOf(item)]} : ${item.name}, ${formatPrice(item.price)}`);
    window.history.replaceState(null, "", `/essayage?product=${next}`);
  }, []);

  const chooseCategory = (c: Category) => {
    setCategory(c);
    const inCat = inCategory(c);
    if (inCat.some((x) => x.id === id)) return;
    // Rayon déjà porté : on met en avant la pièce de la tenue, sinon on essaie la première.
    const already = inCat.find((x) => outfit[slotOf(x)] === x.id);
    if (already) setId(already.id);
    else if (inCat[0]) choose(inCat[0].id);
  };

  /** Retire une pièce facultative de la tenue (l'avatar reprend son jean, ses chaussures, ou reste tête nue). */
  const takeOff = (s: Exclude<Slot, "top">) => {
    React.startTransition(() => setOutfit((o) => {
      const next = { ...o };
      delete next[s];
      return next;
    }));
    if (outfit[s] === id) setId(outfit.top);
    setAnnounce(`${SLOT_LABEL[s]} retiré`);
  };

  const addOutfit = () => {
    for (const x of pieces) add(x.id, sizeOf(x));
    setDrawer(true);
  };

  const step = (d: number) => choose(at(list, index + d).id);

  const turnTo = (v: View) => {
    const y = yaw.current;
    const angle = VIEWS[v];
    const turns = Math.round((y.current - angle) / (Math.PI * 2));
    y.target = angle + turns * Math.PI * 2;
    setView(v);
    setAutoRotate(false);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.target !== e.currentTarget) return;
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      e.preventDefault();
      step(e.key === "ArrowRight" ? 1 : -1);
    }
  };

  const fallback = (
    <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-4 p-6 text-center">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={p.image} alt={p.name} className="max-h-[55%] object-contain" />
      <p role="alert" className="max-w-sm rounded-xl bg-white/60 p-3 text-sm text-stone-700">
        La 3D n&apos;est pas disponible sur cet appareil (WebGL désactivé ou non pris en charge). Voici la photo de l&apos;article.
      </p>
    </div>
  );

  const left = list.length > 1 ? [at(list, index - 2), at(list, index - 1)] : [];
  const right = list.length > 1 ? [at(list, index + 1), at(list, index + 2)] : [];

  return (
    <section
      aria-label="Cabine d'essayage 3D"
      tabIndex={0}
      onKeyDown={onKeyDown}
      className="relative h-[calc(100svh-4rem)] min-h-[640px] overflow-clip outline-none"
    >
      <Decor />

      {/* Personne 3D */}
      {webgl === null ? <SceneLoading /> : webgl ? (
        <SceneBoundary fallback={fallback}>
          <TryOnScene
            gender={gender}
            garment={top.garment}
            productKey={top.id}
            color={top.color}
            image={top.image}
            kind={top.kind}
            weave={top.weave}
            collar={top.collar}
            pants={worn("bottom")?.color}
            shoes={worn("shoes")?.color}
            cap={worn("cap")?.color}
            framing={slotOf(p) === "cap" ? "head" : slotOf(p) === "shoes" ? "feet" : "full"}
            yaw={yaw}
            autoRotate={autoRotate}
            reduced={reduced}
            onInteract={() => { setAutoRotate(false); setView(null); }}
            onError={() => { console.error("Essayage 3D : contexte WebGL perdu"); setWebgl(false); }}
          />
        </SceneBoundary>
      ) : fallback}

      <p aria-live="polite" className="sr-only">{announce}</p>

      {/* Filtres */}
      <div role="tablist" aria-label="Catégories" className={`${glass} absolute left-1/2 top-4 z-20 flex -translate-x-1/2 gap-1 rounded-full p-1`}>
        {CATEGORIES.map((c) => (
          <button
            key={c}
            type="button"
            role="tab"
            aria-selected={category === c}
            onClick={() => chooseCategory(c)}
            className={`rounded-full px-3 py-1.5 text-xs transition sm:px-4 ${category === c ? "bg-white text-stone-900 shadow-sm" : "text-stone-700 hover:text-stone-950"}`}
          >
            {c}
          </button>
        ))}
      </div>

      {/* Tenue portée : colonne à droite, pour laisser la tête et les pieds visibles */}
      <div role="group" aria-label="Ma tenue" className={`${glass} absolute right-[3%] top-1/2 z-20 flex -translate-y-1/2 flex-col items-center gap-1.5 rounded-3xl p-1.5 max-md:right-2`}>
        <span className="pt-1 text-[9px] uppercase tracking-[0.14em] text-stone-600">Tenue</span>
        {SLOT_ORDER.map((s) => {
          const x = worn(s);
          return (
            <div key={s} className="relative">
              {x ? (
                <button
                  type="button"
                  onClick={() => setId(x.id)}
                  aria-label={`${SLOT_LABEL[s]} : ${x.name}`}
                  title={`${SLOT_LABEL[s]} : ${x.name}`}
                  className={`block size-11 overflow-hidden rounded-2xl bg-white transition ${x.id === p.id ? "ring-2 ring-stone-900" : "opacity-90 hover:opacity-100"}`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={x.image} alt="" className="size-full object-cover" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => chooseCategory(DEPARTMENTS.find((d) => SLOT_OF_DEPT[d.id] === s)!.label)}
                  aria-label={`Choisir ${SLOT_LABEL[s].toLowerCase()}`}
                  title={`Ajouter : ${SLOT_LABEL[s].toLowerCase()}`}
                  className="grid size-11 place-items-center rounded-2xl border border-dashed border-stone-500/50 text-[9px] leading-tight text-stone-600 hover:bg-white/50"
                >
                  + {SLOT_LABEL[s]}
                </button>
              )}
              {x && s !== "top" && (
                <button type="button" onClick={() => takeOff(s)} aria-label={`Retirer ${x.name}`} className="absolute -right-1 -top-1 grid size-4 place-items-center rounded-full bg-stone-900 text-[10px] leading-none text-white hover:bg-stone-700">×</button>
              )}
            </div>
          );
        })}
        {pieces.length > 1 && (
          <button type="button" onClick={addOutfit} title={`Ajouter toute la tenue (${formatPrice(pieces.reduce((t, x) => t + x.price, 0))})`} className="mt-0.5 rounded-full bg-stone-900 px-2 py-1.5 text-[10px] font-medium leading-tight text-white hover:bg-stone-800">
            Tout<br />ajouter
          </button>
        )}
      </div>

      {/* Menu vertical : personne et vues */}
      <div className={`${glass} absolute left-[13%] top-1/2 z-20 flex -translate-y-1/2 flex-col items-center gap-1 rounded-full p-1.5 max-md:left-3`}>
        {(["femme", "homme"] as Gender[]).map((g) => (
          <button
            key={g}
            type="button"
            aria-pressed={gender === g}
            aria-label={g === "femme" ? "Essayer sur une femme" : "Essayer sur un homme"}
            title={g === "femme" ? "Femme" : "Homme"}
            onClick={() => React.startTransition(() => setGender(g))}
            className={`size-9 rounded-full text-xs font-medium transition ${gender === g ? "bg-stone-900 text-white" : "text-stone-700 hover:bg-white/60"}`}
          >
            {g === "femme" ? "F" : "H"}
          </button>
        ))}
        <span className="my-1 h-px w-6 bg-stone-400/40" />
        {(Object.keys(VIEWS) as View[]).map((v) => (
          <button
            key={v}
            type="button"
            aria-pressed={view === v}
            onClick={() => turnTo(v)}
            title={`Vue de ${v}`}
            className={`size-9 rounded-full text-[10px] capitalize transition ${view === v ? "bg-white text-stone-900 shadow-sm" : "text-stone-700 hover:bg-white/60"}`}
          >
            {v}
          </button>
        ))}
        <button
          type="button"
          aria-pressed={autoRotate}
          onClick={() => { setAutoRotate((a) => !a); setView(null); }}
          title="Rotation automatique"
          aria-label="Rotation automatique"
          className={`size-9 rounded-full text-base transition ${autoRotate ? "bg-white text-stone-900 shadow-sm" : "text-stone-700 hover:bg-white/60"}`}
        >
          ⟳
        </button>
      </div>

      {/* Cartes produits de part et d'autre de la personne */}
      <div className="pointer-events-none absolute inset-x-0 top-[22%] z-20 hidden items-center justify-between px-[max(3%,calc(50%-560px))] lg:flex">
        <div className="flex items-center gap-3 pl-[10%] [&>*]:pointer-events-auto">
          {left.map((x, i) => <ProductCard key={`l-${x.id}-${i}`} p={x} size={i === 0 ? "sm" : "lg"} onClick={() => choose(x.id)} />)}
        </div>
        <div className="flex items-center gap-3 pr-20 [&>*]:pointer-events-auto">
          {right.map((x, i) => <ProductCard key={`r-${x.id}-${i}`} p={x} size={i === 0 ? "lg" : "sm"} onClick={() => choose(x.id)} />)}
        </div>
      </div>

      {/* Flèches */}
      {list.length > 1 && (
        <>
          <button type="button" onClick={() => step(-1)} aria-label="Article précédent" className={`${glass} absolute left-[calc(50%-min(22vw,260px))] top-[48%] z-20 grid size-10 -translate-x-1/2 place-items-center rounded-full text-stone-800 hover:bg-white/60 max-lg:left-[22%]`}>‹</button>
          <button type="button" onClick={() => step(1)} aria-label="Article suivant" className={`${glass} absolute left-[calc(50%+min(22vw,260px))] top-[48%] z-20 grid size-10 -translate-x-1/2 place-items-center rounded-full text-stone-800 hover:bg-white/60 max-lg:left-[78%]`}>›</button>
        </>
      )}

      {/* Barre d'achat */}
      <div className={`${glass} absolute bottom-4 left-1/2 z-20 flex w-[min(94%,760px)] -translate-x-1/2 flex-wrap items-center gap-x-5 gap-y-3 rounded-2xl px-4 py-3`}>
        <div className="flex min-w-0 flex-1 items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={p.image} alt="" className="size-12 shrink-0 rounded-lg bg-white/70 object-contain" />
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-stone-900">{p.name}</p>
            <p className="text-xs text-stone-700">{formatPrice(p.price)}</p>
          </div>
        </div>

        <div className="flex items-center gap-1.5" aria-label="Position dans la sélection">
          {list.map((x) => (
            <button
              key={x.id}
              type="button"
              onClick={() => choose(x.id)}
              aria-label={x.name}
              aria-current={x.id === p.id}
              className={`h-1.5 rounded-full transition-all ${x.id === p.id ? "w-5 bg-stone-900" : "w-1.5 bg-stone-500/50 hover:bg-stone-700"}`}
            />
          ))}
        </div>

        <div className="flex items-center gap-1" role="radiogroup" aria-label="Taille">
          {p.sizes.map((s) => (
            <button
              key={s}
              type="button"
              role="radio"
              aria-checked={sizeOf(p) === s}
              onClick={() => setSizes((all) => ({ ...all, [p.id]: s }))}
              className={`h-8 min-w-8 rounded-full px-2 text-xs transition ${sizeOf(p) === s ? "bg-stone-900 text-white" : "bg-white/50 text-stone-800 hover:bg-white"}`}
            >
              {s}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <span className="hidden text-[11px] text-stone-700 sm:inline">{p.colorName}</span>
          {variants.map((v) => (
            <button
              key={v.id}
              type="button"
              onClick={() => choose(v.id)}
              aria-label={`${v.name}`}
              aria-pressed={v.id === p.id}
              title={v.colorName}
              style={{ backgroundColor: v.color }}
              className={`size-5 rounded-full border border-black/10 ${v.id === p.id ? "ring-2 ring-stone-900 ring-offset-2 ring-offset-[#ead8bd]" : ""}`}
            />
          ))}
        </div>

        <button
          type="button"
          onClick={() => { add(p.id, sizeOf(p)); setDrawer(true); }}
          className="rounded-full bg-stone-900 px-5 py-2.5 text-xs font-medium text-white transition hover:bg-stone-800"
        >
          Ajouter au panier{count > 0 ? ` · ${count}` : ""}
        </button>
      </div>

      <p className="absolute bottom-[5.8rem] left-1/2 z-10 -translate-x-1/2 text-[10px] text-stone-600/80 max-sm:hidden">
        Glissez pour tourner · Aperçu 3D, l&apos;article réel peut différer
      </p>

      <CartDrawer open={drawer} onClose={() => setDrawer(false)} suggestion={suggestion} onTry={choose} />
    </section>
  );
}
