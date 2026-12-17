import { describe, expect, it } from "vitest";
import { defaultSize, DEPARTMENTS, departmentOf, formatPrice, getProduct, PRODUCTS, slotOf, TRY_ON_PRODUCTS } from "@/lib/products";

describe("catalogue", () => {
  it("a des identifiants uniques", () => {
    const ids = PRODUCTS.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("a des prix positifs et des tailles", () => {
    for (const p of PRODUCTS) {
      expect(p.price).toBeGreaterThan(0);
      expect(p.sizes.length).toBeGreaterThan(0);
    }
  });

  it("retrouve un produit par son identifiant", () => {
    expect(getProduct(PRODUCTS[0].id)?.name).toBe(PRODUCTS[0].name);
    expect(getProduct("inexistant")).toBeUndefined();
  });

  it("formate les prix en dirhams", () => {
    expect(formatPrice(480)).toMatch(/480/);
    expect(formatPrice(480)).toMatch(/MAD/);
  });

  it("range chaque article dans un rayon, et chaque rayon a des articles", () => {
    for (const p of PRODUCTS) expect(departmentOf(p.category)).toBeDefined();
    for (const d of DEPARTMENTS) expect(PRODUCTS.some((p) => departmentOf(p.category).id === d.id)).toBe(true);
  });

  it("donne un emplacement de tenue à chaque article, et un modèle 3D à chaque haut", () => {
    expect(TRY_ON_PRODUCTS.length).toBeGreaterThan(0);
    for (const p of PRODUCTS) expect(["top", "bottom", "cap", "shoes"]).toContain(slotOf(p));
    for (const p of PRODUCTS.filter((x) => slotOf(x) === "top")) expect(p.garment).toBeDefined();
  });

  it("propose une taille par défaut qui existe pour l'article", () => {
    for (const p of PRODUCTS) expect(p.sizes).toContain(defaultSize(p));
    expect(defaultSize(getProduct("jean-brut")!)).toBe("42");
  });
});
