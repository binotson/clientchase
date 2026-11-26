"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { createUserWithEmailAndPassword, updateProfile } from "firebase/auth";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AuthCard, FormError, NotConfigured } from "@/components/auth/auth-card";
import { GoogleButton, errorText } from "@/components/auth/google-button";
import { AuthRedirecting } from "@/components/auth/redirecting";
import { clientAuth, createServerSession, firebaseConfigured } from "@/lib/client/firebase";

export function SignupForm() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [redirecting, setRedirecting] = useState(false);

  function finish(onboarded: boolean) {
    setRedirecting(true);
    router.replace(onboarded ? "/overview" : "/onboarding");
    router.refresh();
  }

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const name = String(fd.get("name") ?? "").trim();
    const email = String(fd.get("email") ?? "").trim();
    const password = String(fd.get("password") ?? "");
    const confirm = String(fd.get("confirm") ?? "");
    if (!name) return setError("Enter your name.");
    if (!email) return setError("Enter your email address.");
    if (password.length < 8) return setError("Use at least 8 characters for your password.");
    if (password !== confirm) return setError("Passwords do not match.");

    setBusy(true);
    setError("");
    try {
      const auth = await clientAuth();
      const cred = await createUserWithEmailAndPassword(auth, email, password);
      await updateProfile(cred.user, { displayName: name });
      // Force a fresh token so the display name is included in the claims.
      const { onboarded } = await createServerSession(await cred.user.getIdToken(true));
      finish(onboarded);
    } catch (err) {
      setError(errorText(err));
      setBusy(false);
    }
  }

  if (redirecting) return <AuthRedirecting label="Setting up your account…" />;

  return (
    <AuthCard title="Create your account" description="Start tracking clients, invoices and follow-ups in minutes.">
      {!firebaseConfigured() ? <NotConfigured /> : null}
      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        <div className="space-y-2">
          <Label htmlFor="name">Full name</Label>
          <Input id="name" name="name" autoComplete="name" required />
        </div>
        <div className="space-y-2">
          <Label htmlFor="email">Email</Label>
          <Input id="email" name="email" type="email" autoComplete="email" required />
        </div>
        <div className="space-y-2">
          <Label htmlFor="password">Password</Label>
          <Input id="password" name="password" type="password" autoComplete="new-password" minLength={8} required />
          <p className="text-xs text-muted-foreground">At least 8 characters.</p>
        </div>
        <div className="space-y-2">
          <Label htmlFor="confirm">Confirm password</Label>
          <Input id="confirm" name="confirm" type="password" autoComplete="new-password" required />
        </div>
        <FormError message={error} />
        <Button type="submit" className="w-full" disabled={busy}>
          {busy ? <Loader2 className="animate-spin" /> : null}
          {busy ? "Creating account…" : "Create account"}
        </Button>
      </form>
      <GoogleButton onDone={finish} onError={setError} disabled={busy} />
      <p className="mt-6 text-center text-sm text-muted-foreground">
        Already have an account?{" "}
        <Link href="/login" className="font-medium text-primary hover:underline">
          Sign in
        </Link>
      </p>
    </AuthCard>
  );
}
