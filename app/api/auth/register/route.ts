import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/server/db";
import { hashPassword } from "@/lib/server/auth";
import { instrument, metrics } from "@/lib/server/metrics";
import { SESSION_COOKIE, sessionCookieOptions, signSession } from "@/lib/session";
import { firstError, registerSchema } from "@/lib/validation";

export const runtime = "nodejs";

export const POST = instrument("/api/auth/register", async (req: Request) => {
  const parsed = registerSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: firstError(parsed.error) }, { status: 400 });
  const { name, email, password } = parsed.data;

  try {
    const user = await db.user.create({ data: { name, email, passwordHash: await hashPassword(password) } });
    metrics.signups.inc();
    const res = NextResponse.json({ user: { id: user.id, name: user.name, email: user.email } }, { status: 201 });
    res.cookies.set(SESSION_COOKIE, await signSession(user), sessionCookieOptions);
    return res;
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      return NextResponse.json({ error: "Un compte existe déjà avec cet e-mail" }, { status: 409 });
    }
    throw e;
  }
});
