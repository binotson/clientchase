import { redirect } from "next/navigation";
import { Logo } from "@/components/brand/logo";
import { requireUser } from "@/lib/server/auth";
import { allTimeZones } from "@/lib/dates";
import { OnboardingForm } from "./onboarding-form";

export const metadata = { title: "Set up your workspace" };

export default async function OnboardingPage() {
  const user = await requireUser({ allowUnonboarded: true });
  if (user.settings.onboarded) redirect("/overview");

  return (
    <div className="min-h-dvh bg-background">
      <header className="mx-auto flex max-w-2xl items-center px-4 py-5">
        <Logo />
      </header>
      <main className="mx-auto max-w-2xl px-4 pb-16">
        <div className="mb-6">
          <p className="text-sm font-medium text-primary">Step 1 of 1</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight">Set up your workspace</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            These details appear on your invoices and control how money and dates are shown. You can change them later in Settings.
          </p>
        </div>
        <OnboardingForm
          email={user.email}
          defaults={{ fullName: user.settings.fullName, businessName: user.settings.businessName }}
          timeZones={allTimeZones()}
        />
      </main>
    </div>
  );
}
