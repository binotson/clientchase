import Link from "next/link";
import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/page";
import { requireUser } from "@/lib/server/auth";
import { prisma } from "@/lib/server/db";
import { adminAuth } from "@/lib/server/firebase-admin";
import { strParam } from "@/lib/server/queries/common";
import { allTimeZones, formatInstantDate } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { LogoForm, PreferencesForm, ProfileForm } from "./forms";
import { SecurityPanel } from "./security";

export const metadata = { title: "Settings" };

const TABS = [
  { id: "profile", label: "Profile" },
  { id: "preferences", label: "Preferences" },
  { id: "security", label: "Security" },
  { id: "data", label: "Data" },
] as const;

export default async function SettingsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const user = await requireUser();
  const sp = await searchParams;
  const tab = TABS.find((t) => t.id === strParam(sp.tab))?.id ?? "profile";
  const settings = await prisma.userSettings.findUniqueOrThrow({ where: { userId: user.id } });

  return (
    <>
      <PageHeader title="Settings" description="Manage your profile, preferences, security and data." />
      <nav aria-label="Settings sections" className="mb-6 flex gap-1 overflow-x-auto border-b">
        {TABS.map((t) => (
          <Link
            key={t.id}
            href={`/settings?tab=${t.id}`}
            aria-current={tab === t.id ? "page" : undefined}
            className={cn(
              "-mb-px shrink-0 border-b-2 px-3 py-2.5 text-sm font-medium transition-colors",
              tab === t.id ? "border-primary text-foreground" : "border-transparent text-muted-foreground hover:text-foreground",
            )}
          >
            {t.label}
          </Link>
        ))}
      </nav>

      <div className="max-w-3xl space-y-6">
        {tab === "profile" ? (
          <>
            <ProfileForm
              email={user.email}
              values={{
                fullName: settings.fullName,
                businessName: settings.businessName,
                businessAddress: settings.businessAddress,
                phone: settings.phone,
                country: settings.country,
                paymentInstructions: settings.paymentInstructions,
              }}
            />
            <LogoForm hasLogo={Boolean(settings.logo)} version={settings.updatedAt.getTime()} />
          </>
        ) : null}

        {tab === "preferences" ? (
          <PreferencesForm
            timeZones={allTimeZones()}
            values={{
              currency: settings.currency,
              timeZone: settings.timeZone,
              dateFormat: settings.dateFormat,
              theme: settings.theme,
              invoicePrefix: settings.invoicePrefix,
            }}
          />
        ) : null}

        {tab === "security" ? <SecurityTab uid={user.firebaseUid} email={user.email} tz={user.settings.timeZone} df={user.settings.dateFormat} /> : null}

        {tab === "data" ? (
          <Card>
            <CardHeader>
              <CardTitle>Export your data</CardTitle>
              <CardDescription>Download CSV files you can open in Excel, Google Sheets or Numbers. Amounts are in major units (e.g. 1250.00).</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-3 sm:grid-cols-2">
              {[
                { type: "clients", label: "Clients", text: "All clients and their details" },
                { type: "proposals", label: "Proposals", text: "Every proposal with status and value" },
                { type: "invoices", label: "Invoices", text: "Invoices with paid and outstanding amounts" },
                { type: "payments", label: "Financial records", text: "Every recorded payment" },
              ].map((e) => (
                <div key={e.type} className="flex items-center justify-between gap-3 rounded-lg border p-4">
                  <div className="min-w-0">
                    <p className="text-sm font-medium">{e.label}</p>
                    <p className="text-xs text-muted-foreground">{e.text}</p>
                  </div>
                  <Button asChild variant="outline" size="sm">
                    <a href={`/api/export/${e.type}`} download>
                      <Download /> CSV
                    </a>
                  </Button>
                </div>
              ))}
            </CardContent>
          </Card>
        ) : null}
      </div>
    </>
  );
}

async function SecurityTab({ uid, email, tz, df }: { uid: string; email: string; tz: string; df: string }) {
  let providers: string[] = [];
  let createdAt: string | null = null;
  let lastSignIn: string | null = null;
  let emailVerified = false;
  try {
    const record = await adminAuth().getUser(uid);
    providers = record.providerData.map((p) => p.providerId);
    createdAt = record.metadata.creationTime ? formatInstantDate(new Date(record.metadata.creationTime), tz, df) : null;
    lastSignIn = record.metadata.lastSignInTime ? formatInstantDate(new Date(record.metadata.lastSignInTime), tz, df) : null;
    emailVerified = record.emailVerified;
  } catch {
    // Firebase Admin unavailable – show what we know.
  }
  return (
    <SecurityPanel
      email={email}
      providers={providers}
      createdAt={createdAt}
      lastSignIn={lastSignIn}
      emailVerified={emailVerified}
    />
  );
}
