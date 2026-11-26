"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { signInWithEmailAndPassword } from "firebase/auth";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AuthCard, FormError, FormSuccess, NotConfigured } from "@/components/auth/auth-card";
import { GoogleButton, errorText } from "@/components/auth/google-button";
import { AuthRedirecting } from "@/components/auth/redirecting";
import { clientAuth, createServerSession, firebaseConfigured } from "@/lib/client/firebase";
import { safeNext } from "@/lib/safe-redirect";

export function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [redirecting, setRedirecting] = useState(false);

  function finish(onboarded: boolean) {
    setRedirecting(true);
    router.replace(onboarded ? safeNext(params.get("next")) : "/onboarding");
    router.refresh();
  }

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const email = String(fd.get("email") ?? "").trim();
    const password = String(fd.get("password") ?? "");
    if (!email || !password) {
      setError("Enter your email and password.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const auth = await clientAuth();
      const cred = await signInWithEmailAndPassword(auth, email, password);
      const { onboarded } = await createServerSession(await cred.user.getIdToken());
      finish(onboarded);
    } catch (err) {
      setError(errorText(err));
      setBusy(false);
    }
  }

  if (redirecting) return <AuthRedirecting />;

  return (
    <AuthCard title="Welcome back" description="Sign in to your ClientChase account.">
      {!firebaseConfigured() ? <NotConfigured /> : null}
      {params.get("expired") === "1" ? (
        <div className="mb-4">
          <FormError message="Your session has expired. Please sign in again." />
        </div>
      ) : null}
      {params.get("reset") === "1" ? (
        <div className="mb-4">
          <FormSuccess message="Password updated. Sign in with your new password." />
        </div>
      ) : null}
      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        <div className="space-y-2">
          <Label htmlFor="email">Email</Label>
          <Input id="email" name="email" type="email" autoComplete="email" required />
        </div>
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Label htmlFor="password">Password</Label>
            <Link href="/forgot-password" className="text-xs font-medium text-primary hover:underline">
              Forgot password?
            </Link>
          </div>
          <Input id="password" name="password" type="password" autoComplete="current-password" required />
        </div>
        <FormError message={error} />
        <Button type="submit" className="w-full" disabled={busy}>
          {busy ? <Loader2 className="animate-spin" /> : null}
          {busy ? "Signing in…" : "Sign in"}
        </Button>
      </form>
      <GoogleButton onDone={finish} onError={setError} disabled={busy} />
      <p className="mt-6 text-center text-sm text-muted-foreground">
        New to ClientChase?{" "}
        <Link href="/signup" className="font-medium text-primary hover:underline">
          Create an account
        </Link>
      </p>
    </AuthCard>
  );
}
