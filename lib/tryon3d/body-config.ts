/**
 * Proportions du mannequin d'essayage 3D et réglages des vêtements.
 * Toutes les mesures sont en mètres ; le mannequin regarde vers +Z, les pieds sur le socle.
 * Modifiez les valeurs de BODIES, BODY_SIZES et GARMENTS pour ajuster le rendu.
 */

export type BodyType = "femme" | "homme";
export type BodySize = "S" | "M" | "L";
export type GarmentType = "tshirt" | "shirt" | "sweater" | "hoodie";

export interface BodyParams {
  label: string;
  /* Hauteurs (de bas en haut) */
  legLength: number;      // sol → entrejambe
  hipRise: number;        // entrejambe → ligne des hanches (point le plus large)
  hipToWaist: number;
  waistToChest: number;
  chestToShoulder: number;
  neckLength: number;
  /* Demi-largeurs du buste (rayon, axe gauche-droite) */
  hips: number;
  waist: number;
  chest: number;
  shoulderWidth: number;
  neck: number;
  head: number;
  /* Profondeur du buste = largeur × ratio (le corps est plus large que profond) */
  depth: { hips: number; waist: number; chest: number; shoulders: number };
  /* Reliefs avant/arrière */
  bust: number;           // poitrine (femme) ou pectoraux (homme), en mètres de relief
  bustOffsetX: number;    // écart du relief par rapport au centre
  glutes: number;
  /* Bras */
  upperArm: number;
  forearm: number;
  armTop: number;         // rayon en haut du bras
  elbow: number;
  wrist: number;
  armSpread: number;      // écart des bras par rapport au corps (radians)
  elbowBend: number;      // flexion vers l'avant (radians)
  /* Jambes */
  thighTop: number;
  knee: number;
  ankle: number;
}

export const BODIES: Record<BodyType, BodyParams> = {
  femme: {
    label: "Femme",
    legLength: 0.8, hipRise: 0.07, hipToWaist: 0.19, waistToChest: 0.19, chestToShoulder: 0.12, neckLength: 0.085,
    hips: 0.178, waist: 0.124, chest: 0.138, shoulderWidth: 0.163, neck: 0.047, head: 0.1,
    depth: { hips: 0.74, waist: 0.72, chest: 0.74, shoulders: 0.5 },
    bust: 0.042, bustOffsetX: 0.072, glutes: 0.028,
    upperArm: 0.29, forearm: 0.25, armTop: 0.042, elbow: 0.03, wrist: 0.022,
    armSpread: 0.17, elbowBend: 0.16,
    thighTop: 0.082, knee: 0.046, ankle: 0.028,
  },
  homme: {
    label: "Homme",
    legLength: 0.84, hipRise: 0.06, hipToWaist: 0.2, waistToChest: 0.2, chestToShoulder: 0.13, neckLength: 0.09,
    hips: 0.165, waist: 0.146, chest: 0.16, shoulderWidth: 0.19, neck: 0.058, head: 0.106,
    depth: { hips: 0.72, waist: 0.72, chest: 0.72, shoulders: 0.5 },
    bust: 0.014, bustOffsetX: 0.065, glutes: 0.016,
    upperArm: 0.31, forearm: 0.27, armTop: 0.048, elbow: 0.035, wrist: 0.026,
    armSpread: 0.16, elbowBend: 0.14,
    thighTop: 0.088, knee: 0.052, ankle: 0.031,
  },
};

/** Silhouette S/M/L : facteurs appliqués aux largeurs et aux longueurs. */
export const BODY_SIZES: Record<BodySize, { width: number; height: number }> = {
  S: { width: 0.94, height: 0.985 },
  M: { width: 1, height: 1 },
  L: { width: 1.08, height: 1.012 },
};

export interface GarmentSpec {
  label: string;
  /** Distance de l'ourlet sous la ligne des hanches (au dos et sur les côtés). */
  hemDrop: number;
  /** Ourlet arrondi : de combien le devant est plus court que le dos et les côtés. */
  hemCurve: number;
  sleeve: "short" | "long";
  /** Manche courte : part du haut du bras couverte. */
  shortSleeve?: number;
  /** crew : encolure ronde dégagée ; shirt : pied de col ajusté au cou + col à pointes ; hood : capuche. */
  collar: "crew" | "shirt" | "hood";
  /** Bords côtes au col, aux poignets et à l'ourlet. */
  ribbed: boolean;
  /** Aisance propre au modèle, ajoutée à l'aisance de la taille. */
  extraEase: number;
  buttons?: boolean;
  pocket?: boolean;
  /** Poche poitrine (côté gauche du porteur). */
  chestPocket?: boolean;
  /**
   * Tombé : 0 = le tissu suit le creux de la taille, 1 = il tombe droit de la poitrine aux hanches.
   * Une maille fine colle davantage au corps qu'une chemise en coton.
   */
  straight: number;
  /** Profondeur des plis de tombé (1 = plis marqués d'environ 1 cm à l'ourlet). */
  folds: number;
}

export const GARMENTS: Record<GarmentType, GarmentSpec> = {
  tshirt: { label: "T-shirt", hemDrop: 0.05, hemCurve: 0, sleeve: "short", shortSleeve: 0.45, collar: "crew", ribbed: false, extraEase: 0, straight: 0.8, folds: 0.85 },
  shirt: { label: "Chemise", hemDrop: 0.2, hemCurve: 0.045, sleeve: "long", collar: "shirt", ribbed: false, extraEase: 0.002, buttons: true, chestPocket: true, straight: 0.75, folds: 1 },
  sweater: { label: "Pull", hemDrop: 0.04, hemCurve: 0, sleeve: "long", collar: "crew", ribbed: true, extraEase: 0.004, straight: 0.55, folds: 0.6 },
  hoodie: { label: "Hoodie", hemDrop: 0.05, hemCurve: 0, sleeve: "long", collar: "hood", ribbed: true, extraEase: 0.01, pocket: true, straight: 0.9, folds: 0.85 },
};

/** Profondeur des plis selon l'aisance : un vêtement ample fait plus de plis qu'un vêtement près du corps. */
export function foldDepth(garment: GarmentType, ease: number) {
  return GARMENTS[garment].folds * Math.min(1.6, Math.max(0.6, 0.6 + (ease - EASE.min) / 0.02));
}

/** Aisance de base (distance tissu ↔ corps) et écart par taille. */
export const EASE = { base: 0.012, perSize: 0.006, min: 0.006, max: 0.04 };

/** Encolure ajustée (chemise) : jeu entre le pied de col et le cou. */
export const NECK_EASE = 0.004;

/** Aisance des manches : au biceps (bornée) et au poignet. */
export const SLEEVE_EASE = { bicepMin: 0.008, bicepMax: 0.012, wrist: 0.005 };

/** Aisance de manche au biceps, déduite de l'aisance du buste. */
export function sleeveEase(ease: number, garment: GarmentType) {
  const top = Math.min(SLEEVE_EASE.bicepMax, Math.max(SLEEVE_EASE.bicepMin, ease * 0.75)) + GARMENTS[garment].extraEase * 0.4;
  return { top, wrist: SLEEVE_EASE.wrist, elbow: (top + SLEEVE_EASE.wrist) / 2 + 0.002 };
}

const GARMENT_SIZES = ["XS", "S", "M", "L", "XL", "XXL"];
const BODY_SIZE_INDEX: Record<BodySize, number> = { S: 1, M: 2, L: 3 };

/** Aisance du vêtement : une taille au-dessus de la silhouette flotte, une taille en dessous serre. */
export function garmentEase(garment: GarmentType, garmentSize: string, body: BodySize) {
  const index = GARMENT_SIZES.indexOf(garmentSize);
  const step = (index < 0 ? 2 : index) - BODY_SIZE_INDEX[body];
  const ease = EASE.base + GARMENTS[garment].extraEase + step * EASE.perSize;
  return Math.min(EASE.max, Math.max(EASE.min, ease));
}

export const FLOOR = 0.024; // épaisseur du socle

/** Mesures absolues calculées pour un type et une silhouette. */
export interface BodyLayout extends BodyParams {
  type: BodyType;
  crotchY: number;
  hipY: number;
  waistY: number;
  chestY: number;
  shoulderY: number;
  neckBaseY: number;
  neckTopY: number;
  headY: number;
  shoulderJoint: [number, number, number];
  hipJoint: [number, number, number];
  thigh: number;
  shin: number;
}

export function bodyLayout(type: BodyType, size: BodySize): BodyLayout {
  const p = BODIES[type];
  const { width: w, height: h } = BODY_SIZES[size];
  const s: BodyParams = {
    ...p,
    legLength: p.legLength * h, hipRise: p.hipRise * h, hipToWaist: p.hipToWaist * h,
    waistToChest: p.waistToChest * h, chestToShoulder: p.chestToShoulder * h, neckLength: p.neckLength * h,
    hips: p.hips * w, waist: p.waist * w, chest: p.chest * w, shoulderWidth: p.shoulderWidth * w,
    neck: p.neck * (1 + (w - 1) * 0.5), bust: p.bust * w, bustOffsetX: p.bustOffsetX * w, glutes: p.glutes * w,
    upperArm: p.upperArm * h, forearm: p.forearm * h,
    armTop: p.armTop * w, elbow: p.elbow * w, wrist: p.wrist * w,
    thighTop: p.thighTop * w, knee: p.knee * w, ankle: p.ankle * w,
  };
  const crotchY = FLOOR + s.legLength;
  const hipY = crotchY + s.hipRise;
  const waistY = hipY + s.hipToWaist;
  const chestY = waistY + s.waistToChest;
  const shoulderY = chestY + s.chestToShoulder;
  const neckBaseY = shoulderY + 0.036 * h;
  const neckTopY = neckBaseY + s.neckLength;
  const hipJointY = crotchY + 0.035;
  const ankleY = FLOOR + 0.07;
  const legSpan = hipJointY - ankleY;
  return {
    ...s,
    type,
    crotchY, hipY, waistY, chestY, shoulderY, neckBaseY, neckTopY,
    headY: neckTopY + s.head * 0.95,
    shoulderJoint: [s.shoulderWidth * 0.96, shoulderY - 0.045, 0],
    hipJoint: [s.hips * 0.5, hipJointY, 0],
    thigh: legSpan * 0.52,
    shin: legSpan * 0.48,
  };
}
