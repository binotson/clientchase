"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { confirmPasswordReset, verifyPasswordResetCode } from "firebase/auth";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AuthCard, FormError } from "@/components/auth/auth-card";
import { AuthRedirecting } from "@/components/auth/redirecting";
import { errorText } from "@/components/auth/google-button";
import { clientAuth } from "@/lib/client/firebase";

/**
 * Handles Firebase password-reset links when the Firebase "action URL" is pointed at
 * https://<your-domain>/reset-password (see README). Link format: ?mode=resetPassword&oobCode=...
 */
export function ResetPasswordForm() {
  const router = useRouter();
  const params = useSearchParams();
  const oobCode = params.get("oobCode") ?? "";
  const [state, setState] = useState<"checking" | "ready" | "invalid">(oobCode ? "checking" : "invalid");
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!oobCode) return;
    let cancelled = false;
    clientAuth()
      .then((auth) => verifyPasswordResetCode(auth, oobCode))
      .then((addr) => {
        if (cancelled) return;
        setEmail(addr);
        setState("ready");
      })
      .catch((err) => {
        if (cancelled) return;
        setError(errorText(err));
        setState("invalid");
      });
    return () => {
      cancelled = true;
    };
  }, [oobCode]);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const password = String(fd.get("password") ?? "");
    if (password.length < 8) return setError("Use at least 8 characters.");
    if (password !== String(fd.get("confirm") ?? "")) return setError("Passwords do not match.");
    setBusy(true);
    setError("");
    try {
      await confirmPasswordReset(await clientAuth(), oobCode, password);
      router.replace("/login?reset=1");
    } catch (err) {
      setError(errorText(err));
      setBusy(false);
    }
  }

  if (state === "checking") return <AuthRedirecting label="Checking your reset link…" />;

  if (state === "invalid") {
    return (
      <AuthCard title="Reset link not valid" description={error || "This password reset link is missing, invalid or has expired."}>
        <Button asChild className="w-full">
          <Link href="/forgot-password">Request a new link</Link>
        </Button>
      </AuthCard>
    );
  }

  return (
    <AuthCard title="Choose a new password" description={`For ${email}`}>
      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        <div className="space-y-2">
          <Label htmlFor="password">New password</Label>
          <Input id="password" name="password" type="password" autoComplete="new-password" minLength={8} required />
        </div>
        <div className="space-y-2">
          <Label htmlFor="confirm">Confirm new password</Label>
          <Input id="confirm" name="confirm" type="password" autoComplete="new-password" required />
        </div>
        <FormError message={error} />
        <Button type="submit" className="w-full" disabled={busy}>
          {busy ? <Loader2 className="animate-spin" /> : null}
          Update password
        </Button>
      </form>
    </AuthCard>
  );
}
