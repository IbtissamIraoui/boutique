/**
 * Extrait d'une photo produit (fond transparent) ce qui distingue le vêtement d'un tissu uni :
 * logo, broderie, impression, boutons, coutures de poche…
 * Le résultat (RGBA) est ensuite plaqué sur le devant du vêtement de l'avatar.
 */

export type PrintOptions = {
  /** Haut du buste dans la photo, en fraction de la hauteur du vêtement (sous les épaules). */
  top: number;
  /** En dessous de cette fraction, on garde les détails ; au-dessus (col, capuche, cintre) on les ignore. */
  cut: number;
  /** Part de la largeur retirée de chaque côté (manches). */
  side: number;
  /** Écart de couleur (0–441) à partir duquel un pixel compte comme un détail. */
  threshold: number;
  /**
   * Opacité (0–1) des détails qui ne sont que le tissu assombri : ombre du col, des cordons, couture.
   * Plaqués tels quels, ils font des traits noirs ; l'avatar a déjà ses propres ombres.
   */
  shade: number;
};

export type PrintKind = "tee" | "polo" | "knit" | "hoodie" | "shirt";

export const PRINT_OPTIONS: Record<PrintKind, PrintOptions> = {
  tee: { top: 0.08, cut: 0.235, side: 0.22, threshold: 34, shade: 1 },
  // Le col et la patte du polo sont modélisés en 3D : on ne garde que la broderie.
  polo: { top: 0.08, cut: 0.35, side: 0.22, threshold: 34, shade: 0 },
  knit: { top: 0.08, cut: 0.235, side: 0.22, threshold: 34, shade: 0.35 },
  // Le col de la chemise est déjà modelé par l'avatar : on part sous les pointes du col.
  shirt: { top: 0.08, cut: 0.32, side: 0.22, threshold: 34, shade: 0.4 },
  // Capuche : on part sous les cordons (modélisés en 3D) et on ne garde que les détails francs (le logo).
  hoodie: { top: 0.12, cut: 0.355, side: 0.22, threshold: 60, shade: 0.3 },
};

export type Rgba = { data: Uint8ClampedArray; width: number; height: number };

function median(values: number[]) {
  if (values.length === 0) return 0;
  const s = [...values].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)];
}

/** Le pixel est-il la couleur du tissu en plus sombre (une ombre), et non une autre couleur (un logo) ? */
function isShade(r: number, g: number, b: number, mr: number, mg: number, mb: number) {
  const t = (r + g + b) / Math.max(1, mr + mg + mb);
  if (t >= 1 || t < 0.3) return false; // plus clair, ou bien trop sombre pour une ombre : vrai détail
  return Math.hypot(r - mr * t, g - mg * t, b - mb * t) < 26;
}

/**
 * Où plaquer le motif : rectangle (fractions de la texture) à l'intérieur de la zone `front`.
 * Un logo est réduit autour de son centre pour tenir sur le buste sans fuir sur les côtés ;
 * une rangée de boutons garde toute sa hauteur.
 */
export function placePrint(print: Rgba, front: { x0: number; x1: number; y0: number; y1: number }, scale: number, lift = 0) {
  const { data, width, height } = print;
  let top = height, bottom = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (data[(y * width + x) * 4 + 3] > 90) { if (y < top) top = y; bottom = y; break; }
    }
  }
  const w = (front.x1 - front.x0) * scale;
  const h = front.y1 - front.y0;
  const x = (front.x0 + front.x1 - w) / 2;
  if (bottom < 0 || (bottom - top) / height > 0.45) return { x, y: front.y0, w, h };
  const center = (top + bottom) / 2 / height;
  return { x, y: front.y0 + center * h * (1 - scale) - lift, w, h: h * scale };
}

/** Motif extrait, avec la couleur moyenne du tissu photographié. */
export type ExtractedPrint = Rgba & { fabric: [number, number, number] };

export function extractPrint(img: Rgba, opt: PrintOptions): ExtractedPrint | null {
  const { data, width, height } = img;
  let x0 = width, x1 = -1, y0 = height, y1 = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (data[(y * width + x) * 4 + 3] > 128) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
    }
  }
  if (x1 < 0) return null;
  const w = x1 - x0, h = y1 - y0;
  const cx0 = Math.round(x0 + opt.side * w), cx1 = Math.round(x1 - opt.side * w);
  const cy0 = Math.round(y0 + opt.top * h), cy1 = Math.round(y1 - 0.02 * h);
  const cutY = y0 + opt.cut * h;
  const cw = cx1 - cx0, ch = cy1 - cy0;
  if (cw <= 0 || ch <= 0) return null;

  // Couleur du tissu : médiane de la zone (un logo n'occupe qu'une petite partie).
  const rs: number[] = [], gs: number[] = [], bs: number[] = [];
  for (let y = cy0; y < cy1; y += 3) {
    for (let x = cx0; x < cx1; x += 3) {
      const p = (y * width + x) * 4;
      if (data[p + 3] > 128) { rs.push(data[p]); gs.push(data[p + 1]); bs.push(data[p + 2]); }
    }
  }
  const mr = median(rs), mg = median(gs), mb = median(bs);

  const out = new Uint8ClampedArray(cw * ch * 4);
  const fadeW = 0.05 * cw;
  for (let y = 0; y < ch; y++) {
    const sy = cy0 + y;
    if (sy < cutY) continue;
    for (let x = 0; x < cw; x++) {
      const p = (sy * width + cx0 + x) * 4;
      const a = data[p + 3] / 255;
      if (a === 0) continue;
      const d = Math.hypot(data[p] - mr, data[p + 1] - mg, data[p + 2] - mb);
      let alpha = Math.min(1, Math.max(0, (d - opt.threshold) / 30)) * a;
      // Fondu sur les bords latéraux : évite d'emporter les coutures des emmanchures.
      const edge = Math.min(x, cw - 1 - x);
      if (edge < fadeW) alpha *= edge / fadeW;
      // shade = 0 : tout ce qui est plus sombre que le tissu est ignoré (il ne reste que les motifs clairs).
      if (opt.shade === 0 && data[p] + data[p + 1] + data[p + 2] < mr + mg + mb) continue;
      if (opt.shade < 1 && isShade(data[p], data[p + 1], data[p + 2], mr, mg, mb)) alpha *= opt.shade;
      if (alpha <= 0.02) continue;
      const q = (y * cw + x) * 4;
      out[q] = data[p];
      out[q + 1] = data[p + 1];
      out[q + 2] = data[p + 2];
      out[q + 3] = Math.round(alpha * 255);
    }
  }
  return { data: out, width: cw, height: ch, fabric: [mr, mg, mb] };
}
