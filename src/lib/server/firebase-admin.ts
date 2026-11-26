import "server-only";
import { cert, getApps, initializeApp, type App } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";

function createApp(): App {
  const existing = getApps()[0];
  if (existing) return existing;

  const projectId = process.env.FIREBASE_PROJECT_ID;
  if (!projectId) throw new Error("FIREBASE_PROJECT_ID is not configured");

  // With the Auth emulator, the Admin SDK needs no credentials.
  if (process.env.FIREBASE_AUTH_EMULATOR_HOST) {
    if (process.env.NODE_ENV === "production" && process.env.ALLOW_AUTH_EMULATOR !== "true") {
      throw new Error("FIREBASE_AUTH_EMULATOR_HOST must not be set in production");
    }
    return initializeApp({ projectId });
  }

  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  const privateKey = process.env.FIREBASE_PRIVATE_KEY?.replace(/\n/g, "\n");
  if (!clientEmail || !privateKey) {
    throw new Error("FIREBASE_CLIENT_EMAIL / FIREBASE_PRIVATE_KEY are not configured");
  }
  return initializeApp({ credential: cert({ projectId, clientEmail, privateKey }), projectId });
}

export function adminAuth() {
  return getAuth(createApp());
}
