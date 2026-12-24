/**
 * Col de chemise et de polo, construit autour du cou de l'avatar.
 *
 * Le col est une bande : un pied vertical contre le cou, un pli, puis un tombant qui descend
 * et se pose sur les épaules. Tout est mesuré sur l'avatar, donc le même code sert aux deux silhouettes.
 * Unités : centimètres, y vers le haut, z vers l'avant. Angle 0 = devant.
 */

export type CollarStyle = "chemise" | "polo";

type Shape = {
  /** Hauteur du pied, derrière et devant. */
  standBack: number;
  standFront: number;
  /** Longueur du tombant, derrière et à la pointe. */
  fallBack: number;
  fallFront: number;
  /** Écartement des pointes (radians). */
  spread: number;
  /** Évasement du tombant (0 = plaqué). */
  flare: number;
};

export const COLLARS: Record<CollarStyle, Shape> = {
  chemise: { standBack: 3.4, standFront: 2.3, fallBack: 4.4, fallFront: 7.6, spread: 0.5, flare: 0.3 },
  polo: { standBack: 2.7, standFront: 1.7, fallBack: 4, fallFront: 6.2, spread: 0.42, flare: 0.42 },
};

export const ACROSS = 96;
const STAND_ROWS = 5;
const FALL_ROWS = 16;
const HEM_ROWS = 2;
/** Points par colonne : pied, tombant, puis retour de l'ourlet (donne une épaisseur au bord). */
export const ROWS = STAND_ROWS + FALL_ROWS + HEM_ROWS + 1;

const ANGLES = 72;
const STEP_Y = 0.4;

export type NeckProfile = {
  /** Distance du cou (axe) à la surface de l'avatar, vêtement compris. */
  radius: (angle: number, y: number) => number;
  /** Hauteur de l'encolure du vêtement. */
  neckline: (angle: number) => number;
  /** Hauteur de la base du cou. */
  root: (angle: number) => number;
};

const wrap = (i: number, n: number) => ((i % n) + n) % n;

function smoothRing(ring: number[], passes: number) {
  let r = ring;
  for (let p = 0; p < passes; p++) r = r.map((v, i) => (r[wrap(i - 1, r.length)] + 2 * v + r[wrap(i + 1, r.length)]) / 4);
  return r;
}

/**
 * Mesure la surface autour du cou en lançant des rayons horizontaux depuis son axe.
 * @param triangles sommets (x, y, z) × 3 par triangle
 * @param isBody    pour chaque triangle : corps (vêtement) ou tête et cou
 */
export function measureNeck(triangles: Float32Array, isBody: Uint8Array, axis: { y: number; z: number }): NeckProfile {
  const y0 = axis.y - 18, rows = Math.ceil(32 / STEP_Y);
  const radius = new Float32Array(ANGLES * rows);
  const body = new Uint8Array(ANGLES * rows);
  const near: number[] = [];
  for (let t = 0; t < isBody.length; t++) {
    const p = t * 9;
    let keep = false;
    for (let k = 0; k < 9; k += 3) {
      const y = triangles[p + k + 1];
      if (y > y0 - 6 && y < y0 + 38 && Math.hypot(triangles[p + k], triangles[p + k + 2] - axis.z) < 32) keep = true;
    }
    if (keep) near.push(t);
  }
  for (let a = 0; a < ANGLES; a++) {
    const ang = (a / ANGLES) * Math.PI * 2, dx = Math.sin(ang), dz = Math.cos(ang);
    for (const t of near) {
      // Dans le repère du rayon : s = distance le long du rayon, n = écart de côté.
      const p = t * 9;
      const s: number[] = [], n: number[] = [], h: number[] = [];
      for (let k = 0; k < 9; k += 3) {
        const x = triangles[p + k], z = triangles[p + k + 2] - axis.z;
        s.push(x * dx + z * dz); n.push(x * dz - z * dx); h.push(triangles[p + k + 1]);
      }
      if (Math.min(...n) > 0 || Math.max(...n) < 0 || Math.max(...s) < 0) continue;
      // Segment du triangle dans le plan vertical du rayon.
      const cut: [number, number][] = [];
      for (let i = 0; i < 3; i++) {
        const j = (i + 1) % 3;
        if (n[i] === n[j] || n[i] * n[j] > 0) continue;
        const f = n[i] / (n[i] - n[j]);
        cut.push([s[i] + (s[j] - s[i]) * f, h[i] + (h[j] - h[i]) * f]);
      }
      if (cut.length < 2) continue;
      const [lo, hi] = cut[0][1] < cut[1][1] ? [cut[0], cut[1]] : [cut[1], cut[0]];
      for (let r = Math.max(0, Math.ceil((lo[1] - y0) / STEP_Y)); r < rows && y0 + r * STEP_Y <= hi[1]; r++) {
        const f = hi[1] === lo[1] ? 0 : (y0 + r * STEP_Y - lo[1]) / (hi[1] - lo[1]);
        const d = lo[0] + (hi[0] - lo[0]) * f, c = a * rows + r;
        if (d > radius[c]) { radius[c] = d; body[c] = isBody[t]; }
      }
    }
  }

  // Encolure : point le plus haut où le vêtement est la surface extérieure.
  let line = Array.from({ length: ANGLES }, (_, a) => {
    for (let r = rows - 1; r >= 0; r--) if (body[a * rows + r] && radius[a * rows + r] < 18) return y0 + r * STEP_Y;
    return NaN;
  });
  // Base du cou : là où il s'évase vers les épaules. Un col s'y pose, même si le vêtement d'origine est décolleté.
  const root = smoothRing(Array.from({ length: ANGLES }, (_, a) => {
    const row = (y: number) => Math.min(rows - 1, Math.max(0, Math.round((y - y0) / STEP_Y)));
    let slim = Infinity, from = 0;
    for (let r = row(axis.y - 3); r <= row(axis.y + 8); r++) {
      if (radius[a * rows + r] > 0 && radius[a * rows + r] < slim) { slim = radius[a * rows + r]; from = r; }
    }
    // On descend depuis le point le plus fin (au-dessus, c'est la mâchoire qui s'élargit).
    for (let r = from; r >= 0; r--) if (radius[a * rows + r] > slim + 1.6) return y0 + r * STEP_Y;
    return axis.y;
  }), 6);
  const known = line.filter((v) => !Number.isNaN(v));
  const mean = known.length ? known.reduce((s, v) => s + v, 0) / known.length : axis.y;
  line = smoothRing(line.map((v) => (Number.isNaN(v) ? mean : v)), 6);

  const ringAt = (angle: number) => {
    const f = wrap((angle / (Math.PI * 2)) * ANGLES, ANGLES), i = Math.floor(f);
    return { i, j: (i + 1) % ANGLES, k: f - i };
  };
  return {
    radius: (angle, y) => {
      const { i, j, k } = ringAt(angle);
      const g = Math.min(rows - 1.001, Math.max(0, (y - y0) / STEP_Y)), r = Math.floor(g), q = g - r;
      const at = (a: number) => radius[a * rows + r] * (1 - q) + radius[a * rows + r + 1] * q;
      return at(i) * (1 - k) + at(j) * k;
    },
    neckline: (angle) => {
      const { i, j, k } = ringAt(angle);
      return line[i] * (1 - k) + line[j] * k;
    },
    root: (angle) => {
      const { i, j, k } = ringAt(angle);
      return root[i] * (1 - k) + root[j] * k;
    },
  };
}

/** Le vêtement d'origine laisse-t-il le haut du buste découvert ? */
function isLowCut(neck: NeckProfile) {
  let gap = 0;
  for (let i = 0; i < 24; i++) gap = Math.max(gap, neck.root((i / 24) * Math.PI * 2) - neck.neckline((i / 24) * Math.PI * 2));
  return gap > 2.5;
}

/** Hauteur où se pose le col : l'encolure du vêtement, ou la base du cou si elle est trop basse. */
const seatOf = (neck: NeckProfile) => (isLowCut(neck) ? (a: number) => Math.max(neck.neckline(a), neck.root(a)) : neck.neckline);

/**
 * Empiècement : tissu qui couvre la peau entre la base du cou et un décolleté.
 * Rend `null` si le vêtement monte déjà jusqu'au cou.
 */
export function buildYoke(neck: NeckProfile, axisZ: number, ease: number) {
  const rows = 14, angles = Array.from({ length: ACROSS + 1 }, (_, u) => (u / ACROSS) * Math.PI * 2);
  if (!isLowCut(neck)) return null;
  const seat = seatOf(neck);
  const positions = new Float32Array(angles.length * (rows + 1) * 3);
  const uvs = new Float32Array(angles.length * (rows + 1) * 2);
  const index: number[] = [];
  // Rayons lissés d'un angle à l'autre : la mesure brute dessine de faux plis verticaux.
  const spot = (a: number, v: number) => {
    const top = seat(a) + 0.4, bottom = neck.neckline(a) - 1.6;
    return top + ((bottom - top) * v) / rows;
  };
  const smooth = Array.from({ length: rows + 1 }, (_, v) => {
    const raw = angles.slice(0, ACROSS).map((a) => neck.radius(a, spot(a, v)));
    return smoothRing(raw, 10).map((r, i) => Math.max(r, raw[i] - 0.1));
  });
  angles.forEach((a, u) => {
    for (let v = 0; v <= rows; v++) {
      // Le bas glisse sous le vêtement, qui est lui-même décollé du corps de `ease`.
      const y = spot(a, v);
      const r = smooth[v][u % ACROSS] + 0.25 + ease * 0.25 * (1 - v / rows), o = u * (rows + 1) + v;
      positions.set([Math.sin(a) * r, y, axisZ + Math.cos(a) * r], o * 3);
      uvs.set([u / ACROSS, 0.3 + (0.5 * v) / rows], o * 2);
      if (u < ACROSS && v < rows) index.push(o, o + rows + 1, o + 1, o + rows + 1, o + rows + 2, o + 1);
    }
  });
  return { positions, uvs, index };
}

export type CollarMesh = {
  positions: Float32Array;
  uvs: Float32Array;
  index: number[];
  /** Ombre portée du col sur le vêtement : ruban qui longe le bord, `alpha` de 1 (sous le col) à 0. */
  shadow: { positions: Float32Array; alpha: Float32Array; index: number[] };
  /** Emplacement des boutons : pied de col, puis les deux pointes. */
  buttons: { band: [number, number, number]; tips: [number, number, number][]; placket: [number, number, number] };
};

/**
 * @param scale taille de la silhouette (1 = homme)
 * @param ease  épaisseur du vêtement sous le col (cm)
 */
export function buildCollar(neck: NeckProfile, axisZ: number, style: CollarStyle, scale: number, ease: number): CollarMesh {
  const S = COLLARS[style];
  const seat = seatOf(neck);
  const gap = 0.45;
  // Distance entre la peau et le tombant : il passe par-dessus le vêtement (et l'empiècement s'il y en a un).
  const over = ease + (isLowCut(neck) ? 0.75 : 0.65);
  // colonnes[u][v] = [angle, y, rayon]
  const cols: [number, number, number][][] = [];
  for (let u = 0; u <= ACROSS; u++) {
    const f = u / ACROSS;
    const angle = f * Math.PI * 2;
    const back = (1 - Math.cos(angle)) / 2; // 0 devant, 1 derrière
    const t = Math.min(f, 1 - f) * 2; // 0 à l'ouverture, 1 dans la nuque
    const tip = Math.max(0, 1 - t / 0.36) ** 1.6;
    const side = f < 0.5 ? 1 : -1;

    // Le pied démarre sous l'encolure, davantage devant où le col s'ouvre.
    const under = 0.7 + 1.1 * (1 - back) ** 4;
    const base = seat(angle) - under;
    const height = (S.standFront + (S.standBack - S.standFront) * back) * scale + under;
    const col: [number, number, number][] = [];
    let r = 0;
    for (let v = 0; v <= STAND_ROWS; v++) {
      const y = base + (height * v) / STAND_ROWS;
      // Rayon le plus grand sur la hauteur du segment : entre deux points, la bande est droite et couperait un creux.
      r = 0;
      for (const dy of [-0.8, -0.4, 0, 0.4, 0.8]) r = Math.max(r, neck.radius(angle, y + dy * (height / STAND_ROWS)) + gap);
      // Le bas du pied rentre sous le vêtement : pas d'arête visible sous l'ouverture.
      col.push([angle, y, v === 0 ? r - gap + 0.02 : r]);
    }
    // Tombant : on descend pas à pas ; quand on touche le vêtement, on glisse dessus.
    const length = (S.fallBack + (S.fallFront - S.fallBack) * tip) * scale;
    const path: [number, number, number][] = [[angle, base + height + 0.12, r + 0.28]];
    const walked = [0];
    let y = base + height + 0.12, d = r + 0.28, s = 0;
    for (let k = 0; k < 400 && s < length; k++) {
      const a = angle + side * S.spread * tip * Math.min(1, s / length);
      const ny = y - 0.06;
      const nd = Math.max(d + 0.06 * S.flare, neck.radius(a, ny) + over);
      const prev = path[path.length - 1];
      s += Math.hypot(ny - y, nd - d, (a - prev[0]) * nd);
      y = ny; d = nd;
      path.push([a, y, d]);
      walked.push(s);
    }
    for (let v = 1; v <= FALL_ROWS; v++) {
      const want = (length * v) / FALL_ROWS;
      let k = 1;
      while (k < walked.length - 1 && walked[k] < want) k++;
      const q = Math.min(1, Math.max(0, (want - walked[k - 1]) / Math.max(1e-6, walked[k] - walked[k - 1])));
      const A = path[k - 1], B = path[k];
      col.push([A[0] + (B[0] - A[0]) * q, A[1] + (B[1] - A[1]) * q, A[2] + (B[2] - A[2]) * q]);
    }
    cols.push(col);
  }

  // Lissage d'une colonne à l'autre (la surface mesurée est anguleuse) ; l'ouverture devant reste nette.
  const n = STAND_ROWS + FALL_ROWS + 1;
  for (let pass = 0; pass < 5; pass++) {
    const old = cols.map((c) => c.map((p) => [...p]));
    for (let u = 1; u < ACROSS; u++) {
      for (let v = 0; v < n; v++) for (const k of [1, 2]) cols[u][v][k] = (old[u - 1][v][k] + 2 * old[u][v][k] + old[u + 1][v][k]) / 4;
    }
  }

  const positions = new Float32Array((ACROSS + 1) * ROWS * 3);
  const uvs = new Float32Array((ACROSS + 1) * ROWS * 2);
  const at = ([a, y, r]: number[]): [number, number, number] => [Math.sin(a) * r, y, axisZ + Math.cos(a) * r];
  for (let u = 0; u <= ACROSS; u++) {
    for (let v = 0; v < ROWS; v++) {
      const c = cols[u];
      const last = c[n - 1];
      // Ourlet : le bord se retourne sous le tombant.
      const p = v < n ? c[v] : [last[0], last[1] + 0.12 * (v - n), last[2] - 0.17 * (v - n + 1)];
      const o = u * ROWS + v;
      positions.set(at(p), o * 3);
      uvs[o * 2] = u / ACROSS;
      uvs[o * 2 + 1] = v <= STAND_ROWS ? 0 : Math.min(1, (v - STAND_ROWS) / FALL_ROWS);
    }
  }
  const index: number[] = [];
  for (let u = 0; u < ACROSS; u++) {
    for (let v = 0; v < ROWS - 1; v++) {
      const p = u * ROWS + v, q = p + ROWS;
      index.push(p, q, p + 1, q, q + 1, p + 1);
    }
  }
  // Ombre : on suit le bord (devant, bas, devant) et on s'en écarte en glissant sur le vêtement.
  const rim: { p: number[]; turn: number }[] = [];
  for (let v = STAND_ROWS + 2; v < n - 1; v++) rim.push({ p: cols[0][v], turn: -1 });
  for (let u = 0; u <= ACROSS; u++) rim.push({ p: cols[u][n - 1], turn: 0 });
  for (let v = n - 2; v > STAND_ROWS + 1; v--) rim.push({ p: cols[ACROSS][v], turn: 1 });
  const width = 1.5 * scale, bands = 5, skin = over - 0.25;
  const shadowPos: number[] = [], alpha: number[] = [], shadowIndex: number[] = [];
  rim.forEach(({ p, turn }, i) => {
    let [a, y] = p, d = Math.min(p[2] - 0.12, Math.max(neck.radius(p[0], p[1]) + skin, p[2] - 0.6));
    shadowPos.push(...at([a, y, d])); alpha.push(1);
    for (let k = 1; k < bands; k++) {
      for (let s = 0, g = 0; s < width / (bands - 1) && g < 40; g++) {
        const na = a + (turn * 0.06) / d, ny = turn ? y - 0.01 : y - 0.05;
        const nd = Math.max(d - 0.05, neck.radius(na, ny) + skin);
        s += Math.hypot(ny - y, nd - d, (na - a) * d);
        a = na; y = ny; d = nd;
      }
      shadowPos.push(...at([a, y, d])); alpha.push((1 - k / (bands - 1)) ** 1.5);
    }
    if (i < rim.length - 1) {
      for (let k = 0; k < bands - 1; k++) { const o = i * bands + k; shadowIndex.push(o, o + bands, o + 1, o + bands, o + bands + 1, o + 1); }
    }
  });
  const lift = ([a, y, r]: number[], up: number, out: number) => at([a, y + up, r + out]);
  const inner = (u: number) => cols[u][n - 3];
  return {
    positions, uvs, index,
    shadow: { positions: new Float32Array(shadowPos), alpha: new Float32Array(alpha), index: shadowIndex },
    buttons: {
      band: lift(cols[0][3], 0, 0.12),
      placket: at([0, seat(0) - 5.5 * scale, neck.radius(0, seat(0) - 5.5 * scale) + ease + 0.25]),
      tips: [lift(inner(1), 0, 0.12), lift(inner(ACROSS - 1), 0, 0.12)],
    },
  };
}
