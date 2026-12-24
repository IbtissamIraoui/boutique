import type { GarmentType } from "./body-config";

/**
 * Avatars de la cabine : bibliothèque Microsoft Rocketbox (licence MIT),
 * préparés par scripts/avatar/build_rocketbox.py dans public/models/rocketbox/<genre>/.
 */
export type Gender = "femme" | "homme";
export type Sleeve = "short" | "long";

/** Longueur de manche selon le type de vêtement du produit. */
export const SLEEVE: Record<GarmentType, Sleeve> = {
  tshirt: "short",
  shirt: "long",
  sweater: "long",
  hoodie: "long",
};

export const avatarDir = (g: Gender) => `/models/rocketbox/${g}/`;
export const avatarFbx = (g: Gender) => `${avatarDir(g)}avatar.fbx`;

/** Pose de repos : rotation (radians) appliquée aux os des bras, l'avatar étant livré en pose « A ». */
export const POSE: Record<Gender, { upperArm: number; forearm: number }> = {
  femme: { upperArm: 1.2, forearm: -0.55 },
  homme: { upperArm: 1.2, forearm: -0.5 },
};

/** Rendu du tissu selon le type de vêtement (plus la maille est épaisse, plus elle est mate). */
/**
 * Matière et ampleur de chaque type de vêtement.
 * `ease` : de combien (cm) le tissu est décollé du corps — un t-shirt près du corps, un sweat ample.
 */
export const FABRIC: Record<GarmentType, { roughness: number; sheen: number; ease: number }> = {
  tshirt: { roughness: 0.86, sheen: 0.25, ease: 0.5 },
  shirt: { roughness: 0.72, sheen: 0.15, ease: 0.9 },
  sweater: { roughness: 0.95, sheen: 0.45, ease: 1.7 },
  hoodie: { roughness: 0.93, sheen: 0.4, ease: 2.1 },
};

export const GENDERS: Gender[] = ["femme", "homme"];

/** Taille de la capuche du hoodie par rapport à l'avatar homme (cou et dos plus fins chez la femme). */
export const HOOD_SCALE: Record<Gender, number> = { femme: 0.8, homme: 1 };

/**
 * Devant du buste dans la texture du corps (fractions de la texture, de l'encolure à l'ourlet).
 * C'est là qu'on plaque le logo / les détails de la photo produit.
 */
export const FRONT: Record<Gender, { x0: number; x1: number; y0: number; y1: number }> = {
  femme: { x0: 0.375, x1: 0.625, y0: 0.5, y1: 0.8 },
  homme: { x0: 0.345, x1: 0.655, y0: 0.46, y1: 0.86 },
};

/** Largeur du motif par rapport au devant du buste, et remontée (fraction de la texture) sur la poitrine. */
export const PRINT_FIT: Record<Gender, { scale: number; lift: number }> = {
  femme: { scale: 0.74, lift: 0.012 },
  homme: { scale: 0.84, lift: 0 },
};

/** Milieu du décolleté dans la texture du corps : à refermer sous un vêtement à col (sans effet chez l'homme). */
export const NECK_SEED = { x: 0.5, y: 0.49 };
