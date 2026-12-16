import { describe, expect, it } from "vitest";
import { signSession, verifySession } from "@/lib/session";
import { checkPassword, hashPassword } from "@/lib/server/auth";

const user = { id: "u1", email: "safaa@example.com", name: "Safaa", role: "CUSTOMER" as const };

describe("session", () => {
  it("signe puis relit la session", async () => {
    const token = await signSession(user);
    expect(await verifySession(token)).toEqual(user);
  });

  it("rejette un jeton modifié", async () => {
    const token = await signSession(user);
    const [h, , s] = token.split(".");
    const forged = Buffer.from(JSON.stringify({ sub: "admin", role: "ADMIN" })).toString("base64url");
    expect(await verifySession(`${h}.${forged}.${s}`)).toBeNull();
  });

  it("rejette l'absence de jeton", async () => {
    expect(await verifySession(undefined)).toBeNull();
    expect(await verifySession("n'importe quoi")).toBeNull();
  });
});

describe("mots de passe", () => {
  it("ne stocke jamais le mot de passe en clair et le vérifie", async () => {
    const hash = await hashPassword("motdepasse1");
    expect(hash).not.toContain("motdepasse1");
    expect(await checkPassword("motdepasse1", hash)).toBe(true);
    expect(await checkPassword("autre", hash)).toBe(false);
  });
});
