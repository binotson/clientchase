"use client";

import { useState } from "react";
import { GoogleAuthProvider, signInWithPopup } from "firebase/auth";
import { Button } from "@/components/ui/button";
import { authErrorMessage, clientAuth, createServerSession } from "@/lib/client/firebase";

export function googleEnabled() {
  return process.env.NEXT_PUBLIC_FIREBASE_GOOGLE_ENABLED === "true";
}

export function errorText(err: unknown): string {
  if (err && typeof err === "object" && "code" in err) return authErrorMessage(err);
  return err instanceof Error ? err.message : authErrorMessage(err);
}

export function GoogleButton({
  onDone,
  onError,
  disabled,
}: {
  onDone: (onboarded: boolean) => void;
  onError: (msg: string) => void;
  disabled?: boolean;
}) {
  const [busy, setBusy] = useState(false);
  if (!googleEnabled()) return null;

  async function handle() {
    setBusy(true);
    onError("");
    try {
      const auth = await clientAuth();
      const cred = await signInWithPopup(auth, new GoogleAuthProvider());
      const { onboarded } = await createServerSession(await cred.user.getIdToken());
      onDone(onboarded);
    } catch (err) {
      onError(errorText(err));
      setBusy(false);
    }
  }

  return (
    <>
      <div className="my-5 flex items-center gap-3 text-xs text-muted-foreground">
        <span className="h-px flex-1 bg-border" />
        or
        <span className="h-px flex-1 bg-border" />
      </div>
      <Button type="button" variant="outline" className="w-full" onClick={handle} disabled={busy || disabled}>
        <svg viewBox="0 0 24 24" aria-hidden="true" className="size-4">
          <path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.4h6.5a5.5 5.5 0 0 1-2.4 3.6v3h3.9c2.2-2.1 3.5-5.1 3.5-8.7z" />
          <path fill="#34A853" d="M12 24c3.2 0 6-1.1 7.9-2.9l-3.9-3c-1.1.7-2.4 1.2-4 1.2-3.1 0-5.7-2.1-6.6-4.9h-4v3.1A12 12 0 0 0 12 24z" />
          <path fill="#FBBC05" d="M5.4 14.4a7.2 7.2 0 0 1 0-4.7V6.6h-4a12 12 0 0 0 0 10.8l4-3z" />
          <path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.4 6.6l4 3.1C6.3 6.9 8.9 4.8 12 4.8z" />
        </svg>
        {busy ? "Connecting…" : "Continue with Google"}
      </Button>
    </>
  );
}
