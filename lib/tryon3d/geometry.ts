/**
 * Géométrie procédurale partagée par le mannequin et les vêtements.
 * Le buste est un profil (rayon, hauteur) tourné autour de l'axe Y (LatheGeometry),
 * puis aplati en profondeur et sculpté (poitrine, fessiers). Les vêtements réutilisent
 * le même profil, décalé vers l'extérieur de l'aisance : ils épousent donc toujours le corps.
 */
import * as THREE from "three";
import { NECK_EASE, type BodyLayout } from "./body-config";

const V = (r: number, y: number) => new THREE.Vector2(r, y);
const smooth = (t: number) => t * t * (3 - 2 * t);
const clamp01 = (t: number) => Math.min(1, Math.max(0, t));

/** Points de contrôle du profil du buste, de l'entrejambe jusqu'à la base du cou. */
export function torsoControlPoints(b: BodyLayout) {
  const sw = b.shoulderWidth;
  return [
    V(0, b.crotchY - 0.012),
    V(b.hips * 0.62, b.crotchY),
    V(b.hips * 0.93, b.crotchY + b.hipRise * 0.55),
    V(b.hips, b.hipY),
    V(b.hips * 0.55 + b.waist * 0.45, b.hipY + b.hipToWaist * 0.5),
    V(b.waist, b.waistY),
    V((b.waist + b.chest) / 2, b.waistY + b.waistToChest * 0.5),
    V(b.chest, b.chestY),
    V(b.chest * 0.45 + sw * 0.55, b.chestY + b.chestToShoulder * 0.55),
    // pointe d'épaule arrondie, puis ligne d'épaule en pente douce (≈ 22°) jusqu'à la base du cou
    V(sw * 0.97, b.shoulderY - 0.016),
    V(sw * 0.9, b.shoulderY + 0.004),
    V(sw * 0.62, b.shoulderY + 0.018),
    V(b.neck * 1.4, b.neckBaseY - 0.004),
    V(b.neck * 1.015, b.neckBaseY + 0.008),
    V(b.neck, b.neckBaseY + 0.02),
    V(0, b.neckBaseY + 0.022),
  ];
}

/** Profil lissé (Catmull-Rom) échantillonné à pas réguliers. */
export function torsoProfile(b: BodyLayout, samples = 160) {
  return new THREE.SplineCurve(torsoControlPoints(b)).getSpacedPoints(samples);
}

/** Décale un profil le long de sa normale, d'une distance qui peut varier avec la hauteur. */
export function offsetProfile(points: THREE.Vector2[], d: number | ((y: number) => number)) {
  const dist = typeof d === "number" ? () => d : d;
  return points.map((p, i) => {
    const a = points[Math.max(0, i - 1)]!;
    const c = points[Math.min(points.length - 1, i + 1)]!;
    const t = c.clone().sub(a);
    const n = V(t.y, -t.x);
    if (n.lengthSq() < 1e-12) return p.clone();
    n.normalize().multiplyScalar(dist(p.y));
    return V(Math.max(0, p.x + n.x), p.y + n.y);
  });
}

/**
 * Interpolation cubique monotone (Fritsch–Carlson) entre des clés (hauteur, valeur) :
 * pente continue, sans plateau à chaque clé ni dépassement (qui créeraient des bourrelets).
 */
function smoothKeys(keys: [number, number][], y: number) {
  const n = keys.length;
  if (y <= keys[0]![0]) return keys[0]![1];
  if (y >= keys[n - 1]![0]) return keys[n - 1]![1];
  const h: number[] = [];
  const s: number[] = [];
  for (let i = 0; i < n - 1; i++) {
    h.push(keys[i + 1]![0] - keys[i]![0]);
    s.push((keys[i + 1]![1] - keys[i]![1]) / h[i]!);
  }
  const m: number[] = [s[0]!];
  for (let i = 1; i < n - 1; i++) m.push(s[i - 1]! * s[i]! <= 0 ? 0 : (s[i - 1]! + s[i]!) / 2);
  m.push(s[n - 2]!);
  for (let i = 0; i < n - 1; i++) {
    if (s[i] === 0) { m[i] = 0; m[i + 1] = 0; continue; }
    const a = m[i]! / s[i]!;
    const c = m[i + 1]! / s[i]!;
    const q = a * a + c * c;
    if (q > 9) { const t = 3 / Math.sqrt(q); m[i] = t * a * s[i]!; m[i + 1] = t * c * s[i]!; }
  }
  let i = 0;
  while (y > keys[i + 1]![0]) i++;
  const t = (y - keys[i]![0]) / h[i]!;
  const t2 = t * t;
  const t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * keys[i]![1] + (t3 - 2 * t2 + t) * h[i]! * m[i]!
    + (-2 * t3 + 3 * t2) * keys[i + 1]![1] + (t3 - t2) * h[i]! * m[i + 1]!;
}

const bodyRadiusCache = new WeakMap<BodyLayout, THREE.Vector2[]>();
/** Rayon du buste nu à une hauteur donnée. */
function bodyRadius(b: BodyLayout, y: number) {
  let pts = bodyRadiusCache.get(b);
  if (!pts) {
    pts = torsoProfile(b, 200).filter((p, i, a) => i === 0 || p.y > a[i - 1]!.y);
    bodyRadiusCache.set(b, pts);
  }
  return radiusAt(pts, y);
}

/**
 * Ratio profondeur / largeur du buste à une hauteur donnée (1 = section ronde, au cou).
 * `profile` : profil d'un vêtement, pour que son devant recule lui aussi régulièrement jusqu'au col.
 */
export function depthAt(b: BodyLayout, y: number, profile?: THREE.Vector2[]) {
  const radius = (yy: number) => (profile ? radiusAt(profile, yy) : bodyRadius(b, yy));
  const y0 = b.shoulderY - 0.012;
  const y1 = b.neckBaseY + 0.008;
  if (y <= y0) {
    return smoothKeys([
      [b.crotchY, b.depth.hips * 1.02],
      [b.hipY, b.depth.hips],
      [b.waistY, b.depth.waist],
      [b.chestY, b.depth.chest],
      [y0, b.depth.shoulders],
    ], y);
  }
  if (y >= y1) return 1;
  // Entre l'épaule et le cou, le rayon diminue vite. On fixe directement la position du devant
  // (recul régulier de l'épaule jusqu'au cou) et on en déduit le ratio : aucun bourrelet possible.
  const z0 = radius(y0) * b.depth.shoulders;
  const z1 = radius(y1);
  const t = (y - y0) / (y1 - y0);
  const z = z0 + (z1 - z0) * t;
  return Math.min(1, Math.max(b.depth.shoulders, z / Math.max(1e-4, radius(y))));
}

/**
 * Sculpte un point du buste : aplatissement, relief de poitrine à l'avant, fessiers à l'arrière.
 * `drape` : pour un vêtement, le tissu passe d'un relief à l'autre sans creux et retombe droit.
 */
export function shapePoint(b: BodyLayout, x: number, y: number, z: number, drape: boolean, profile?: THREE.Vector2[]) {
  const r = Math.hypot(x, z);
  let nz = z * depthAt(b, y, profile);
  if (r < 1e-6) return nz;
  const c = z / r;
  const ax = Math.abs(x);
  if (c > 0) {
    const bustY = b.chestY + (b.type === "femme" ? 0.004 : 0.02);
    const sy = drape ? (y < bustY ? 0.13 : 0.075) : 0.055;
    const gy = Math.exp(-(((y - bustY) / sy) ** 2));
    const gx = drape
      ? Math.exp(-((Math.max(0, ax - b.bustOffsetX) / 0.05) ** 2))
      : Math.exp(-(((ax - b.bustOffsetX) / 0.048) ** 2));
    nz += b.bust * gy * gx * c * c;
  } else {
    const gluteY = b.hipY - 0.01;
    const sy = drape && y < gluteY ? 0.16 : 0.07;
    const gy = Math.exp(-(((y - gluteY) / sy) ** 2));
    const gx = Math.exp(-((Math.max(0, ax - 0.06) / 0.06) ** 2));
    nz -= b.glutes * gy * gx * c * c;
  }
  return nz;
}

/** Ourlet arrondi : sous les hanches, le devant remonte de `curve` (plus long au dos et sur les côtés). */
export type Hem = { hipY: number; drop: number; curve: number };

function hemY(y: number, x: number, z: number, hem: Hem) {
  if (y >= hem.hipY || hem.curve <= 0 || hem.drop <= 0) return y;
  const r = Math.hypot(x, z);
  const c = r > 1e-6 ? Math.max(0, z / r) : 0;
  const k = Math.min(0.9, hem.curve / hem.drop) * c * c;
  return hem.hipY - (hem.hipY - y) * (1 - k);
}

/** Applique ourlet et sculpture à une géométrie de révolution, puis recalcule des normales lisses. */
export function shapeLathe(geo: THREE.BufferGeometry, b: BodyLayout, drape: boolean, columns: number, rows: number, closed: boolean, hem?: Hem, profile?: THREE.Vector2[]) {
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const y = hem ? hemY(pos.getY(i), x, z, hem) : pos.getY(i);
    pos.setY(i, y);
    pos.setZ(i, shapePoint(b, x, y, z, drape, profile));
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  if (closed) fixLatheSeam(geo, columns, rows);
  return geo;
}

/** Une révolution complète a une couture : on y moyenne les normales pour la rendre invisible. */
export function fixLatheSeam(geo: THREE.BufferGeometry, segments: number, rows: number) {
  const n = geo.attributes.normal as THREE.BufferAttribute;
  const a = new THREE.Vector3();
  const c = new THREE.Vector3();
  for (let j = 0; j < rows; j++) {
    const i0 = j;
    const i1 = segments * rows + j;
    a.fromBufferAttribute(n, i0);
    c.fromBufferAttribute(n, i1);
    a.add(c).normalize();
    n.setXYZ(i0, a.x, a.y, a.z);
    n.setXYZ(i1, a.x, a.y, a.z);
  }
  n.needsUpdate = true;
}

/** Révolution (couture placée dans le dos par défaut). φ = 0 est le devant (+Z). */
export function lathe(points: THREE.Vector2[], segments = 72, phiStart = Math.PI, phiLength = Math.PI * 2) {
  return new THREE.LatheGeometry(points, segments, phiStart, phiLength);
}

export function torsoGeometry(b: BodyLayout) {
  const pts = torsoProfile(b, 160);
  const segments = 88;
  return shapeLathe(lathe(pts, segments), b, false, segments, pts.length, true);
}

/* ---------- Vêtements ---------- */

export interface GarmentProfileOptions {
  ease: number;
  /** Bas du vêtement (dos et côtés). */
  hemY: number;
  /** Rayon de l'encolure. Si `fitted`, l'encolure épouse le cou (rayon du cou + NECK_EASE). */
  collarR: number;
  fitted?: boolean;
  flare?: number;
  /** 0 → le tissu suit le creux de la taille ; 1 → il tombe en ligne droite de la poitrine aux hanches. */
  straight?: number;
}

/**
 * Profil d'un vêtement : droit (légèrement évasé) de l'ourlet aux hanches, puis le profil du corps
 * décalé de l'aisance. Près du cou l'aisance diminue jusqu'à NECK_EASE pour un col ajusté.
 */
export function garmentProfile(b: BodyLayout, o: GarmentProfileOptions) {
  const neckR = b.neck + NECK_EASE;
  const collarR = o.fitted ? neckR : o.collarR;
  const flare = o.flare ?? 0.05;
  const ease = (y: number) => {
    if (!o.fitted) return o.ease;
    const t = smooth(clamp01((y - (b.shoulderY - 0.01)) / (b.neckBaseY - b.shoulderY + 0.01)));
    return o.ease + (NECK_EASE - o.ease) * t;
  };
  const off = offsetProfile(torsoProfile(b, 220), ease);
  const pts: THREE.Vector2[] = [];
  const hipR = b.hips + o.ease;
  if (o.hemY < b.hipY) {
    const steps = 14;
    for (let i = 0; i < steps; i++) {
      const y = o.hemY + ((b.hipY - o.hemY) * i) / steps;
      pts.push(V(hipR + (b.hipY - y) * flare, y));
    }
  }
  let lastY = -Infinity;
  for (const p of off) {
    if (p.y < Math.max(b.hipY, o.hemY) || p.y <= lastY + 1e-4) continue;
    const top = o.fitted ? b.neckBaseY + 0.008 : Infinity;
    if (p.y > b.shoulderY - 0.01 && (p.x <= collarR || p.y >= top)) {
      pts.push(V(collarR, Math.min(p.y, top)));
      break;
    }
    pts.push(p);
    lastY = p.y;
  }
  if (o.straight) {
    // Le tissu ne rentre pas dans le creux de la taille : tendu entre la poitrine et les hanches,
    // il tombe presque droit. La transition sous la poitrine est progressive (pas d'arête).
    const rc = radiusAt(pts, b.chestY);
    const rh = radiusAt(pts, b.hipY);
    for (const p of pts) {
      if (p.y <= b.hipY || p.y >= b.chestY) continue;
      const line = rh + ((rc - rh) * (p.y - b.hipY)) / (b.chestY - b.hipY);
      const k = o.straight * smooth(clamp01((b.chestY - p.y) / 0.05));
      if (line > p.x) p.x += (line - p.x) * k;
    }
  }
  return pts;
}

/** Rayon du profil d'un vêtement à une hauteur donnée. */
export function radiusAt(pts: THREE.Vector2[], y: number) {
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1]!;
    const c = pts[i]!;
    if (y >= a.y && y <= c.y) return a.x + ((c.x - a.x) * (y - a.y)) / Math.max(1e-6, c.y - a.y);
  }
  return y < pts[0]!.y ? pts[0]!.x : pts[pts.length - 1]!.x;
}

/** Point sur la surface (sculptée) d'un vêtement : x latéral, à la hauteur y, côté avant (+1) ou dos (-1). */
export function surfacePoint(b: BodyLayout, pts: THREE.Vector2[], x: number, y: number, side: 1 | -1 = 1, lift = 0, shell = pts) {
  const r = radiusAt(pts, y) + lift;
  const z = side * Math.sqrt(Math.max(0, r * r - x * x));
  return new THREE.Vector3(x, y, shapePoint(b, x, y, z, true, shell));
}

/**
 * Coque d'un vêtement : révolution complète, ou tranche centrée sur l'angle phiCenter (0 = devant).
 * `shell` : profil de la coque principale, qui fixe la profondeur (une poche suit la chemise).
 */
export const GARMENT_SEGMENTS = 120;

export function garmentGeometry(b: BodyLayout, pts: THREE.Vector2[], hem?: Hem, phiCenter?: number, phiLength?: number, shell = pts) {
  const segments = GARMENT_SEGMENTS;
  const full = phiCenter === undefined;
  const geo = full
    ? lathe(pts, segments)
    : lathe(pts, Math.max(8, Math.round(segments * (phiLength! / (Math.PI * 2))) * 2), phiCenter - phiLength! / 2, phiLength);
  return shapeLathe(geo, b, true, segments, pts.length, full, hem, shell);
}

/* ---------- Tombé du tissu ---------- */

/** Générateur pseudo-aléatoire à graine : les plis sont irréguliers mais identiques à chaque affichage. */
function seeded(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Écart angulaire ramené dans [-π, π] (continu à travers la couture du dos). */
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

export interface DrapeOptions {
  /** Profondeur des plis (voir foldDepth). */
  depth: number;
  seed: number;
  /** Haut de la bande côtelée : au-dessus, le tissu bouffe et se fronce dans la bande. */
  bandTop?: number;
  /** Patte de boutonnage : le devant, doublé et boutonné, reste lisse. */
  placket?: boolean;
}

/**
 * Tombé d'un haut sous l'effet de la pesanteur, sous forme de déplacement (toujours vers l'extérieur,
 * le tissu ne rentre donc jamais dans le corps) :
 * - le tissu touche le corps à la poitrine et aux omoplates ; en dessous il pend, et des plis
 *   verticaux irréguliers apparaissent, de plus en plus profonds vers l'ourlet, qui ondule ;
 * - au-dessus d'une bande côtelée, le surplus bouffe et se fronce ;
 * - sous les bras (bras le long du corps), quelques plis obliques.
 */
export function drapeField(b: BodyLayout, o: DrapeOptions) {
  const rnd = seeded(o.seed);
  const folds = Array.from({ length: 12 }, (_, k) => ({
    phi: (k / 12) * Math.PI * 2 + (rnd() - 0.5) * 0.4,
    w: 0.07 + rnd() * 0.08,
    a: 0.45 + rnd() * 0.55,
    drift: (rnd() - 0.5) * 0.9, // les plis s'écartent ou se rejoignent en descendant
  }));
  const gathers = Array.from({ length: 28 }, (_, k) => ({
    phi: (k / 28) * Math.PI * 2 + (rnd() - 0.5) * 0.12,
    w: 0.035 + rnd() * 0.035,
    a: 0.5 + rnd() * 0.5,
  }));
  const twist = rnd() * Math.PI * 2;
  const frontTop = b.chestY + (b.type === "femme" ? 0 : 0.015); // sous la poitrine
  const backTop = b.chestY + 0.05; // sous les omoplates
  const out = new THREE.Vector3();

  return (x: number, y: number, z: number) => {
    const phi = Math.atan2(x, z);
    const c = Math.cos(phi);
    const top = backTop + ((frontTop - backTop) * (c + 1)) / 2;
    const hangLen = Math.max(0, top - y);
    let hang = smooth(clamp01(hangLen / 0.22));
    if (o.bandTop !== undefined) hang *= smooth(clamp01((y - o.bandTop) / 0.08));

    let ridge = 0;
    for (const f of folds) ridge += f.a * Math.exp(-((wrap(phi - f.phi - f.drift * hangLen) / f.w) ** 2));
    if (o.placket) ridge *= 1 - 0.85 * Math.exp(-((phi / 0.16) ** 2));
    let radial = 0.017 * o.depth * hang * ridge;
    // légère irrégularité d'ensemble : un vrai vêtement n'est jamais parfaitement symétrique
    radial += 0.0025 * o.depth * hang * (0.5 + 0.5 * Math.sin(2 * phi + twist + 5 * y));
    let dy = -0.3 * radial; // l'ourlet descend un peu sous chaque pli : il ondule

    if (o.bandTop !== undefined) {
      const h = y - o.bandTop;
      if (h > 0) {
        const env = smooth(clamp01(h / 0.02)) * Math.exp(-h / 0.06);
        let g = 0;
        for (const f of gathers) g += f.a * Math.exp(-((wrap(phi - f.phi) / f.w) ** 2));
        radial += env * (0.008 + 0.004 * g) * o.depth;
        dy = Math.min(dy, -0.006 * env * o.depth); // le surplus retombe sur la bande
      }
    }

    // plis obliques sous les bras, sur les côtés du buste
    const side = Math.abs(Math.sin(phi)) ** 8;
    const yA = b.chestY + 0.015;
    const envA = side * Math.exp(-(((y - yA) / 0.05) ** 2));
    if (envA > 1e-3) {
      const phase = ((y - yA) / 0.022) * Math.PI * 2 + (Math.abs(phi) - Math.PI / 2) * 4;
      radial += 0.0032 * o.depth * envA * (0.5 + 0.5 * Math.sin(phase));
    }

    const r = Math.hypot(x, z);
    if (r < 1e-6) return out.set(0, 0, 0);
    return out.set((x / r) * radial, dy, (z / r) * radial);
  };
}

/** Applique le tombé à une pièce du buste (coque, patte, poche…) et recalcule des normales lisses. */
export function applyDrape(geo: THREE.BufferGeometry, field: ReturnType<typeof drapeField>, seamRows?: number, rigid = false) {
  const pos = geo.attributes.position as THREE.BufferAttribute;
  if (rigid) {
    // petite pièce rigide (bouton) : déplacée d'un bloc, sans déformation
    geo.computeBoundingBox();
    const c = geo.boundingBox!.getCenter(new THREE.Vector3());
    const d = field(c.x, c.y, c.z);
    geo.translate(d.x, d.y, d.z);
    return geo;
  }
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const d = field(x, y, z);
    pos.setXYZ(i, x + d.x, y + d.y, z + d.z);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  if (seamRows) fixLatheSeam(geo, GARMENT_SEGMENTS, seamRows);
  return geo;
}

/* ---------- Membres ---------- */

/** Rayon d'un segment de membre en t (0 = bas, 1 = haut), avec un léger galbe musculaire. */
export function limbRadius(t: number, rTop: number, rBottom: number, bulge: number) {
  return rBottom + (rTop - rBottom) * t + bulge * Math.sin(Math.PI * t) ** 1.4;
}

/** Profil d'un segment de membre, du bas (y = -len) vers le haut (y = 0). `closed` ferme les extrémités. */
export function limbProfile(len: number, rTop: number, rBottom: number, bulge: number, closed: boolean, from = 0, to = 1) {
  const pts: THREE.Vector2[] = [];
  const n = 18;
  if (closed) pts.push(V(0, -len * (1 - from)));
  for (let i = 0; i <= n; i++) {
    const t = from + ((to - from) * i) / n;
    pts.push(V(limbRadius(t, rTop, rBottom, bulge), -len * (1 - t)));
  }
  if (closed) pts.push(V(0, 0));
  return pts;
}

/**
 * Profil de manche : rayon du bras + aisance variant de `easeBottom` à `easeTop`,
 * avec des plis optionnels (position t, amplitude) et une calotte arrondie en haut (épaule).
 */
export function sleeveProfile(o: {
  len: number; rTop: number; rBottom: number; bulge: number;
  easeTop: number; easeBottom: number; from: number; to?: number;
  folds?: [number, number][]; cap?: number;
}) {
  const pts: THREE.Vector2[] = [];
  const to = o.to ?? 1;
  const n = 28;
  for (let i = 0; i <= n; i++) {
    const t = o.from + ((to - o.from) * i) / n;
    let r = limbRadius(t, o.rTop, o.rBottom, o.bulge) + o.easeBottom + (o.easeTop - o.easeBottom) * t;
    for (const [ft, amp] of o.folds ?? []) r += amp * Math.exp(-(((t - ft) / 0.035) ** 2));
    pts.push(V(r, -o.len * (1 - t)));
  }
  if (o.cap) {
    // calotte : quart d'ellipse qui recouvre l'articulation de l'épaule et rejoint le buste
    const r0 = pts[pts.length - 1]!.x;
    for (let i = 1; i <= 10; i++) {
      const a = (i / 10) * (Math.PI / 2);
      pts.push(V(Math.max(0.0005, r0 * Math.cos(a)), o.cap * Math.sin(a)));
    }
  }
  return pts;
}

/**
 * `fold(θ, y)` : déplacement vers l'extérieur (m) d'un point de manche, θ = 0 à l'avant du bras.
 * Sert aux plis du coude, au tissu tassé au-dessus du poignet et à l'évasement des manches courtes.
 */
export function limbGeometry(pts: THREE.Vector2[], segments = 40, fold?: (theta: number, y: number) => number) {
  const geo = lathe(pts, segments);
  if (fold) {
    const pos = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const r = Math.hypot(x, z);
      if (r < 1e-5) continue;
      const k = (r + Math.max(0, fold(Math.atan2(x, z), pos.getY(i)))) / r;
      pos.setX(i, x * k);
      pos.setZ(i, z * k);
    }
  }
  geo.computeVertexNormals();
  fixLatheSeam(geo, segments, pts.length);
  return geo;
}

/** Positions et orientations des bras (côté +1 = gauche du mannequin, à +X). */
export function armPose(b: BodyLayout, side: 1 | -1) {
  const [x, y, z] = b.shoulderJoint;
  return {
    shoulder: new THREE.Vector3(x * side, y, z),
    shoulderRot: new THREE.Euler(0, 0, b.armSpread * side),
    elbow: new THREE.Vector3(0, -b.upperArm, 0),
    elbowRot: new THREE.Euler(-b.elbowBend, 0, 0),
  };
}

/* ---------- Textures de tissu (générées, pas de fichier) ---------- */

let noiseTex: THREE.CanvasTexture | null = null;
let ribTex: THREE.CanvasTexture | null = null;

/** Grain de tissu discret (relief), légèrement flouté pour rester doux. */
export function fabricNoise() {
  if (noiseTex) return noiseTex;
  const size = 128;
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const ctx = c.getContext("2d")!;
  const img = ctx.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4;
      // tissage : alternance fine trame / chaîne + bruit
      const weave = ((x + y) % 2 ? 6 : -6) + ((x >> 1) % 2 ? 3 : -3);
      const v = 128 + weave + (Math.random() - 0.5) * 22;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  noiseTex = new THREE.CanvasTexture(c);
  noiseTex.wrapS = noiseTex.wrapT = THREE.RepeatWrapping;
  noiseTex.repeat.set(12, 16);
  return noiseTex;
}

/** Côtes verticales pour cols, poignets et ourlets. */
export function ribTexture() {
  if (ribTex) return ribTex;
  const c = document.createElement("canvas");
  c.width = 16;
  c.height = 4;
  const ctx = c.getContext("2d")!;
  for (let x = 0; x < 16; x++) {
    const v = Math.round(128 + 110 * Math.sin((x / 16) * Math.PI * 2));
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(x, 0, 1, 4);
  }
  ribTex = new THREE.CanvasTexture(c);
  ribTex.wrapS = ribTex.wrapT = THREE.RepeatWrapping;
  ribTex.repeat.set(70, 1);
  return ribTex;
}
