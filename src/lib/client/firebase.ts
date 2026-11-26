"use client";

import { getApp, getApps, initializeApp, type FirebaseApp } from "firebase/app";
import { connectAuthEmulator, getAuth, inMemoryPersistence, setPersistence, type Auth } from "firebase/auth";

let authInstance: Auth | null = null;

export function firebaseConfigured(): boolean {
  return Boolean(process.env.NEXT_PUBLIC_FIREBASE_API_KEY && process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID);
}

function app(): FirebaseApp {
  if (getApps().length) return getApp();
  return initializeApp({
    apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
    authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
    projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
    appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
  });
}

/**
 * Browser Firebase Auth. We keep the Firebase user in memory only: the durable session
 * is the httpOnly cookie minted by the server after it verifies the ID token.
 */
export async function clientAuth(): Promise<Auth> {
  if (authInstance) return authInstance;
  const auth = getAuth(app());
  const emulator = process.env.NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_HOST;
  if (emulator) connectAuthEmulator(auth, `http://${emulator}`, { disableWarnings: true });
  await setPersistence(auth, inMemoryPersistence);
  authInstance = auth;
  return auth;
}

/** Friendly messages for Firebase Auth error codes. */
export function authErrorMessage(err: unknown): string {
  const code = typeof err === "object" && err && "code" in err ? String((err as { code: string }).code) : "";
  switch (code) {
    case "auth/invalid-credential":
    case "auth/wrong-password":
    case "auth/user-not-found":
    case "auth/invalid-login-credentials":
      return "Incorrect email or password.";
    case "auth/email-already-in-use":
      return "An account with this email already exists. Try signing in instead.";
    case "auth/weak-password":
      return "Choose a stronger password (at least 8 characters).";
    case "auth/invalid-email":
      return "Enter a valid email address.";
    case "auth/too-many-requests":
      return "Too many attempts. Please wait a few minutes and try again.";
    case "auth/popup-closed-by-user":
    case "auth/cancelled-popup-request":
      return "The Google sign-in window was closed before finishing.";
    case "auth/popup-blocked":
      return "Your browser blocked the sign-in popup. Allow popups and try again.";
    case "auth/network-request-failed":
      return "Network error. Check your connection and try again.";
    case "auth/expired-action-code":
      return "This link has expired. Request a new password reset email.";
    case "auth/invalid-action-code":
      return "This link is invalid or has already been used.";
    case "auth/requires-recent-login":
      return "For security, please sign in again before changing your password.";
    case "auth/operation-not-allowed":
      return "This sign-in method is not enabled for this project.";
    default:
      return "Something went wrong. Please try again.";
  }
}

/** Exchange the Firebase ID token for a server session cookie. */
export async function createServerSession(idToken: string): Promise<{ onboarded: boolean }> {
  const res = await fetch("/api/auth/session", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ idToken }),
  });
  const data = (await res.json().catch(() => ({}))) as { error?: string; onboarded?: boolean };
  if (!res.ok) throw new Error(data.error ?? "Could not start your session.");
  return { onboarded: Boolean(data.onboarded) };
}

export async function signOutEverywhere(all = false) {
  await fetch(`/api/auth/session${all ? "?all=1" : ""}`, { method: "DELETE" });
  try {
    const auth = await clientAuth();
    await auth.signOut();
  } catch {
    // ignore
  }
}
