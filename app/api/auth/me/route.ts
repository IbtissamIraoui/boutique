import { NextResponse } from "next/server";
import { currentUser } from "@/lib/server/auth";
import { instrument } from "@/lib/server/metrics";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = instrument("/api/auth/me", async () => {
  const user = await currentUser();
  return user ? NextResponse.json({ user }) : NextResponse.json({ user: null }, { status: 401 });
});
