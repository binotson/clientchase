import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { adminAuth } from "./firebase-admin";
import { prisma } from "./db";

export const SESSION_COOKIE = "__session";
export const SESSION_MAX_AGE_MS = 5 * 24 * 60 * 60 * 1000; // 5 days

export type SessionUser = {
  id: string;
  firebaseUid: string;
  email: string;
  settings: {
    fullName: string;
    businessName: string;
    currency: string;
    timeZone: string;
    dateFormat: string;
    theme: string;
    onboarded: boolean;
  };
};

/**
 * Resolve the signed-in user from the httpOnly Firebase session cookie.
 * The cookie is verified with the Firebase Admin SDK (signature, expiry and revocation),
 * so the identity is never taken from anything the browser claims.
 */
export const getCurrentUser = cache(async (): Promise<SessionUser | null> => {
  const store = await cookies();
  const sessionCookie = store.get(SESSION_COOKIE)?.value;
  if (!sessionCookie) return null;

  let uid: string;
  try {
    const decoded = await adminAuth().verifySessionCookie(sessionCookie, true);
    uid = decoded.uid;
  } catch {
    return null;
  }

  const user = await prisma.user.findUnique({ where: { firebaseUid: uid }, include: { settings: true } });
  if (!user) return null;
  const s = user.settings;
  return {
    id: user.id,
    firebaseUid: user.firebaseUid,
    email: user.email,
    settings: {
      fullName: s?.fullName ?? "",
      businessName: s?.businessName ?? "",
      currency: s?.currency ?? "USD",
      timeZone: s?.timeZone ?? "UTC",
      dateFormat: s?.dateFormat ?? "MMM d, yyyy",
      theme: s?.theme ?? "system",
      onboarded: Boolean(s?.onboardedAt),
    },
  };
});

/** For pages: redirect to login (or onboarding) when there is no valid session. */
export async function requireUser(opts: { allowUnonboarded?: boolean } = {}): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (!opts.allowUnonboarded && !user.settings.onboarded) redirect("/onboarding");
  return user;
}

/**
 * For server actions: the session is re-verified on every call. If it has expired or been
 * revoked, the user is sent to sign in again (no data is read or written).
 */
export async function requireUserForAction(): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login?expired=1");
  return user;
}
