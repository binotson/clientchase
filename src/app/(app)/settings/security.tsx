"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { EmailAuthProvider, reauthenticateWithCredential, sendPasswordResetEmail, signInWithEmailAndPassword, updatePassword } from "firebase/auth";
import { Loader2, LogOut, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { FormError } from "@/components/auth/auth-card";
import { errorText } from "@/components/auth/google-button";
import { clientAuth, createServerSession, signOutEverywhere } from "@/lib/client/firebase";

export function SecurityPanel({
  email,
  providers,
  createdAt,
  lastSignIn,
  emailVerified,
}: {
  email: string;
  providers: string[];
  createdAt: string | null;
  lastSignIn: string | null;
  emailVerified: boolean;
}) {
  const router = useRouter();
  const hasPassword = providers.includes("password");
  const [busy, setBusy] = useState<"" | "password" | "reset" | "logout" | "logout-all">("");
  const [error, setError] = useState("");

  async function changePassword(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);
    const current = String(fd.get("current") ?? "");
    const next = String(fd.get("next") ?? "");
    if (next.length < 8) return setError("Use at least 8 characters for your new password.");
    if (next !== String(fd.get("confirm") ?? "")) return setError("New passwords do not match.");
    setError("");
    setBusy("password");
    try {
      const auth = await clientAuth();
      // The browser keeps no persistent Firebase session, so re-authenticate with the current password first.
      const cred = auth.currentUser
        ? await reauthenticateWithCredential(auth.currentUser, EmailAuthProvider.credential(email, current))
        : await signInWithEmailAndPassword(auth, email, current);
      await updatePassword(cred.user, next);
      // Changing the password revokes old sessions; mint a fresh one for this device.
      await createServerSession(await cred.user.getIdToken(true));
      form.reset();
      toast.success("Password updated.");
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy("");
    }
  }

  async function sendReset() {
    setBusy("reset");
    try {
      await sendPasswordResetEmail(await clientAuth(), email, { url: `${window.location.origin}/login?reset=1` });
      toast.success(`Password reset email sent to ${email}.`);
    } catch (err) {
      toast.error(errorText(err));
    } finally {
      setBusy("");
    }
  }

  async function logout(all: boolean) {
    setBusy(all ? "logout-all" : "logout");
    await signOutEverywhere(all);
    router.replace("/login");
    router.refresh();
  }

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle>Account</CardTitle>
        </CardHeader>
        <CardContent>
          <dl className="grid gap-4 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-muted-foreground">Email</dt>
              <dd className="flex flex-wrap items-center gap-2 font-medium break-all">
                {email} {emailVerified ? <Badge tone="success">Verified</Badge> : <Badge tone="muted">Not verified</Badge>}
              </dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Sign-in methods</dt>
              <dd className="font-medium">
                {providers.length ? providers.map((p) => (p === "password" ? "Email & password" : p === "google.com" ? "Google" : p)).join(", ") : "—"}
              </dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Account created</dt>
              <dd className="font-medium">{createdAt ?? "—"}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Last sign-in</dt>
              <dd className="font-medium">{lastSignIn ?? "—"}</dd>
            </div>
          </dl>
        </CardContent>
      </Card>

      {hasPassword ? (
        <form onSubmit={changePassword} noValidate>
          <Card>
            <CardHeader>
              <CardTitle>Change password</CardTitle>
              <CardDescription>Passwords are managed securely by Firebase Authentication — ClientChase never stores them.</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-2">
                <Label htmlFor="current">Current password</Label>
                <Input id="current" name="current" type="password" autoComplete="current-password" required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="next">New password</Label>
                <Input id="next" name="next" type="password" autoComplete="new-password" minLength={8} required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="confirm">Confirm new password</Label>
                <Input id="confirm" name="confirm" type="password" autoComplete="new-password" required />
              </div>
              {error ? (
                <div className="sm:col-span-3">
                  <FormError message={error} />
                </div>
              ) : null}
            </CardContent>
            <CardFooter className="flex-wrap justify-between gap-2">
              <Button type="button" variant="link" className="px-0" onClick={sendReset} disabled={busy !== ""}>
                Forgot it? Email me a reset link
              </Button>
              <Button type="submit" disabled={busy !== ""}>
                {busy === "password" ? <Loader2 className="animate-spin" /> : <ShieldCheck />} Update password
              </Button>
            </CardFooter>
          </Card>
        </form>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>Password</CardTitle>
            <CardDescription>You sign in with Google, so your password is managed by your Google account.</CardDescription>
          </CardHeader>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Sessions</CardTitle>
          <CardDescription>Sign out of this device, or of every device where you&apos;re signed in.</CardDescription>
        </CardHeader>
        <CardFooter className="flex-wrap gap-2">
          <Button variant="outline" onClick={() => logout(false)} disabled={busy !== ""}>
            {busy === "logout" ? <Loader2 className="animate-spin" /> : <LogOut />} Sign out
          </Button>
          <Button variant="outline" className="text-destructive hover:text-destructive" onClick={() => logout(true)} disabled={busy !== ""}>
            {busy === "logout-all" ? <Loader2 className="animate-spin" /> : <LogOut />} Sign out of all devices
          </Button>
        </CardFooter>
      </Card>
    </>
  );
}
