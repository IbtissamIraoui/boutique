import { describe, expect, it } from "vitest";
import { loginSchema, orderSchema, registerSchema } from "@/lib/validation";

describe("registerSchema", () => {
  const ok = { name: "Safaa", email: "  Safaa@Example.COM ", password: "motdepasse1" };

  it("accepte un compte valide et normalise l'e-mail", () => {
    const r = registerSchema.parse(ok);
    expect(r.email).toBe("safaa@example.com");
  });

  it.each([
    ["trop court", "abc1"],
    ["sans chiffre", "motdepasse"],
    ["sans lettre", "12345678"],
  ])("refuse un mot de passe %s", (_, password) => {
    expect(registerSchema.safeParse({ ...ok, password }).success).toBe(false);
  });

  it("refuse un e-mail invalide", () => {
    expect(registerSchema.safeParse({ ...ok, email: "pas-un-email" }).success).toBe(false);
  });
});

describe("loginSchema", () => {
  it("exige un mot de passe", () => {
    expect(loginSchema.safeParse({ email: "a@b.ma", password: "" }).success).toBe(false);
  });
});

describe("orderSchema", () => {
  const order = {
    firstName: "Safaa",
    lastName: "A.",
    phone: "06 12 34 56 78",
    address: "12 rue des Fleurs",
    city: "Casablanca",
    items: [{ id: "tee-bone", size: "M", qty: 2 }],
  };

  it("accepte une commande valide", () => expect(orderSchema.safeParse(order).success).toBe(true));
  it("refuse un panier vide", () => expect(orderSchema.safeParse({ ...order, items: [] }).success).toBe(false));
  it("refuse une taille inconnue", () =>
    expect(orderSchema.safeParse({ ...order, items: [{ id: "x", size: "XXXL", qty: 1 }] }).success).toBe(false));

  it("accepte les pointures, tailles de pantalon et la taille unique du catalogue", () => {
    for (const it of [{ id: "jean-brut", size: "42" }, { id: "derby-cognac", size: "43" }, { id: "casquette-trucker", size: "Unique" }]) {
      expect(orderSchema.safeParse({ ...order, items: [{ ...it, qty: 1 }] }).success).toBe(true);
    }
  });

  it("refuse une taille qui n'existe pas pour l'article", () => {
    expect(orderSchema.safeParse({ ...order, items: [{ id: "tee-bone", size: "42", qty: 1 }] }).success).toBe(false);
    expect(orderSchema.safeParse({ ...order, items: [{ id: "sneaker-blanc", size: "M", qty: 1 }] }).success).toBe(false);
  });
  it("refuse une quantité négative", () =>
    expect(orderSchema.safeParse({ ...order, items: [{ id: "x", size: "M", qty: -1 }] }).success).toBe(false));
  it("refuse un téléphone invalide", () => expect(orderSchema.safeParse({ ...order, phone: "abc" }).success).toBe(false));
});
