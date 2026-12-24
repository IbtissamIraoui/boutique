import { beforeEach, describe, expect, it, vi } from "vitest";
import { Prisma } from "@prisma/client";

/**
 * Tests des routes API métier (US04) : comptes, catalogue, commandes.
 * Base Prisma simulée et cookie de session contrôlé : aucun PostgreSQL nécessaire.
 */
const state = vi.hoisted(() => ({ token: undefined as string | undefined }));
const db = vi.hoisted(() => ({
  user: { create: vi.fn() },
  product: { findMany: vi.fn(), updateMany: vi.fn() },
  order: { findMany: vi.fn(), create: vi.fn() },
  $transaction: vi.fn(),
}));
vi.mock("@/lib/server/db", () => ({ db }));
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: () => (state.token ? { value: state.token } : undefined) }),
}));

import { POST as register } from "@/app/api/auth/register/route";
import { POST as logout } from "@/app/api/auth/logout/route";
import { GET as me } from "@/app/api/auth/me/route";
import { GET as products } from "@/app/api/products/route";
import { GET as listOrders, POST as createOrder } from "@/app/api/orders/route";
import { metrics } from "@/lib/server/metrics";
import { PRODUCTS } from "@/lib/products";
import { signSession, verifySession, type SessionUser } from "@/lib/session";
import { FREE_SHIPPING_FROM, SHIPPING_FEE } from "@/lib/pricing";

const client: SessionUser = { id: "u1", email: "client@exemple.ma", name: "Client", role: "CUSTOMER" };
const post = (url: string, body: unknown) =>
  new Request(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
const counter = async (name: string) => (await metrics.registry.getSingleMetricAsString(name)).split("\n").pop()!;
const login = async () => {
  state.token = await signSession(client);
};

beforeEach(() => {
  vi.clearAllMocks();
  state.token = undefined;
});

describe("POST /api/auth/register", () => {
  const valid = { name: "Salma", email: "Salma@Exemple.MA", password: "motdepasse1" };

  it("crée le compte, hache le mot de passe et ouvre la session", async () => {
    db.user.create.mockImplementation(async ({ data }) => ({ id: "u2", ...data }));
    const res = await register(post("http://x/api/auth/register", valid));
    expect(res.status).toBe(201);
    expect((await res.json()).user).toEqual({ id: "u2", name: "Salma", email: "salma@exemple.ma" });

    const data = db.user.create.mock.calls[0]![0].data;
    expect(data.passwordHash).toMatch(/^\$2[aby]\$/);
    expect(data).not.toHaveProperty("password");

    const cookie = res.headers.get("set-cookie")!;
    expect(cookie).toMatch(/ma_session=.+; .*HttpOnly/i);
    expect(await counter("boutique_signups_total")).toMatch(/ 1$/);
  });

  it.each([
    [{ ...valid, password: "court1" }, "8 caractères minimum"],
    [{ ...valid, password: "sanschiffre" }, "Au moins un chiffre"],
    [{ ...valid, email: "pas-un-email" }, "E-mail invalide"],
    [{ ...valid, name: "A" }, "Nom trop court"],
  ])("refuse des données invalides (%#)", async (body, message) => {
    const res = await register(post("http://x/api/auth/register", body));
    expect(res.status).toBe(400);
    expect((await res.json()).error).toBe(message);
    expect(db.user.create).not.toHaveBeenCalled();
  });

  it("refuse un corps qui n'est pas du JSON", async () => {
    const res = await register(new Request("http://x/api/auth/register", { method: "POST", body: "{pas du json" }));
    expect(res.status).toBe(400);
  });

  it("répond 409 si l'e-mail est déjà inscrit", async () => {
    db.user.create.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError("Unique constraint", { code: "P2002", clientVersion: "test" }),
    );
    const res = await register(post("http://x/api/auth/register", valid));
    expect(res.status).toBe(409);
    expect((await res.json()).error).toBe("Un compte existe déjà avec cet e-mail");
  });

  it("laisse remonter une panne de base (500, comptée comme erreur)", async () => {
    db.user.create.mockRejectedValue(new Error("connexion perdue"));
    await expect(register(post("http://x/api/auth/register", valid))).rejects.toThrow("connexion perdue");
    expect(await metrics.registry.getSingleMetricAsString("http_request_errors_total")).toContain(
      'route="/api/auth/register",status="500"',
    );
  });
});

describe("POST /api/auth/logout", () => {
  it("efface le cookie de session", async () => {
    const res = await logout(new Request("http://x/api/auth/logout", { method: "POST" }));
    expect(res.status).toBe(200);
    expect(res.headers.get("set-cookie")).toMatch(/ma_session=;.*Max-Age=0/i);
  });
});

describe("GET /api/auth/me", () => {
  it("401 sans session", async () => {
    const res = await me(new Request("http://x/api/auth/me"));
    expect(res.status).toBe(401);
    expect((await res.json()).user).toBeNull();
  });

  it("renvoie l'utilisateur de la session", async () => {
    await login();
    const res = await me(new Request("http://x/api/auth/me"));
    expect(res.status).toBe(200);
    expect((await res.json()).user).toEqual(client);
  });

  it("401 avec un jeton falsifié", async () => {
    state.token = (await signSession(client)).slice(0, -2) + "xx";
    expect(await verifySession(state.token)).toBeNull();
    expect((await me(new Request("http://x/api/auth/me"))).status).toBe(401);
  });
});

describe("GET /api/products", () => {
  it("fusionne les fiches du catalogue avec le prix et le stock de la base", async () => {
    const [a, b] = PRODUCTS;
    db.product.findMany.mockResolvedValue([
      { id: a!.id, price: 111, stock: 3, active: true },
      { id: b!.id, price: 222, stock: 0, active: true },
      { id: "inconnu-en-base", price: 1, stock: 1, active: true },
    ]);
    const res = await products(new Request("http://x/api/products"));
    expect(res.status).toBe(200);
    const list = (await res.json()).products;
    expect(list).toHaveLength(2);
    expect(list[0]).toMatchObject({ id: a!.id, name: a!.name, price: 111, stock: 3 });
    expect(list[1]).toMatchObject({ id: b!.id, price: 222, stock: 0 });
    expect(db.product.findMany).toHaveBeenCalledWith({ where: { active: true } });
  });
});

describe("/api/orders", () => {
  const product = PRODUCTS[0]!;
  const size = product.sizes[0]!;
  const order = {
    firstName: "Salma",
    lastName: "Benali",
    phone: "+212 600 000 000",
    address: "12 rue des Oudayas",
    city: "Rabat",
    postalCode: "",
    items: [{ id: product.id, size, qty: 2 }],
  };
  const row = (over: Partial<{ price: number; stock: number; active: boolean }> = {}) => ({
    id: product.id, name: product.name, price: 300, stock: 10, active: true, ...over,
  });
  /** Simule $transaction : exécute le callback avec le client simulé. */
  const withTransaction = () => db.$transaction.mockImplementation(async (fn: (tx: typeof db) => unknown) => fn(db));

  it("GET renvoie uniquement les commandes du client connecté", async () => {
    await login();
    db.order.findMany.mockResolvedValue([{ id: "o1" }]);
    const res = await listOrders(new Request("http://x/api/orders"));
    expect(res.status).toBe(200);
    expect((await res.json()).orders).toEqual([{ id: "o1" }]);
    expect(db.order.findMany.mock.calls[0]![0].where).toEqual({ userId: client.id });
  });

  it("POST exige une connexion", async () => {
    const res = await createOrder(post("http://x/api/orders", order));
    expect(res.status).toBe(401);
    expect(db.$transaction).not.toHaveBeenCalled();
  });

  it("POST refuse un panier vide ou une taille inexistante", async () => {
    await login();
    const empty = await createOrder(post("http://x/api/orders", { ...order, items: [] }));
    expect(empty.status).toBe(400);
    expect((await empty.json()).error).toBe("Panier vide");

    const badSize = await createOrder(post("http://x/api/orders", { ...order, items: [{ id: product.id, size: "XXXL", qty: 1 }] }));
    expect(badSize.status).toBe(400);
    expect((await badSize.json()).error).toBe("Taille indisponible pour cet article");
  });

  it("POST crée la commande au prix de la base (jamais celui du navigateur) et décrémente le stock", async () => {
    await login();
    withTransaction();
    db.product.findMany.mockResolvedValue([row()]);
    db.product.updateMany.mockResolvedValue({ count: 1 });
    db.order.create.mockImplementation(async ({ data }) => ({ id: "o1", ...data }));

    const res = await createOrder(post("http://x/api/orders", { ...order, items: [{ ...order.items[0], price: 1 }] }));
    expect(res.status).toBe(201);
    const created = (await res.json()).order;
    expect(created.subtotal).toBe(600);
    expect(created.shipping).toBe(600 >= FREE_SHIPPING_FROM ? 0 : SHIPPING_FEE);
    expect(created.total).toBe(created.subtotal + created.shipping);
    expect(created.userId).toBe(client.id);
    expect(created.postalCode).toBeNull();
    expect(created.reference).toMatch(/^CMD-\d{8}-[0-9A-Z]{4}$/);

    expect(db.product.updateMany).toHaveBeenCalledWith({
      where: { id: product.id, stock: { gte: 2 } },
      data: { stock: { decrement: 2 } },
    });
    expect(await counter("boutique_orders_total")).toMatch(/ 1$/);
    expect(await counter("boutique_revenue_mad_total")).toMatch(new RegExp(` ${created.total}$`));
  });

  it("POST répond 409 si le stock a été pris entre-temps (aucune commande créée)", async () => {
    await login();
    withTransaction();
    db.product.findMany.mockResolvedValue([row()]);
    db.product.updateMany.mockResolvedValue({ count: 0 });
    const res = await createOrder(post("http://x/api/orders", order));
    expect(res.status).toBe(409);
    expect((await res.json()).error).toBe(`Stock insuffisant pour ${product.name}`);
    expect(db.order.create).not.toHaveBeenCalled();
  });

  it("POST répond 409 pour un article désactivé", async () => {
    await login();
    withTransaction();
    db.product.findMany.mockResolvedValue([row({ active: false })]);
    const res = await createOrder(post("http://x/api/orders", order));
    expect(res.status).toBe(409);
    expect((await res.json()).error).toBe(`Article indisponible : ${product.id}`);
  });

  it("POST laisse remonter une panne de base inattendue", async () => {
    await login();
    db.$transaction.mockRejectedValue(new Error("base indisponible"));
    await expect(createOrder(post("http://x/api/orders", order))).rejects.toThrow("base indisponible");
  });
});
