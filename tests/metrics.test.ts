import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { instrument, metrics, metricsAccessAllowed } from "@/lib/server/metrics";
import { GET as metricsRoute } from "@/app/api/metrics/route";

/** Tests de l'API Metrics (US05) : format Prometheus, compteurs, erreurs, durée, accès. */

const scrape = (headers?: HeadersInit) => metricsRoute(new Request("http://x/api/metrics", { headers }));
const text = async (headers?: HeadersInit) => (await scrape(headers)).text();

/** Valeur d'une série dans le texte Prometheus, ou undefined si absente. */
function sample(body: string, name: string, labels: Record<string, string>) {
  const wanted = Object.entries(labels).map(([k, v]) => `${k}="${v}"`);
  const line = body
    .split("\n")
    .find((l) => l.startsWith(`${name}{`) && wanted.every((w) => l.includes(w)));
  return line === undefined ? undefined : Number(line.slice(line.lastIndexOf(" ") + 1));
}

beforeEach(() => metrics.registry.resetMetrics());
afterEach(() => vi.unstubAllEnvs());

describe("GET /api/metrics — format", () => {
  it("répond 200 au format texte Prometheus 0.0.4", async () => {
    const res = await scrape();
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("text/plain; version=0.0.4; charset=utf-8");
    expect(res.headers.get("cache-control")).toBe("no-store");
  });

  it("déclare chaque métrique avec # HELP et # TYPE", async () => {
    const body = await text();
    for (const [name, type] of [
      ["http_requests_total", "counter"],
      ["http_request_errors_total", "counter"],
      ["http_request_duration_seconds", "histogram"],
      ["boutique_app_info", "gauge"],
      ["boutique_orders_total", "counter"],
      ["boutique_revenue_mad_total", "counter"],
      ["boutique_signups_total", "counter"],
      ["boutique_logins_total", "counter"],
    ]) {
      expect(body).toContain(`# HELP ${name} `);
      expect(body).toContain(`# TYPE ${name} ${type}`);
    }
  });

  it("inclut les métriques par défaut de Node.js avec le libellé app", async () => {
    const body = await text();
    expect(body).toMatch(/^process_cpu_user_seconds_total\{app="boutique"\} \d/m);
    expect(body).toMatch(/^nodejs_heap_size_used_bytes\{app="boutique"\} \d/m);
  });

  it("chaque ligne de donnée respecte la syntaxe d'exposition", async () => {
    const lines = (await text()).split("\n").filter((l) => l && !l.startsWith("#"));
    expect(lines.length).toBeGreaterThan(20);
    // Valeur numérique, NaN ou ±Inf (Prometheus lit NaN sans tenir compte de la casse).
    for (const l of lines) expect(l).toMatch(/^[a-zA-Z_:][a-zA-Z0-9_:]*(\{.*\})? (-?[\d.]+(e[+-]?\d+)?|nan|[+-]inf)$/i);
  });
});

describe("instrument() — requêtes, erreurs et durée", () => {
  const ok = instrument("/api/test", async () => new Response("ok", { status: 200 }));
  const notFound = instrument("/api/test", async () => new Response("non", { status: 404 }));
  const broken = instrument("/api/test", async () => new Response("ko", { status: 503 }));
  const crash = instrument("/api/test", async () => {
    throw new Error("panne");
  });

  it("compte les requêtes par méthode, route et code", async () => {
    await ok(new Request("http://x/api/test"));
    await ok(new Request("http://x/api/test"));
    await notFound(new Request("http://x/api/test", { method: "POST" }));
    const body = await text();
    expect(sample(body, "http_requests_total", { method: "GET", route: "/api/test", status: "200" })).toBe(2);
    expect(sample(body, "http_requests_total", { method: "POST", route: "/api/test", status: "404" })).toBe(1);
  });

  it("ne compte pas les 2xx et 4xx comme des erreurs serveur", async () => {
    await ok(new Request("http://x/api/test"));
    await notFound(new Request("http://x/api/test"));
    expect(sample(await text(), "http_request_errors_total", { route: "/api/test" })).toBeUndefined();
  });

  it("compte une réponse 5xx comme une erreur", async () => {
    const res = await broken(new Request("http://x/api/test"));
    expect(res.status).toBe(503);
    expect(sample(await text(), "http_request_errors_total", { route: "/api/test", status: "503" })).toBe(1);
  });

  it("compte une exception comme une erreur 500 et la laisse remonter", async () => {
    await expect(crash(new Request("http://x/api/test"))).rejects.toThrow("panne");
    const body = await text();
    expect(sample(body, "http_requests_total", { route: "/api/test", status: "500" })).toBe(1);
    expect(sample(body, "http_request_errors_total", { route: "/api/test", status: "500" })).toBe(1);
  });

  it("mesure la durée dans l'histogramme", async () => {
    const slow = instrument("/api/lent", async () => {
      await new Promise((r) => setTimeout(r, 20));
      return new Response("ok");
    });
    await slow(new Request("http://x/api/lent"));
    const body = await text();
    const labels = { method: "GET", route: "/api/lent", status: "200" };
    expect(sample(body, "http_request_duration_seconds_count", labels)).toBe(1);
    expect(sample(body, "http_request_duration_seconds_sum", labels)).toBeGreaterThanOrEqual(0.015);
    expect(sample(body, "http_request_duration_seconds_bucket", { ...labels, le: "+Inf" })).toBe(1);
    expect(sample(body, "http_request_duration_seconds_bucket", { ...labels, le: "0.01" })).toBe(0);
  });

  it("utilise le gabarit de route, jamais l'URL reçue ni ses paramètres", async () => {
    await ok(new Request("http://x/api/test?email=client@exemple.ma&token=abc"));
    const body = await text();
    expect(body).not.toContain("client@exemple.ma");
    expect(body).not.toContain("token=abc");
    expect(body).not.toContain("?");
  });
});

describe("absence de données sensibles", () => {
  it("n'expose ni secret, ni URL de base, ni variable d'environnement", async () => {
    vi.stubEnv("DATABASE_URL", "postgresql://admin:motdepasse-secret@db:5432/boutique");
    const body = await text();
    expect(body).not.toContain(process.env.AUTH_SECRET!);
    expect(body).not.toContain("motdepasse-secret");
    expect(body).not.toContain("postgresql://");
    expect(body).not.toMatch(/[\w.+-]+@[\w-]+\.[\w.]+/); // aucune adresse e-mail
  });

  it("publie la version de l'application", async () => {
    expect(sample(await text(), "boutique_app_info", { version: "dev" })).toBe(1);
  });
});

describe("contrôle d'accès facultatif (METRICS_TOKEN)", () => {
  it("accès libre quand METRICS_TOKEN n'est pas défini", async () => {
    vi.stubEnv("METRICS_TOKEN", "");
    expect((await scrape()).status).toBe(200);
  });

  it("401 sans jeton ou avec un mauvais jeton quand METRICS_TOKEN est défini", async () => {
    vi.stubEnv("METRICS_TOKEN", "jeton-de-test-prometheus");
    const none = await scrape();
    expect(none.status).toBe(401);
    expect(none.headers.get("www-authenticate")).toMatch(/^Bearer/);
    expect(await none.text()).not.toContain("http_requests_total");
    expect((await scrape({ Authorization: "Bearer mauvais" })).status).toBe(401);
    expect((await scrape({ Authorization: "Basic jeton-de-test-prometheus" })).status).toBe(401);
  });

  it("200 avec le bon jeton Bearer", async () => {
    vi.stubEnv("METRICS_TOKEN", "jeton-de-test-prometheus");
    const res = await scrape({ Authorization: "Bearer jeton-de-test-prometheus" });
    expect(res.status).toBe(200);
    expect(await res.text()).toContain("http_requests_total");
  });

  it("metricsAccessAllowed compare des jetons de longueurs différentes sans erreur", () => {
    expect(metricsAccessAllowed("Bearer court", "un-jeton-bien-plus-long")).toBe(false);
    expect(metricsAccessAllowed(null, "x")).toBe(false);
    expect(metricsAccessAllowed(null, undefined)).toBe(true);
  });

  it("metricsAccessAllowed lit l'en-tête Bearer sans tenir compte de la casse ni des espaces", () => {
    expect(metricsAccessAllowed("bearer   secret ", "secret")).toBe(true);
    expect(metricsAccessAllowed("Bearer", "secret")).toBe(false);
    expect(metricsAccessAllowed("Bearer ", "secret")).toBe(false);
    expect(metricsAccessAllowed("Bearersecret", "secret")).toBe(false);
  });

  it("metricsAccessAllowed reste rapide avec un en-tête hostile très long", () => {
    const hostile = "Bearer" + " ".repeat(100_000) + "x".repeat(100_000) + "\n";
    const start = performance.now();
    expect(metricsAccessAllowed(hostile, "secret")).toBe(false);
    expect(performance.now() - start).toBeLessThan(100);
  });
});
