import { timingSafeEqual } from "node:crypto";
import client from "prom-client";

/**
 * Métriques Prometheus exposées sur /api/metrics (US05).
 * Un seul registre par processus (le rechargement à chaud de Next ne doit pas les dupliquer).
 *
 * Aucune donnée personnelle dans les libellés : uniquement la méthode, la route (gabarit fixe)
 * et le code HTTP. Jamais d'e-mail, d'identifiant client, d'URL complète ni de paramètre de requête.
 */
type HttpLabels = "method" | "route" | "status";

type Metrics = {
  registry: client.Registry;
  httpRequests: client.Counter<HttpLabels>;
  httpErrors: client.Counter<HttpLabels>;
  httpDuration: client.Histogram<HttpLabels>;
  appInfo: client.Gauge<"version">;
  ordersCreated: client.Counter;
  orderRevenue: client.Counter;
  signups: client.Counter;
  logins: client.Counter<"result">;
};

const g = globalThis as unknown as { __metrics?: Metrics };

function create(): Metrics {
  const registry = new client.Registry();
  registry.setDefaultLabels({ app: "boutique" });
  client.collectDefaultMetrics({ register: registry });

  const appInfo = new client.Gauge({
    name: "boutique_app_info",
    help: "Version de l'application en cours d'exécution (valeur toujours 1)",
    labelNames: ["version"],
    registers: [registry],
    // Recalculée à chaque collecte : reste présente même après une remise à zéro du registre.
    collect() {
      this.set({ version: process.env.APP_VERSION ?? "dev" }, 1);
    },
  });

  return {
    registry,
    appInfo,
    httpRequests: new client.Counter({
      name: "http_requests_total",
      help: "Nombre de requêtes API",
      labelNames: ["method", "route", "status"],
      registers: [registry],
    }),
    httpErrors: new client.Counter({
      name: "http_request_errors_total",
      help: "Requêtes API terminées en erreur serveur (code 5xx ou exception)",
      labelNames: ["method", "route", "status"],
      registers: [registry],
    }),
    httpDuration: new client.Histogram({
      name: "http_request_duration_seconds",
      help: "Durée des requêtes API",
      labelNames: ["method", "route", "status"],
      buckets: [0.01, 0.05, 0.1, 0.25, 0.5, 1, 2, 5],
      registers: [registry],
    }),
    ordersCreated: new client.Counter({ name: "boutique_orders_total", help: "Commandes créées", registers: [registry] }),
    orderRevenue: new client.Counter({ name: "boutique_revenue_mad_total", help: "Chiffre d'affaires (MAD)", registers: [registry] }),
    signups: new client.Counter({ name: "boutique_signups_total", help: "Comptes créés", registers: [registry] }),
    logins: new client.Counter({
      name: "boutique_logins_total",
      help: "Tentatives de connexion",
      labelNames: ["result"],
      registers: [registry],
    }),
  };
}

export const metrics = (g.__metrics ??= create());

/**
 * Enveloppe un handler d'API pour compter les requêtes, les erreurs serveur et mesurer la durée.
 * `route` est le gabarit de la route (ex. "/api/orders"), jamais l'URL reçue.
 */
export function instrument<A extends unknown[]>(route: string, handler: (req: Request, ...rest: A) => Promise<Response>) {
  return async (req: Request, ...rest: A): Promise<Response> => {
    const end = metrics.httpDuration.startTimer();
    let status = 500;
    try {
      const res = await handler(req, ...rest);
      status = res.status;
      return res;
    } finally {
      const labels = { method: req.method, route, status: String(status) };
      metrics.httpRequests.inc(labels);
      if (status >= 500) metrics.httpErrors.inc(labels);
      end(labels);
    }
  };
}

/**
 * Contrôle d'accès facultatif à /api/metrics.
 * Sans METRICS_TOKEN, l'accès est libre (réseau interne, Prometheus dans le même cluster).
 * Avec METRICS_TOKEN, il faut l'en-tête `Authorization: Bearer <jeton>`.
 */
export function metricsAccessAllowed(authorization: string | null, token = process.env.METRICS_TOKEN): boolean {
  if (!token) return true;
  // Lecture sans expression régulière : temps linéaire quel que soit l'en-tête reçu (SonarQube S8786).
  const header = (authorization ?? "").trim();
  const space = header.indexOf(" ");
  if (space < 0 || header.slice(0, space).toLowerCase() !== "bearer") return false;
  const given = Buffer.from(header.slice(space + 1).trim());
  if (given.length === 0) return false;
  const expected = Buffer.from(token);
  return given.length === expected.length && timingSafeEqual(given, expected);
}
