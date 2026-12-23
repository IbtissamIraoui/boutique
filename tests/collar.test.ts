import { describe, expect, it } from "vitest";
import { ACROSS, buildCollar, measureNeck, ROWS } from "@/lib/tryon3d/collar";

/** Avatar simplifié : cou cylindrique (rayon 6) posé sur un cône d'épaules (le vêtement) à partir de y = 0. */
function mannequin() {
  const tris: number[] = [], body: number[] = [];
  const ring = (r: number, y: number, k: number) => [Math.sin((k / 48) * Math.PI * 2) * r, y, Math.cos((k / 48) * Math.PI * 2) * r];
  const band = (r0: number, y0: number, r1: number, y1: number, b: number) => {
    for (let k = 0; k < 48; k++) {
      const A = ring(r0, y0, k), B = ring(r0, y0, k + 1), C = ring(r1, y1, k), D = ring(r1, y1, k + 1);
      tris.push(...A, ...B, ...C, ...B, ...D, ...C);
      body.push(b, b);
    }
  };
  band(6, 0, 6, 14, 0);
  band(26, -10, 6.1, 0.01, 1);
  return measureNeck(new Float32Array(tris), new Uint8Array(body), { y: 2, z: 0 });
}

describe("col 3D", () => {
  it("mesure le cou, l'épaule et l'encolure", () => {
    const m = mannequin();
    expect(m.radius(1, 6)).toBeCloseTo(6, 0);
    expect(m.radius(1, -5)).toBeGreaterThan(14);
    expect(Math.abs(m.neckline(2))).toBeLessThan(0.6);
  });

  it.each(["chemise", "polo"] as const)("%s : ne traverse ni le cou ni le vêtement", (style) => {
    const m = mannequin();
    const c = buildCollar(m, 0, style, 1, 0.5);
    expect(c.positions.some(Number.isNaN)).toBe(false);
    for (let i = 0; i < c.positions.length; i += 3) {
      const [x, y, z] = c.positions.slice(i, i + 3);
      expect(Math.hypot(x, z)).toBeGreaterThan(m.radius(Math.atan2(x, z), y) - 0.05);
    }
  });

  it("est symétrique, avec des pointes devant plus longues que la nuque", () => {
    const { positions: p } = buildCollar(mannequin(), 0, "chemise", 1, 0.5);
    const edge = (u: number) => { const o = (u * ROWS + ROWS - 3) * 3; return [p[o], p[o + 1], p[o + 2]]; };
    const [a, b, back] = [edge(0), edge(ACROSS), edge(ACROSS / 2)];
    expect(a[0]).toBeCloseTo(-b[0], 1);
    expect(a[0]).toBeGreaterThan(1.5); // pointes écartées
    expect(a[1]).toBeLessThan(back[1] - 0.8);
  });
});
