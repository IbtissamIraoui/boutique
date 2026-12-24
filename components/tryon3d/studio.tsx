"use client";

import dynamic from "next/dynamic";
import * as React from "react";
import { useCart } from "@/components/cart-provider";
import { defaultSize, DEPARTMENTS, departmentOf, formatPrice, getProduct, PRODUCTS, slotOf, TRY_ON_PRODUCTS, type Product, type Slot } from "@/lib/products";
import type { Gender } from "@/lib/tryon3d/avatar-assets";
import { CartDrawer } from "./cart-drawer";
import { Decor } from "./decor";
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

function SceneLoading() {
  return (
    <div role="status" className="absolute inset-0 z-10 flex items-center justify-center">
      <span className="animate-pulse rounded-full bg-[#f4ecdf] px-4 py-2 text-[13px] text-[#1f2a25]">Préparation de la cabine…</span>
    </div>
  );
}

/** Panneau posé sur le mur : couleur de la chaux, lisible sur le vert comme sur la terre cuite. */
const panel = "bg-[#f4ecdf] text-[#1f2a25] shadow-[0_10px_30px_#0c161266]";
const focus = "outline-none focus-visible:ring-2 focus-visible:ring-[#d9b266] focus-visible:ring-offset-2 focus-visible:ring-offset-[#1f3029]";

/** Les photos des hauts sont détourées, avec leur cintre ; les autres sont des images pleines. */
const hasHanger = (p: Product) => p.image.startsWith("/cdn/");

/** Article suspendu à la tringle. */
function Hanging({ p, near, onClick }: { p: Product; near: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`Essayer ${p.name}, ${formatPrice(p.price)}`}
      className={`${focus} group flex origin-top flex-col items-center rounded-md transition-transform duration-300 hover:rotate-2 ${near ? "w-[min(56%,20.5vh)]" : "w-[min(44%,16.5vh)]"}`}
    >
      {hasHanger(p) ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={p.image} alt="" className="-mt-1 aspect-[645/850] w-full object-cover object-top drop-shadow-[0_14px_14px_#0c161280]" />
      ) : (
        <span className="flex aspect-[645/850] w-full flex-col items-center">
          <span className="h-8 w-px bg-[#d9b266]" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={p.image} alt="" style={{ objectPosition: p.focus }} className="min-h-0 w-[86%] flex-1 border-[5px] border-[#f4ecdf] object-cover shadow-[0_14px_18px_#0c161280]" />
        </span>
      )}
      {/* La couleur se voit : on ne garde que le nom de la coupe. */}
      <span className="mt-2 whitespace-nowrap text-[13px] leading-snug text-[#f4ecdf]">{p.name.split(" · ")[0]}</span>
      <span className="mt-0.5 text-[13px] font-medium text-[#e5c47f]">{formatPrice(p.price)}</span>
    </button>
  );
}

function Rail({ side, items, onChoose, onStep }: { side: "left" | "right"; items: Product[]; onChoose: (id: string) => void; onStep: () => void }) {
  if (items.length === 0) return null;
  const left = side === "left";
  return (
    <div className={`absolute top-[9%] z-20 hidden w-[min(27%,24rem)] lg:block ${left ? "left-[9%]" : "right-[3%]"}`}>
      <div className="h-[7px] rounded-full bg-[linear-gradient(180deg,#f0d598,#c79a4b_45%,#80592080)] shadow-[0_6px_8px_#0c161266]" />
      <div className="flex items-start justify-evenly gap-2 px-3">
        {items.map((x, i) => <Hanging key={`${x.id}-${i}`} p={x} near={left ? i === items.length - 1 : i === 0} onClick={() => onChoose(x.id)} />)}
      </div>
      <button
        type="button"
        onClick={onStep}
        aria-label={left ? "Article précédent" : "Article suivant"}
        className={`${focus} absolute -top-[1.15rem] grid size-10 place-items-center rounded-full bg-[#d9b266] text-[#1f3029] transition hover:bg-[#ecd092] ${left ? "-left-5" : "-right-5"}`}
      >
        <Chevron flip={left} />
      </button>
    </div>
  );
}

const Chevron = ({ flip }: { flip?: boolean }) => (
  <svg aria-hidden width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={flip ? "-scale-x-100" : ""}><path d="m6 3 5 5-5 5" /></svg>
);

const SLOT_ICON: Record<Slot, string> = {
  cap: "M4 14a8 8 0 0 1 14-5.3M4 14h11m-11 0c0 1 .6 2 2 2h9m0-2c3 0 5 .5 6 2-2 .6-4 .4-6 0m0-2V9",
  top: "m8 4-5 3 1.5 4L7 10v10h10V10l2.500 1L21 7l-5-3c-.8 1.600-2.200 2.400-4 2.400S8.800 5.600 8 4Z",
  bottom: "M7 3h10l1 18h-4.500L12 10l-1.500 11H6L7 3Zm0 4h10",
  shoes: "M3 8c1 1 3 1.500 5 .500L13 13c1.500 1 4 1 6 1.500 1.500.500 2 1.500 2 3.500H3V8Zm0 7h18",
};
const SlotIcon = ({ slot }: { slot: Slot }) => (
  <svg aria-hidden width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" strokeLinecap="round"><path d={SLOT_ICON[slot]} /></svg>
);

/** Choix exclusif sous forme de boutons accolés. */
function Segments<T extends string>({ label, options, value, onChange, stacked }: { stacked?: boolean; label: string; options: { id: T; label: string; aria: string }[]; value: T | null; onChange: (v: T) => void }) {
  return (
    <div role="group" aria-label={label} className={`${panel} inline-flex p-1 ${stacked ? "rounded-full max-lg:flex-col max-lg:rounded-xl" : "rounded-full"}`}>
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          aria-pressed={value === o.id}
          aria-label={o.aria}
          title={o.aria}
          onClick={() => onChange(o.id)}
          className={`${focus} h-9 rounded-full px-3.5 text-[13px] transition ${stacked ? "max-lg:h-11 max-lg:rounded-lg max-lg:px-2" : ""} ${value === o.id ? "bg-[#2f473d] text-[#f4ecdf]" : "hover:bg-[#e6d8c2]"}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** Hauteur d'un élément, suivie quand il change (la barre d'achat passe sur plusieurs lignes sur téléphone). */
function useHeight<T extends HTMLElement>(initial: number) {
  const ref = React.useRef<T>(null);
  const [height, setHeight] = React.useState(initial);
  React.useEffect(() => {
    if (!ref.current) return;
    const el = ref.current;
    const o = new ResizeObserver(() => setHeight(el.offsetHeight));
    o.observe(el);
    return () => o.disconnect();
  }, []);
  return [ref, height] as const;
}

const at = <T,>(list: T[], i: number) => list[((i % list.length) + list.length) % list.length]!;

export function TryOnStudio({ initialId }: { initialId: string }) {
  const { add } = useCart();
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
  const [bar, barHeight] = useHeight<HTMLDivElement>(96);
  const [tools, toolsHeight] = useHeight<HTMLDivElement>(52);
  const strip = React.useRef<HTMLDivElement>(null);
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

  // Téléphone : l'article choisi reste visible dans la bande de vignettes.
  React.useEffect(() => {
    const box = strip.current, el = box?.querySelector<HTMLElement>("[aria-pressed=true]");
    if (box && el) box.scrollTo({ left: el.offsetLeft - box.clientWidth / 2 + el.clientWidth / 2, behavior: "smooth" });
  }, [id, category]);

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
      <p role="alert" className="max-w-sm rounded-lg bg-[#f4ecdf] p-3 text-sm text-[#1f2a25]">
        La 3D n&apos;est pas disponible sur cet appareil (WebGL désactivé ou non pris en charge). Voici la photo de l&apos;article.
      </p>
    </div>
  );

  // Tringles : deux articles avant, deux après, sans répéter le même quand le rayon est court.
  const right = [1, 2].map((d) => at(list, index + d)).filter((x, i, all) => x.id !== p.id && all.indexOf(x) === i);
  const left = [-2, -1].map((d) => at(list, index + d)).filter((x, i, all) => x.id !== p.id && !right.includes(x) && all.indexOf(x) === i);

  return (
    <section
      aria-label="Cabine d'essayage 3D"
      tabIndex={0}
      onKeyDown={onKeyDown}
      className="relative h-[calc(100svh-5.9rem)] min-h-[600px] overflow-clip outline-none"
      style={{ "--sol": `${barHeight + 62}px` } as React.CSSProperties}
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
            insets={{ top: toolsHeight + 44, bottom: barHeight + 18 }}
            yaw={yaw}
            autoRotate={autoRotate}
            reduced={reduced}
            onInteract={() => { setAutoRotate(false); setView(null); }}
            onError={() => { console.error("Essayage 3D : contexte WebGL perdu"); setWebgl(false); }}
          />
        </SceneBoundary>
      ) : fallback}

      <p aria-live="polite" className="sr-only">{announce}</p>

      {/* Rayons, et sur téléphone le choix de la personne */}
      <div ref={tools} className="absolute inset-x-0 top-0 z-20 flex flex-col items-center gap-2 pt-3">
        <div role="tablist" aria-label="Rayons" className={`${panel} flex max-w-[calc(100%-1.5rem)] overflow-x-auto rounded-full p-1 [scrollbar-width:none]`}>
          {CATEGORIES.map((c) => (
            <button
              key={c}
              type="button"
              role="tab"
              aria-selected={category === c}
              onClick={() => chooseCategory(c)}
              className={`${focus} h-9 shrink-0 rounded-full px-3 text-[13px] transition sm:px-4 ${category === c ? "bg-[#2f473d] text-[#f4ecdf]" : "hover:bg-[#e6d8c2]"}`}
            >
              {c}
            </button>
          ))}
        </div>
      </div>

      <Rail side="left" items={left} onChoose={choose} onStep={() => step(-1)} />
      <Rail side="right" items={right} onChoose={choose} onStep={() => step(1)} />

      {/* Comment on regarde : la personne et l'angle */}
      <div className="absolute left-3 z-20 flex flex-col items-start gap-2 lg:left-[9%]" style={{ bottom: barHeight + 34 }}>
        <Segments
          stacked
          label="Essayer sur"
          options={[{ id: "femme", label: "Femme", aria: "Essayer sur une femme" }, { id: "homme", label: "Homme", aria: "Essayer sur un homme" }]}
          value={gender}
          onChange={(g: Gender) => React.startTransition(() => setGender(g))}
        />
        <div className="flex items-center gap-2">
          <div className="max-lg:hidden"><Segments
            label="Vue"
            options={[{ id: "face", label: "Face", aria: "Vue de face" }, { id: "profil", label: "Profil", aria: "Vue de profil" }, { id: "dos", label: "Dos", aria: "Vue de dos" }]}
            value={view}
            onChange={turnTo}
          /></div>
          <button
            type="button"
            aria-pressed={autoRotate}
            onClick={() => { setAutoRotate((a) => !a); setView(null); }}
            title="Rotation automatique"
            aria-label="Rotation automatique"
            className={`${focus} grid size-11 place-items-center rounded-full transition ${autoRotate ? "bg-[#d9b266] text-[#1f3029]" : `${panel} hover:bg-white`}`}
          >
            <svg aria-hidden width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M20 12a8 8 0 1 1-2.600-5.900M20 3v4.500h-4.500" /></svg>
          </button>
        </div>
      </div>

      {/* Ce qu'on porte */}
      <div role="group" aria-label="Ma tenue" className="absolute right-3 z-20 flex flex-col gap-2 lg:right-[3%] lg:w-[min(27%,24rem)] lg:rounded-xl lg:bg-[#1f3029]/70 lg:p-3" style={{ bottom: barHeight + 34 }}>
        <div className="flex items-baseline justify-between text-[#f4ecdf] max-lg:hidden">
          <span className="font-serif text-xl">Ma tenue</span>
          <span className="text-sm tabular-nums">{formatPrice(pieces.reduce((t, x) => t + x.price, 0))}</span>
        </div>
        <div className="flex gap-2 max-lg:flex-col">
          {SLOT_ORDER.map((s) => {
            const x = worn(s);
            const box = "size-11 rounded-lg lg:h-16 lg:w-full";
            return (
              <div key={s} className="relative lg:flex-1">
                {x ? (
                  <button type="button" onClick={() => setId(x.id)} aria-label={`${SLOT_LABEL[s]} : ${x.name}`} title={x.name} className={`${focus} ${box} block overflow-hidden bg-[#f4ecdf] ${x.id === p.id ? "ring-2 ring-[#d9b266]" : ""}`}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={x.image} alt="" style={{ objectPosition: x.focus }} className={`size-full ${hasHanger(x) ? "object-contain p-1" : "object-cover"}`} />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => chooseCategory(DEPARTMENTS.find((d) => SLOT_OF_DEPT[d.id] === s)!.label)}
                    aria-label={`Choisir ${SLOT_LABEL[s].toLowerCase()}`}
                    title={`Choisir : ${SLOT_LABEL[s].toLowerCase()}`}
                    className={`${focus} ${box} grid place-items-center border border-dashed border-[#d9b266]/70 bg-[#1f3029]/60 text-[#e5c47f] transition hover:bg-[#1f3029]`}
                  >
                    <SlotIcon slot={s} />
                  </button>
                )}
                {x && s !== "top" && (
                  <button type="button" onClick={() => takeOff(s)} aria-label={`Retirer ${x.name}`} className={`${focus} absolute -right-2 -top-2 grid size-6 place-items-center rounded-full bg-[#a8573b] text-sm leading-none text-white hover:bg-[#8d4329]`}>×</button>
                )}
              </div>
            );
          })}
        </div>
        {pieces.length > 1 && (
          <button type="button" onClick={addOutfit} aria-label="Ajouter toute la tenue au panier" className={`${focus} h-10 rounded-lg bg-[#d9b266] text-[13px] font-medium text-[#1f3029] transition hover:bg-[#ecd092] max-lg:h-11 max-lg:w-11 max-lg:text-[11px] max-lg:leading-tight`}>
            <span className="max-lg:hidden">Ajouter la tenue</span><span className="lg:hidden">Tout ajouter</span>
          </button>
        )}
      </div>

      {/* Achat */}
      <div ref={bar} className={`${panel} absolute inset-x-3 bottom-3 z-20 rounded-xl lg:inset-x-[max(3%,calc(50%-32rem))]`}>
        {/* Téléphone et tablette : les articles défilent ici, à la place des tringles */}
        <div ref={strip} className="relative flex gap-2 overflow-x-auto border-b border-[#1f2a25]/10 p-2 [scrollbar-width:none] lg:hidden">
          {list.map((x) => (
            <button key={x.id} type="button" onClick={() => choose(x.id)} aria-pressed={x.id === p.id} aria-label={`Essayer ${x.name}, ${formatPrice(x.price)}`} className={`${focus} h-16 w-14 shrink-0 overflow-hidden rounded-md bg-white ${x.id === p.id ? "ring-2 ring-inset ring-[#a8573b]" : ""}`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={x.image} alt="" loading="lazy" style={{ objectPosition: x.focus }} className={`size-full ${hasHanger(x) ? "object-contain p-1" : "object-cover"}`} />
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-x-6 gap-y-3 px-4 py-3 lg:flex-nowrap lg:px-6 lg:py-4">
          <div className="flex min-w-0 flex-1 items-baseline justify-between gap-4 max-lg:basis-full lg:block">
            <p className="truncate font-serif text-xl leading-tight lg:text-2xl">{p.name}</p>
            <p className="shrink-0 text-[15px] tabular-nums">{formatPrice(p.price)}</p>
          </div>

          {variants.length > 1 && (
            <div role="group" aria-label="Couleur" className="flex items-center gap-2.5">
              {variants.map((v) => (
                <button key={v.id} type="button" onClick={() => choose(v.id)} aria-label={v.name} aria-pressed={v.id === p.id} title={v.colorName} style={{ backgroundColor: v.color }} className={`${focus} size-7 rounded-full border border-[#1f2a25]/25 ${v.id === p.id ? "ring-2 ring-[#1f2a25] ring-offset-2 ring-offset-[#f4ecdf]" : ""}`} />
              ))}
            </div>
          )}

          <div className="flex gap-1" role="radiogroup" aria-label="Taille">
            {p.sizes.map((s) => (
              <button key={s} type="button" role="radio" aria-checked={sizeOf(p) === s} onClick={() => setSizes((all) => ({ ...all, [p.id]: s }))} className={`${focus} h-10 min-w-10 rounded-lg px-2 text-sm transition max-sm:h-9 max-sm:min-w-9 ${sizeOf(p) === s ? "bg-[#2f473d] text-[#f4ecdf]" : "hover:bg-[#e6d8c2]"}`}>
                {s}
              </button>
            ))}
          </div>

          <button type="button" onClick={() => { add(p.id, sizeOf(p)); setDrawer(true); }} className={`${focus} h-11 shrink-0 rounded-lg bg-[#a8573b] px-6 text-sm font-medium text-white transition hover:bg-[#8d4329] max-lg:flex-1 max-lg:px-3`}>
            Ajouter au panier
          </button>
        </div>
      </div>

      <CartDrawer open={drawer} onClose={() => setDrawer(false)} suggestion={suggestion} onTry={choose} />
    </section>
  );
}
