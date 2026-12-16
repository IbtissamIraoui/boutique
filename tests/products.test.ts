import { describe, expect, it } from "vitest";
import { formatPrice, getProduct, PRODUCTS } from "@/lib/products";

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
});
