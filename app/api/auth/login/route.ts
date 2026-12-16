import { NextResponse } from "next/server";
import { db } from "@/lib/server/db";
import { checkPassword } from "@/lib/server/auth";
import { instrument, metrics } from "@/lib/server/metrics";
import { SESSION_COOKIE, sessionCookieOptions, signSession } from "@/lib/session";
import { firstError, loginSchema } from "@/lib/validation";

export const runtime = "nodejs";

export const POST = instrument("/api/auth/login", async (req: Request) => {
  const parsed = loginSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: firstError(parsed.error) }, { status: 400 });

  const user = await db.user.findUnique({ where: { email: parsed.data.email } });
  // Même message que le compte existe ou non : on ne révèle pas quels e-mails sont inscrits.
  if (!user || !(await checkPassword(parsed.data.password, user.passwordHash))) {
    metrics.logins.inc({ result: "failure" });
    return NextResponse.json({ error: "E-mail ou mot de passe incorrect" }, { status: 401 });
  }

  metrics.logins.inc({ result: "success" });
  const res = NextResponse.json({ user: { id: user.id, name: user.name, email: user.email } });
  res.cookies.set(SESSION_COOKIE, await signSession(user), sessionCookieOptions);
  return res;
});
