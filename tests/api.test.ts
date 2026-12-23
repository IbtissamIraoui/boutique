import { beforeEach, describe, expect, it, vi } from "vitest";

/** Tests des routes API avec une base simulée (pas besoin de PostgreSQL pour la CI). */
const db = vi.hoisted(() => ({
  $queryRaw: vi.fn(),
  user: { findUnique: vi.fn(), create: vi.fn() },
}));
vi.mock("@/lib/server/db", () => ({ db }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }) }));

import { GET as health } from "@/app/api/health/route";
import { GET as metricsRoute } from "@/app/api/metrics/route";
import { POST as login } from "@/app/api/auth/login/route";
import { GET as orders } from "@/app/api/orders/route";
import { hashPassword } from "@/lib/server/auth";

const json = (url: string, body: unknown) =>
  new Request(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });

beforeEach(() => vi.clearAllMocks());

describe("GET /api/health", () => {
  it("répond 200 quand la base répond", async () => {
    db.$queryRaw.mockResolvedValue([{ "?column?": 1 }]);
    const res = await health(new Request("http://x/api/health"));
    expect(res.status).toBe(200);
    expect((await res.json()).checks.database.status).toBe("up");
  });

  it("répond 503 quand la base est indisponible", async () => {
    db.$queryRaw.mockRejectedValue(new Error("down"));
    const res = await health(new Request("http://x/api/health"));
    expect(res.status).toBe(503);
  });

  it("liveness : ne touche pas à la base", async () => {
    const res = await health(new Request("http://x/api/health?probe=live"));
    expect(res.status).toBe(200);
    expect(db.$queryRaw).not.toHaveBeenCalled();
  });
});

describe("POST /api/auth/login", () => {
  it("connecte avec le bon mot de passe et pose le cookie", async () => {
    db.user.findUnique.mockResolvedValue({
      id: "u1", email: "a@b.ma", name: "A", role: "CUSTOMER", passwordHash: await hashPassword("motdepasse1"),
    });
    const res = await login(json("http://x/api/auth/login", { email: "a@b.ma", password: "motdepasse1" }));
    expect(res.status).toBe(200);
    expect(res.headers.get("set-cookie")).toMatch(/ma_session=.+HttpOnly/i);
  });

  it("refuse un mauvais mot de passe sans dire si le compte existe", async () => {
    db.user.findUnique.mockResolvedValue(null);
    const res = await login(json("http://x/api/auth/login", { email: "a@b.ma", password: "x" }));
    expect(res.status).toBe(401);
    expect((await res.json()).error).toBe("E-mail ou mot de passe incorrect");
  });

  it("refuse une requête mal formée", async () => {
    const res = await login(json("http://x/api/auth/login", { email: "pas-un-email" }));
    expect(res.status).toBe(400);
  });
});

describe("GET /api/orders", () => {
  it("exige une connexion", async () => {
    const res = await orders(new Request("http://x/api/orders"));
    expect(res.status).toBe(401);
  });
});

describe("GET /api/metrics", () => {
  it("expose les métriques au format Prometheus", async () => {
    const res = await metricsRoute(new Request("http://x/api/metrics"));
    const body = await res.text();
    expect(res.headers.get("content-type")).toMatch(/text\/plain/);
    expect(body).toContain("http_requests_total");
    expect(body).toContain('route="/api/auth/login"');
    expect(body).toContain("boutique_logins_total");
  });
});
