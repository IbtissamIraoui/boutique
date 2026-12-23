import { metrics, metricsAccessAllowed } from "@/lib/server/metrics";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Point de collecte Prometheus (format texte d'exposition, version 0.0.4).
 * Protégé par jeton seulement si METRICS_TOKEN est défini (voir lib/server/metrics.ts).
 */
export async function GET(req: Request) {
  if (!metricsAccessAllowed(req.headers.get("authorization"))) {
    return new Response("Non autorisé\n", {
      status: 401,
      headers: { "Content-Type": "text/plain; charset=utf-8", "WWW-Authenticate": 'Bearer realm="metrics"' },
    });
  }
  return new Response(await metrics.registry.metrics(), {
    headers: { "Content-Type": metrics.registry.contentType, "Cache-Control": "no-store" },
  });
}
