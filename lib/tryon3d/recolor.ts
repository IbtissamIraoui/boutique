/**
 * Recoloration du vêtement directement dans la texture de l'avatar.
 *
 * La texture d'origine contient un vêtement photographié (plis, coutures, ombres).
 * Un masque préparé hors ligne (scripts/avatar/build_rocketbox.py) indique ses pixels.
 * Pour chaque produit, on remplace leur teinte par celle du produit en gardant la
 * luminosité relative de chaque pixel : les plis restent, seule la couleur change.
 */

export const Kind = { Other: 0, Fabric: 1, Trim: 2 } as const;
export type Kind = (typeof Kind)[keyof typeof Kind];

export type GarmentMask = {
  base: Uint8ClampedArray; // texture d'origine (RGBA)
  kind: Uint8Array;
  lum: Float32Array;
  meanFabric: number;
  meanTrim: number;
};

export const luminance = (r: number, g: number, b: number) => 0.2126 * r + 0.7152 * g + 0.0722 * b;

/** Valeur du masque PNG -> type de pixel (0 autre, 128 tissu, 255 bordure). */
export const kindFromMaskValue = (v: number): Kind => (v > 191 ? Kind.Trim : v > 64 ? Kind.Fabric : Kind.Other);

/**
 * @param color texture du corps (RGBA)
 * @param mask  masque en niveaux de gris, même taille (seul le canal rouge est lu)
 */
export function prepareGarment(color: Uint8ClampedArray, mask: Uint8ClampedArray): GarmentMask {
  const n = color.length / 4;
  if (mask.length !== color.length) throw new Error("Texture et masque de tailles différentes");
  const kind = new Uint8Array(n);
  const lum = new Float32Array(n);
  let sumF = 0, cntF = 0, sumT = 0, cntT = 0;
  for (let i = 0; i < n; i++) {
    const k = kindFromMaskValue(mask[i * 4]);
    if (k === Kind.Other) continue;
    const l = luminance(color[i * 4], color[i * 4 + 1], color[i * 4 + 2]);
    kind[i] = k;
    lum[i] = l;
    if (k === Kind.Fabric) { sumF += l; cntF++; } else { sumT += l; cntT++; }
  }
  return { base: color, kind, lum, meanFabric: cntF ? sumF / cntF : 128, meanTrim: cntT ? sumT / cntT : 180 };
}

export const hexToRgb = (hex: string): [number, number, number] => {
  const v = parseInt(hex.replace("#", ""), 16);
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
};

/** Écrit dans `out` (RGBA, même taille) la texture recolorée avec la couleur du produit. */
export function recolor(mask: GarmentMask, hex: string, out: Uint8ClampedArray) {
  const [cr, cg, cb] = hexToRgb(hex);
  // Bordures (col, ourlets) : même couleur, légèrement plus sombre, comme une bord-côte.
  const tr = cr * 0.9, tg = cg * 0.9, tb = cb * 0.9;
  // Les couleurs très claires saturent vite : on réduit un peu le contraste des plis pour elles.
  const gamma = luminance(cr, cg, cb) > 200 ? 0.7 : 0.85;
  const src = mask.base;
  for (let i = 0, n = mask.kind.length; i < n; i++) {
    const k = mask.kind[i], p = i * 4;
    if (k === Kind.Other) {
      out[p] = src[p]; out[p + 1] = src[p + 1]; out[p + 2] = src[p + 2]; out[p + 3] = 255;
      continue;
    }
    const ratio = Math.pow(mask.lum[i] / (k === Kind.Fabric ? mask.meanFabric : mask.meanTrim), gamma);
    const fabric = k === Kind.Fabric;
    out[p] = Math.min(255, (fabric ? cr : tr) * ratio);
    out[p + 1] = Math.min(255, (fabric ? cg : tg) * ratio);
    out[p + 2] = Math.min(255, (fabric ? cb : tb) * ratio);
    out[p + 3] = 255;
  }
}

/* ---------- Pantalon et chaussures ---------- */

/**
 * Jambes de l'avatar : un second masque (scripts/avatar/build_leg_masks.py) marque le pantalon (85)
 * et les chaussures (170) peints dans la même texture. Sans article choisi, ils gardent leur aspect d'origine.
 */
export const LegKind = { Other: 0, Pants: 1, Shoes: 2 } as const;
export type LegKind = (typeof LegKind)[keyof typeof LegKind];

export type LegsMask = { kind: Uint8Array; lum: Float32Array; meanPants: number; meanShoes: number };

export const legKindFromMaskValue = (v: number): LegKind => (v > 127 ? LegKind.Shoes : v > 42 ? LegKind.Pants : LegKind.Other);

export function prepareLegs(color: Uint8ClampedArray, mask: Uint8ClampedArray): LegsMask {
  const n = color.length / 4;
  if (mask.length !== color.length) throw new Error("Texture et masque de tailles différentes");
  const kind = new Uint8Array(n);
  const lum = new Float32Array(n);
  let sumP = 0, cntP = 0, sumS = 0, cntS = 0;
  for (let i = 0; i < n; i++) {
    const k = legKindFromMaskValue(mask[i * 4]);
    if (k === LegKind.Other) continue;
    const l = luminance(color[i * 4], color[i * 4 + 1], color[i * 4 + 2]);
    kind[i] = k;
    lum[i] = l;
    if (k === LegKind.Pants) { sumP += l; cntP++; } else { sumS += l; cntS++; }
  }
  return { kind, lum, meanPants: cntP ? sumP / cntP : 80, meanShoes: cntS ? sumS / cntS : 120 };
}

/**
 * Recolore pantalon et/ou chaussures dans `out` (déjà rempli par `recolor`).
 * Une couleur absente laisse la zone telle quelle.
 */
export function recolorLegs(legs: LegsMask, out: Uint8ClampedArray, pants?: string, shoes?: string) {
  if (!pants && !shoes) return;
  const P = pants ? hexToRgb(pants) : null;
  const S = shoes ? hexToRgb(shoes) : null;
  // Le denim d'origine est très marqué (délavages, moustaches) : on garde les plis mais on resserre
  // le contraste autour de la teinte moyenne, d'autant plus que la couleur est claire.
  const contrast = (c: [number, number, number] | null, light: number, dark: number) => (c && luminance(...c) > 170 ? light : dark);
  const kp = contrast(P, 0.35, 0.6);
  const ks = contrast(S, 0.45, 0.8);
  for (let i = 0, n = legs.kind.length; i < n; i++) {
    const k = legs.kind[i];
    if (k === LegKind.Other) continue;
    const c = k === LegKind.Pants ? P : S;
    if (!c) continue;
    const raw = legs.lum[i] / (k === LegKind.Pants ? legs.meanPants : legs.meanShoes);
    const ratio = Math.max(0.15, 1 + (Math.min(raw, 3) - 1) * (k === LegKind.Pants ? kp : ks));
    const p = i * 4;
    out[p] = Math.min(255, c[0] * ratio);
    out[p + 1] = Math.min(255, c[1] * ratio);
    out[p + 2] = Math.min(255, c[2] * ratio);
  }
}
