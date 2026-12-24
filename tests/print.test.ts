import { describe, expect, it } from "vitest";
import { extractPrint, placePrint, PRINT_OPTIONS } from "@/lib/tryon3d/print";

/** Vêtement gris 100×100 sur fond transparent, avec un « logo » noir 10×10 au centre. */
function garment() {
  const width = 100, height = 100;
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const p = (y * width + x) * 4;
      const logo = x >= 45 && x < 55 && y >= 45 && y < 55;
      data[p] = data[p + 1] = data[p + 2] = logo ? 10 : 160;
      data[p + 3] = 255;
    }
  }
  return { data, width, height };
}

describe("extractPrint", () => {
  it("garde le logo et rend le tissu uni transparent", () => {
    const out = extractPrint(garment(), PRINT_OPTIONS.tee)!;
    expect(out).not.toBeNull();
    const at = (x: number, y: number) => out.data[(y * out.width + x) * 4 + 3];
    // Centre du recadrage = centre du logo.
    expect(at(Math.floor(out.width / 2), Math.floor(out.height / 2) - 2)).toBeGreaterThan(200);
    expect(at(2, out.height - 3)).toBe(0);
  });

  it("ignore le haut du vêtement (col, capuche, cintre)", () => {
    const g = garment();
    // Un détail sombre tout en haut : il ne doit pas ressortir.
    for (let x = 40; x < 60; x++) { const p = (12 * g.width + x) * 4; g.data[p] = g.data[p + 1] = g.data[p + 2] = 0; }
    const out = extractPrint(g, PRINT_OPTIONS.hoodie)!;
    let top = 0;
    for (let i = 0; i < out.width * 8; i++) top += out.data[i * 4 + 3];
    expect(top).toBe(0);
  });

  it("renvoie null pour une image vide", () => {
    expect(extractPrint({ data: new Uint8ClampedArray(16), width: 2, height: 2 }, PRINT_OPTIONS.tee)).toBeNull();
  });

  it("atténue une ombre du tissu mais garde un vrai logo", () => {
    const g = garment();
    // Trait vertical : même teinte que le tissu, en plus sombre (ombre de patte de boutonnage).
    for (let y = 40; y < 90; y++) { const p = (y * g.width + 40) * 4; g.data[p] = g.data[p + 1] = g.data[p + 2] = 90; }
    const alphaAt = (kind: "tee" | "shirt", x: number, y: number) => {
      const o = PRINT_OPTIONS[kind], out = extractPrint(g, o)!;
      return out.data[((y - Math.round(o.top * 99)) * out.width + (x - Math.round(o.side * 99))) * 4 + 3];
    };
    expect(alphaAt("shirt", 40, 70)).toBeLessThan(alphaAt("tee", 40, 70) * 0.5);
    expect(alphaAt("shirt", 50, 50)).toBeGreaterThan(200);
  });
});

describe("placePrint", () => {
  const front = { x0: 0.4, x1: 0.6, y0: 0.5, y1: 0.8 };
  const strip = (from: number, to: number) => {
    const data = new Uint8ClampedArray(10 * 100 * 4);
    for (let y = from; y < to; y++) data[(y * 10 + 5) * 4 + 3] = 255;
    return { data, width: 10, height: 100 };
  };

  it("réduit un logo autour de son centre", () => {
    const r = placePrint(strip(20, 30), front, 0.8);
    expect(r.w).toBeCloseTo(0.16);
    expect(r.x + r.w / 2).toBeCloseTo(0.5);
    // Le centre du logo (24,5 %) ne bouge pas.
    expect(r.y + 0.245 * r.h).toBeCloseTo(0.5 + 0.245 * 0.3);
  });

  it("garde toute la hauteur d'une rangée de boutons", () => {
    const r = placePrint(strip(20, 95), front, 0.8);
    expect(r.y).toBeCloseTo(0.5);
    expect(r.h).toBeCloseTo(0.3);
  });
});
