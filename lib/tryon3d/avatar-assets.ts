import type { GarmentType } from "./body-config";

/** Personnes 3D générées par scripts/avatar/build_avatar.py (MakeHuman, éléments CC0). */
export type Gender = "femme" | "homme";

/** Formes de haut disponibles pour chaque personne. */
type TopStyle = "tshirt" | "shirt" | "sweater";

const STYLES: Record<Gender, Record<GarmentType, TopStyle>> = {
  homme: { tshirt: "tshirt", shirt: "shirt", sweater: "sweater", hoodie: "sweater" },
  // Pas encore de pull femme : la chemise à manches longues est la forme la plus proche.
  femme: { tshirt: "tshirt", shirt: "shirt", sweater: "shirt", hoodie: "shirt" },
};

export const avatarUrl = (g: Gender) => `/models/avatar-${g}.glb`;
export const topUrl = (g: Gender, garment: GarmentType) => `/models/top-${g}-${STYLES[g][garment]}.glb`;

/** Rendu du tissu selon le type de vêtement (plus la maille est épaisse, plus elle est mate). */
export const FABRIC: Record<GarmentType, { roughness: number; sheen: number }> = {
  tshirt: { roughness: 0.86, sheen: 0.25 },
  shirt: { roughness: 0.72, sheen: 0.15 },
  sweater: { roughness: 0.95, sheen: 0.45 },
  hoodie: { roughness: 0.93, sheen: 0.4 },
};

export const ALL_MODEL_URLS = (["femme", "homme"] as Gender[]).flatMap((g) => [
  avatarUrl(g),
  ...new Set((Object.keys(STYLES[g]) as GarmentType[]).map((k) => topUrl(g, k))),
]);
