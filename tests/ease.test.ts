import { describe, expect, it } from "vitest";
import { easeMap, easeOffsets } from "@/lib/tryon3d/ease";

describe("easeMap", () => {
  // Texture 64×64 : moitié haute = tissu, moitié basse = peau.
  const size = 64;
  const covered = new Uint8Array(size * size);
  for (let i = 0; i < (size * size) / 2; i++) covered[i] = 1;
  const used = new Uint8Array(size * size).fill(1);
  const map = easeMap(covered, used, size, 16, 1);
  const at = (x: number, y: number) => map[y * 16 + x];

  it("vaut 1 sur le tissu et 0 sur la peau", () => {
    // Ligne 0 de la carte = bas de la texture (peau).
    expect(at(8, 0)).toBe(0);
    expect(at(8, 15)).toBe(255);
  });

  it("ne fait pas baisser l'ampleur au bord d'un morceau de tissu entouré de vide", () => {
    // Tissu à gauche, vide (non utilisé) à droite : le bord du tissu doit rester à 1.
    const cov = new Uint8Array(size * size), use = new Uint8Array(size * size);
    for (let y = 0; y < size; y++) for (let x = 0; x < size / 2; x++) { cov[y * size + x] = 1; use[y * size + x] = 1; }
    const m = easeMap(cov, use, size, 16, 1);
    expect(m[8 * 16 + 7]).toBe(255);
    expect(m[8 * 16 + 8]).toBe(255);
  });

  it("adoucit la limite entre tissu et peau", () => {
    const edge = at(8, 7);
    expect(edge).toBeGreaterThan(0);
    expect(edge).toBeLessThan(255);
  });
});

describe("easeOffsets", () => {
  it("donne le même décalage aux deux sommets d'une couture", () => {
    // Deux sommets à la même position, normales et UV différents (couture), tous deux sur du tissu.
    const map = new Uint8Array(4 * 4).fill(255);
    const off = easeOffsets([0, 0, 0, 0, 0, 0], [1, 0, 0, 0, 0, 1], [0.1, 0.1, 0.9, 0.9], map, 4);
    expect(Array.from(off.slice(0, 3))).toEqual(Array.from(off.slice(3, 6)));
    expect(Math.hypot(off[0], off[1], off[2])).toBeCloseTo(1);
  });

  it("ne décale pas la peau", () => {
    const off = easeOffsets([0, 0, 0], [0, 1, 0], [0.5, 0.5], new Uint8Array(16), 4);
    expect(Array.from(off)).toEqual([0, 0, 0]);
  });
});
