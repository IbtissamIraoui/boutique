import { NextResponse } from "next/server";
import { db } from "@/lib/server/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Sonde de santé (Docker HEALTHCHECK, Kubernetes, smoke test du pipeline).
 * 200 si l'application et la base répondent, 503 sinon.
 * ?probe=live ne vérifie que le processus (liveness), sans la base.
 */
export async function GET(req: Request) {
  const started = Date.now();
  const base = {
    service: "boutique",
    version: process.env.APP_VERSION ?? "dev",
    uptime: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
  };

  if (new URL(req.url).searchParams.get("probe") === "live") {
    return NextResponse.json({ status: "ok", ...base });
  }

  try {
    await db.$queryRaw`SELECT 1`;
    return NextResponse.json({ status: "ok", ...base, checks: { database: { status: "up", latencyMs: Date.now() - started } } });
  } catch {
    return NextResponse.json({ status: "error", ...base, checks: { database: { status: "down" } } }, { status: 503 });
  }
}
