// Accès à l'espace admin : authentification HTTP Basic avec le mot de passe ADMIN_PASSWORD
// (fichier .env.local). Le nom d'utilisateur saisi n'a pas d'importance.
import { createHash, timingSafeEqual } from "node:crypto";

export const ADMIN_REALM = 'Basic realm="Maison Atlas admin", charset="UTF-8"';

export type AdminCheck = "ok" | "unauthorized" | "not-configured";

const digest = (s: string) => createHash("sha256").update(s, "utf8").digest();

/** Vérifie l'en-tête Authorization. Comparaison en temps constant. */
export function checkAdmin(authorization: string | null): AdminCheck {
  const expected = process.env.ADMIN_PASSWORD;
  if (!expected || expected.length < 8) return "not-configured";
  if (!authorization?.startsWith("Basic ")) return "unauthorized";
  let decoded: string;
  try {
    decoded = Buffer.from(authorization.slice(6), "base64").toString("utf8");
  } catch {
    return "unauthorized";
  }
  const password = decoded.slice(decoded.indexOf(":") + 1);
  return timingSafeEqual(digest(password), digest(expected)) ? "ok" : "unauthorized";
}

/** Réponse à renvoyer quand l'accès est refusé. */
export function adminDenied(result: Exclude<AdminCheck, "ok">): Response {
  if (result === "not-configured") {
    return new Response(
      "Espace admin désactivé : définissez ADMIN_PASSWORD (8 caractères minimum) dans .env.local puis relancez le serveur.",
      { status: 503, headers: { "Content-Type": "text/plain; charset=utf-8" } },
    );
  }
  return new Response("Accès réservé.", {
    status: 401,
    headers: { "WWW-Authenticate": ADMIN_REALM, "Content-Type": "text/plain; charset=utf-8" },
  });
}
