import { NextResponse } from "next/server";
import { z } from "zod";
import { adminAuth } from "@/lib/server/firebase-admin";
import { SESSION_COOKIE, SESSION_MAX_AGE_MS, forgetRevocationState } from "@/lib/server/auth";
import { upsertUserFromFirebase } from "@/lib/server/users";
import { clientIp, rateLimit } from "@/lib/server/rate-limit";
import { isSameOrigin } from "@/lib/server/request";
import { prisma } from "@/lib/server/db";

export const runtime = "nodejs";

const bodySchema = z.object({ idToken: z.string().min(20).max(5000) });

/** Exchange a fresh Firebase ID token for an httpOnly session cookie. */
export async function POST(req: Request) {
  if (!isSameOrigin(req)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const limit = rateLimit(`session:${clientIp(req.headers)}`, 20, 60_000);
  if (!limit.ok) {
    return NextResponse.json(
      { error: "Too many sign-in attempts. Please wait a moment and try again." },
      { status: 429, headers: { "Retry-After": String(limit.retryAfter) } },
    );
  }

  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid request" }, { status: 400 });

  try {
    const auth = adminAuth();
    const decoded = await auth.verifyIdToken(parsed.data.idToken, true);
    // Only accept recently-issued tokens, i.e. a genuine fresh sign-in.
    if (Date.now() / 1000 - decoded.auth_time > 5 * 60) {
      return NextResponse.json({ error: "Please sign in again." }, { status: 401 });
    }
    if (!decoded.email) return NextResponse.json({ error: "Your account has no email address." }, { status: 400 });

    const sessionCookie = await auth.createSessionCookie(parsed.data.idToken, { expiresIn: SESSION_MAX_AGE_MS });
    const user = await upsertUserFromFirebase(decoded.uid, decoded.email, (decoded.name as string | undefined) ?? null);
    const settings = await prisma.userSettings.findUnique({ where: { userId: user.id }, select: { onboardedAt: true } });

    const res = NextResponse.json({ ok: true, onboarded: Boolean(settings?.onboardedAt) });
    res.cookies.set(SESSION_COOKIE, sessionCookie, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: SESSION_MAX_AGE_MS / 1000,
    });
    return res;
  } catch (err) {
    console.error("[auth] session creation failed", err instanceof Error ? err.message : err);
    return NextResponse.json({ error: "Could not verify your sign-in. Please try again." }, { status: 401 });
  }
}

/** Sign out: clear the cookie. With ?all=1 also revoke every session for this user (all devices). */
export async function DELETE(req: Request) {
  if (!isSameOrigin(req)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const cookie = req.headers
    .get("cookie")
    ?.split(";")
    .map((c) => c.trim())
    .find((c) => c.startsWith(`${SESSION_COOKIE}=`))
    ?.slice(SESSION_COOKIE.length + 1);
  const everywhere = new URL(req.url).searchParams.get("all") === "1";
  if (cookie && everywhere) {
    try {
      const decoded = await adminAuth().verifySessionCookie(decodeURIComponent(cookie));
      await adminAuth().revokeRefreshTokens(decoded.sub);
      forgetRevocationState(decoded.sub);
    } catch {
      // cookie already invalid – nothing to revoke
    }
  }
  const res = NextResponse.json({ ok: true });
  res.cookies.set(SESSION_COOKIE, "", { httpOnly: true, path: "/", maxAge: 0, sameSite: "lax", secure: process.env.NODE_ENV === "production" });
  return res;
}
