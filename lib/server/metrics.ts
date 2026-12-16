import client from "prom-client";

/**
 * Métriques Prometheus exposées sur /api/metrics.
 * Un seul registre par processus (le rechargement à chaud de Next ne doit pas les dupliquer).
 */
type Metrics = {
  registry: client.Registry;
  httpRequests: client.Counter<"method" | "route" | "status">;
  httpDuration: client.Histogram<"method" | "route" | "status">;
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
  return {
    registry,
    httpRequests: new client.Counter({
      name: "http_requests_total",
      help: "Nombre de requêtes API",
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

/** Enveloppe un handler d'API pour compter les requêtes et mesurer leur durée. */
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
      end(labels);
    }
  };
}
