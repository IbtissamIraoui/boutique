import { describe, expect, it } from "vitest";
import { extractPrint, PRINT_OPTIONS } from "@/lib/tryon3d/print";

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
});
