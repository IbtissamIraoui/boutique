/**
 * Carte d'ampleur du vêtement : 1 là où le corps est couvert de tissu, 0 sur la peau,
 * avec une transition douce (col, poignets, ourlet) pour que le tissu décollé ne forme pas de marche.
 * Elle est lue dans le shader du corps pour pousser la surface vers l'extérieur.
 */

/**
 * @param covered non nul pour chaque pixel de vêtement (texture carrée `size`×`size`, ligne 0 en haut)
 * @param used non nul pour chaque pixel utilisé par le corps ; les vides entre les morceaux de la texture
 *   sont ignorés, sinon les deux bords d'une couture ne seraient pas décollés pareil (fissure)
 * @param out taille de la carte produite
 * @param blur rayon du flou (en pixels de la carte)
 * @returns valeurs 0–255, ligne 0 en BAS (ordre des UV / des textures WebGL)
 */
export function easeMap(covered: ArrayLike<number>, used: ArrayLike<number>, size: number, out = 128, blur = 2): Uint8Array {
  const cell = size / out;
  // 1. Part de tissu parmi les pixels utilisés de chaque case (-1 : case vide).
  let grid = new Float32Array(out * out);
  const count = new Float32Array(out * out);
  for (let y = 0; y < size; y++) {
    const gy = Math.min(out - 1, Math.floor(y / cell));
    for (let x = 0; x < size; x++) {
      const i = y * size + x;
      if (!used[i] && !covered[i]) continue;
      const g = gy * out + Math.min(out - 1, Math.floor(x / cell));
      count[g] += 1;
      if (covered[i]) grid[g] += 1;
    }
  }
  for (let i = 0; i < grid.length; i++) grid[i] = count[i] ? grid[i] / count[i] : -1;

  // Les cases vides prennent la valeur de leurs voisines (dilatation).
  for (let iter = 0; iter < blur + 2; iter++) {
    const next = grid.slice();
    for (let y = 0; y < out; y++) {
      for (let x = 0; x < out; x++) {
        if (grid[y * out + x] >= 0) continue;
        let sum = 0, n = 0;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const xx = x + dx, yy = y + dy;
          if (xx < 0 || yy < 0 || xx >= out || yy >= out) continue;
          const v = grid[yy * out + xx];
          if (v >= 0) { sum += v; n++; }
        }
        if (n) next[y * out + x] = sum / n;
      }
    }
    grid = next;
  }
  for (let i = 0; i < grid.length; i++) if (grid[i] < 0) grid[i] = 0;

  // 2. Flou en boîte (horizontal puis vertical).
  const pass = (src: Float32Array, dx: number, dy: number) => {
    const dst = new Float32Array(src.length);
    for (let y = 0; y < out; y++) {
      for (let x = 0; x < out; x++) {
        let sum = 0, n = 0;
        for (let k = -blur; k <= blur; k++) {
          const xx = x + k * dx, yy = y + k * dy;
          if (xx < 0 || yy < 0 || xx >= out || yy >= out) continue;
          sum += src[yy * out + xx];
          n++;
        }
        dst[y * out + x] = sum / n;
      }
    }
    return dst;
  };
  grid = pass(pass(grid, 1, 0), 0, 1);

  // 3. Retournement vertical pour l'ordre des UV.
  const res = new Uint8Array(out * out);
  for (let y = 0; y < out; y++) {
    for (let x = 0; x < out; x++) res[(out - 1 - y) * out + x] = Math.round(Math.min(1, grid[y * out + x]) * 255);
  }
  return res;
}

/**
 * Décalage de chaque sommet (direction × ampleur 0–1), calculé une fois sur le processeur.
 * Les sommets dupliqués d'une couture (même position, UV/normales différentes) reçoivent exactement
 * le même décalage : moyenne des normales et ampleur maximale — aucune fissure ne peut s'ouvrir.
 *
 * @param map carte produite par `easeMap` (ligne 0 = v 0)
 * @param include sommets concernés (les autres — tête, cheveux — restent à 0) ; tous si absent
 */
export function easeOffsets(
  position: ArrayLike<number>,
  normal: ArrayLike<number>,
  uv: ArrayLike<number>,
  map: Uint8Array,
  out: number,
  include?: ArrayLike<number>,
): Float32Array {
  const count = position.length / 3;
  const sample = (u: number, v: number) => {
    const x = Math.min(out - 1, Math.max(0, u * out - 0.5));
    const y = Math.min(out - 1, Math.max(0, v * out - 0.5));
    const x0 = Math.floor(x), y0 = Math.floor(y), x1 = Math.min(out - 1, x0 + 1), y1 = Math.min(out - 1, y0 + 1);
    const fx = x - x0, fy = y - y0;
    const a = map[y0 * out + x0] * (1 - fx) + map[y0 * out + x1] * fx;
    const b = map[y1 * out + x0] * (1 - fx) + map[y1 * out + x1] * fx;
    return (a * (1 - fy) + b * fy) / 255;
  };

  // Regroupe les sommets par position.
  const groups = new Map<string, { n: [number, number, number]; e: number; ids: number[] }>();
  for (let i = 0; i < count; i++) {
    if (include && !include[i]) continue;
    const key = `${Math.round(position[i * 3] * 100)},${Math.round(position[i * 3 + 1] * 100)},${Math.round(position[i * 3 + 2] * 100)}`;
    let g = groups.get(key);
    if (!g) groups.set(key, (g = { n: [0, 0, 0], e: 0, ids: [] }));
    g.n[0] += normal[i * 3];
    g.n[1] += normal[i * 3 + 1];
    g.n[2] += normal[i * 3 + 2];
    g.e = Math.max(g.e, sample(uv[i * 2], uv[i * 2 + 1]));
    g.ids.push(i);
  }

  const res = new Float32Array(count * 3);
  for (const g of groups.values()) {
    const len = Math.hypot(g.n[0], g.n[1], g.n[2]) || 1;
    for (const i of g.ids) {
      res[i * 3] = (g.n[0] / len) * g.e;
      res[i * 3 + 1] = (g.n[1] / len) * g.e;
      res[i * 3 + 2] = (g.n[2] / len) * g.e;
    }
  }
  return res;
}
