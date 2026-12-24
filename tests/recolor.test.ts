import { describe, expect, it } from "vitest";
import { hexToRgb, kindFromMaskValue, legKindFromMaskValue, prepareGarment, prepareLegs, recolor, recolorLegs, closeNeck, Kind, mixHex } from "@/lib/tryon3d/recolor";

/** Texture de 3 pixels : peau (autre), tissu clair, tissu sombre (un pli). */
const color = new Uint8ClampedArray([
  210, 160, 125, 255,
  100, 180, 120, 255,
  50, 90, 60, 255,
]);
const mask = new Uint8ClampedArray([0, 0, 0, 255, 128, 128, 128, 255, 128, 128, 128, 255]);

describe("recolor", () => {
  it("lit le masque (0 autre, 128 tissu, 255 bordure)", () => {
    expect([kindFromMaskValue(0), kindFromMaskValue(128), kindFromMaskValue(255)]).toEqual([0, 1, 2]);
  });

  it("convertit les couleurs hexadécimales", () => {
    expect(hexToRgb("#A3D3EB")).toEqual([163, 211, 235]);
  });

  it("ne touche pas aux pixels hors vêtement", () => {
    const out = new Uint8ClampedArray(color.length);
    recolor(prepareGarment(color, mask), "#ff0000", out);
    expect(Array.from(out.slice(0, 4))).toEqual([210, 160, 125, 255]);
  });

  it("applique la teinte du produit en gardant les plis (pixel sombre reste plus sombre)", () => {
    const out = new Uint8ClampedArray(color.length);
    recolor(prepareGarment(color, mask), "#3366cc", out);
    const light = out.slice(4, 8), dark = out.slice(8, 12);
    expect(light[2]).toBeGreaterThan(light[0]); // devenu bleu
    expect(dark[2]).toBeLessThan(light[2]); // le pli reste visible
  });

  it("refuse une texture et un masque de tailles différentes", () => {
    expect(() => prepareGarment(color, new Uint8ClampedArray(4))).toThrow();
  });
});

describe("recolorLegs", () => {
  // 3 pixels : peau, pantalon (jean), chaussure.
  const legColor = new Uint8ClampedArray([210, 160, 125, 255, 40, 60, 90, 255, 200, 200, 200, 255]);
  const legMask = new Uint8ClampedArray([0, 0, 0, 255, 85, 85, 85, 255, 170, 170, 170, 255]);

  it("lit le masque des jambes (0 autre, 85 pantalon, 170 chaussures)", () => {
    expect([legKindFromMaskValue(0), legKindFromMaskValue(85), legKindFromMaskValue(170)]).toEqual([0, 1, 2]);
  });

  it("recolore seulement les zones demandées", () => {
    const out = legColor.slice();
    recolorLegs(prepareLegs(legColor, legMask), out, "#c8b48e");
    expect(Array.from(out.slice(0, 4))).toEqual([210, 160, 125, 255]); // peau intacte
    expect(Array.from(out.slice(8, 12))).toEqual([200, 200, 200, 255]); // chaussures intactes
    const [r, g, b] = out.slice(4, 7);
    expect(r).toBeGreaterThan(b); // le jean bleu devient sable
    expect(g).toBeGreaterThan(b);
  });

  it("ne change rien sans article", () => {
    const out = legColor.slice();
    recolorLegs(prepareLegs(legColor, legMask), out);
    expect(Array.from(out)).toEqual(Array.from(legColor));
  });
});

describe("mixHex", () => {
  it("donne la moyenne des deux couleurs, sur 6 chiffres", () => {
    expect(mixHex("#000010", [0, 20, 32])).toBe("#000a18");
    expect(mixHex("#ffffff", [255, 255, 255])).toBe("#ffffff");
  });
});

describe("closeNeck", () => {
  it("remplit le décolleté entouré de tissu, sans toucher à la peau d'ailleurs", () => {
    const n = 20, color = new Uint8ClampedArray(n * n * 4).fill(200), m = new Uint8ClampedArray(n * n * 4);
    for (let y = 4; y < 16; y++) for (let x = 4; x < 16; x++) if (x < 7 || x > 12 || y < 7 || y > 12) m[(y * n + x) * 4] = 128;
    const closed = closeNeck(prepareGarment(color, m), n, { x: 0.5, y: 0.5 });
    expect(closed.kind[10 * n + 10]).toBe(Kind.Fabric);
    expect(closed.kind[1 * n + 1]).toBe(Kind.Other);
  });
});
