import { describe, expect, it } from "vitest";
import { OrderError, orderReference, priceOrder, shippingFor } from "@/lib/pricing";

const catalog = new Map([
  ["tee", { name: "T-shirt", price: 480, active: true, stock: 10 }],
  ["hoodie", { name: "Hoodie", price: 880, active: true, stock: 2 }],
  ["old", { name: "Ancien", price: 100, active: false, stock: 10 }],
]);

describe("shippingFor", () => {
  it("facture 40 MAD sous 800 MAD", () => expect(shippingFor(799)).toBe(40));
  it("offre la livraison à partir de 800 MAD", () => expect(shippingFor(800)).toBe(0));
});

describe("priceOrder", () => {
  it("utilise les prix du catalogue et ajoute la livraison", () => {
    const r = priceOrder([{ id: "tee", size: "M", qty: 1 }], catalog);
    expect(r).toMatchObject({ subtotal: 480, shipping: 40, total: 520 });
    expect(r.lines[0]).toEqual({ productId: "tee", name: "T-shirt", size: "M", quantity: 1, unitPrice: 480 });
  });

  it("fusionne les lignes identiques (même article, même taille)", () => {
    const r = priceOrder(
      [
        { id: "tee", size: "M", qty: 1 },
        { id: "tee", size: "M", qty: 2 },
        { id: "tee", size: "L", qty: 1 },
      ],
      catalog,
    );
    expect(r.lines).toHaveLength(2);
    expect(r.subtotal).toBe(480 * 4);
    expect(r.shipping).toBe(0);
  });

  it("refuse un article inconnu ou désactivé", () => {
    expect(() => priceOrder([{ id: "nope", size: "M", qty: 1 }], catalog)).toThrow(OrderError);
    expect(() => priceOrder([{ id: "old", size: "M", qty: 1 }], catalog)).toThrow(/indisponible/);
  });

  it("refuse une quantité supérieure au stock", () => {
    expect(() => priceOrder([{ id: "hoodie", size: "L", qty: 3 }], catalog)).toThrow(/Stock insuffisant/);
  });
});

describe("orderReference", () => {
  it("suit le format CMD-AAAAMMJJ-XXXX", () => {
    const ref = orderReference(new Date("2026-12-16T10:00:00Z"), () => 0.5);
    expect(ref).toMatch(/^CMD-20261216-[0-9A-Z]{4}$/);
  });
});
