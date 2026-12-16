import { describe, expect, it } from "vitest";
import { hexToRgb, kindFromMaskValue, prepareGarment, recolor } from "@/lib/tryon3d/recolor";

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
