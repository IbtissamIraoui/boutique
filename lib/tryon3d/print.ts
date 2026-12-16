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
};

export type PrintKind = "tee" | "knit" | "hoodie" | "shirt";

export const PRINT_OPTIONS: Record<PrintKind, PrintOptions> = {
  tee: { top: 0.08, cut: 0.2, side: 0.22, threshold: 34 },
  knit: { top: 0.08, cut: 0.2, side: 0.22, threshold: 34 },
  // Le col de la chemise est déjà modelé par l'avatar : on part sous le col.
  shirt: { top: 0.08, cut: 0.26, side: 0.22, threshold: 34 },
  // Capuche : on ne garde que les détails francs (le logo), pas les cordons ni les coutures.
  hoodie: { top: 0.12, cut: 0.25, side: 0.22, threshold: 60 },
};

export type Rgba = { data: Uint8ClampedArray; width: number; height: number };

function median(values: number[]) {
  if (values.length === 0) return 0;
  const s = [...values].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)];
}

export function extractPrint(img: Rgba, opt: PrintOptions): Rgba | null {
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
      if (alpha <= 0.02) continue;
      const q = (y * cw + x) * 4;
      out[q] = data[p];
      out[q + 1] = data[p + 1];
      out[q + 2] = data[p + 2];
      out[q + 3] = Math.round(alpha * 255);
    }
  }
  return { data: out, width: cw, height: ch };
}
