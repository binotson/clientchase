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
 * Revocation / disabled-account status per Firebase uid, re-fetched from Firebase at most
 * once per REVOCATION_TTL_MS. Checking it on every request costs a ~0.5 s round trip to Google.
 */
const REVOCATION_TTL_MS = 60_000;
type RevocationState = { validAfterSec: number; disabled: boolean; checkedAt: number };
const revocationCache = new Map<string, RevocationState>();

async function revocationState(uid: string): Promise<RevocationState> {
  const hit = revocationCache.get(uid);
  if (hit && Date.now() - hit.checkedAt < REVOCATION_TTL_MS) return hit;
  const record = await adminAuth().getUser(uid);
  const state: RevocationState = {
    validAfterSec: record.tokensValidAfterTime ? Math.floor(new Date(record.tokensValidAfterTime).getTime() / 1000) : 0,
    disabled: record.disabled,
    checkedAt: Date.now(),
  };
  if (revocationCache.size > 5000) revocationCache.clear();
  revocationCache.set(uid, state);
  return state;
}

/** Forget the cached revocation state, e.g. right after revoking a user's sessions. */
export function forgetRevocationState(uid: string) {
  revocationCache.delete(uid);
}

/**
 * Resolve the signed-in user from the httpOnly Firebase session cookie.
 * The cookie's signature and expiry are verified locally with the Firebase Admin SDK, and
 * revocation / disabled status is checked against Firebase (cached for up to a minute),
 * so the identity is never taken from anything the browser claims.
 */
export const getCurrentUser = cache(async (): Promise<SessionUser | null> => {
  const store = await cookies();
  const sessionCookie = store.get(SESSION_COOKIE)?.value;
  if (!sessionCookie) return null;

  let uid: string;
  let authTime: number;
  try {
    const decoded = await adminAuth().verifySessionCookie(sessionCookie, false);
    uid = decoded.uid;
    authTime = decoded.auth_time;
  } catch {
    return null;
  }

  // The revocation check and the database lookup are independent, so run them together.
  const [revocation, user] = await Promise.all([
    revocationState(uid).catch(() => null),
    prisma.user.findUnique({
      where: { firebaseUid: uid },
      select: {
        id: true,
        firebaseUid: true,
        email: true,
        // Only the fields the app shell needs – never the logo bytes.
        settings: { select: { fullName: true, businessName: true, currency: true, timeZone: true, dateFormat: true, theme: true, onboardedAt: true } },
      },
    }),
  ]);
  if (!revocation || revocation.disabled || authTime < revocation.validAfterSec) return null;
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
