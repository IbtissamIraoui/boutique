import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { adminDenied, checkAdmin } from "@/lib/admin-auth";

/** Demande le mot de passe admin avant d'afficher /admin ou d'appeler /api/admin. */
export function proxy(request: NextRequest) {
  const result = checkAdmin(request.headers.get("authorization"));
  return result === "ok" ? NextResponse.next() : adminDenied(result);
}

export const config = {
  matcher: ["/admin", "/admin/:path*", "/api/admin/:path*"],
};
