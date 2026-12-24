import { describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { config, middleware } from "@/middleware";
import { SESSION_COOKIE, signSession } from "@/lib/session";

/** Pages réservées (/compte, /commande) : redirection vers /connexion sans session valide (US04). */
const request = (path: string, token?: string) =>
  new NextRequest(`http://localhost:3000${path}`, token ? { headers: { cookie: `${SESSION_COOKIE}=${token}` } } : undefined);

describe("middleware", () => {
  it("protège /compte et /commande", () => {
    expect(config.matcher).toEqual(["/compte/:path*", "/commande"]);
  });

  it("redirige vers /connexion en gardant la page demandée", async () => {
    const res = await middleware(request("/compte"));
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe("http://localhost:3000/connexion?next=%2Fcompte");
  });

  it("redirige si le jeton est invalide", async () => {
    const res = await middleware(request("/commande", "jeton-invalide"));
    expect(res.headers.get("location")).toContain("/connexion?next=%2Fcommande");
  });

  it("laisse passer un client connecté", async () => {
    const token = await signSession({ id: "u1", email: "a@b.ma", name: "A", role: "CUSTOMER" });
    const res = await middleware(request("/compte", token));
    expect(res.headers.get("location")).toBeNull();
    expect(res.headers.get("x-middleware-next")).toBe("1");
  });
});
