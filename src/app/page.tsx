import Link from "next/link";
import { redirect } from "next/navigation";
import { BellRing, FileSignature, LineChart, ReceiptText, ShieldCheck, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/brand/logo";
import { getCurrentUser } from "@/lib/server/auth";

export default async function Home() {
  const user = await getCurrentUser();
  if (user) redirect(user.settings.onboarded ? "/overview" : "/onboarding");

  const features = [
    { icon: Users, title: "Clients in one place", text: "Contact details, notes, status and what each client owes." },
    { icon: FileSignature, title: "Proposals that don't go cold", text: "Track every quote from draft to accepted, with follow-up dates." },
    { icon: ReceiptText, title: "Invoices & payments", text: "Partial payments, automatic overdue detection and PDF invoices." },
    { icon: BellRing, title: "Follow-up reminders", text: "See what's overdue, due today and coming up — at a glance." },
    { icon: LineChart, title: "Clear reports", text: "Revenue recorded vs invoiced, acceptance rate and monthly trends." },
    { icon: ShieldCheck, title: "Private by design", text: "Your records are isolated to your account and verified server-side." },
  ];

  return (
    <div className="min-h-dvh bg-background">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-4 py-5 sm:px-6">
        <Logo />
        <div className="flex items-center gap-2">
          <Button asChild variant="ghost">
            <Link href="/login">Sign in</Link>
          </Button>
          <Button asChild>
            <Link href="/signup">Get started</Link>
          </Button>
        </div>
      </header>
      <main>
        <section className="mx-auto max-w-3xl px-4 pt-14 pb-16 text-center sm:pt-24">
          <p className="mb-4 inline-flex rounded-full border bg-card px-3 py-1 text-xs font-medium text-muted-foreground">For freelancers, consultants & small agencies</p>
          <h1 className="text-4xl font-semibold tracking-tight text-balance sm:text-5xl">
            Never lose a client. <span className="text-primary">Never miss a payment.</span>
          </h1>
          <p className="mx-auto mt-5 max-w-xl text-base text-pretty text-muted-foreground sm:text-lg">
            ClientChase keeps your clients, proposals, invoices and follow-ups together — without the weight of a traditional CRM.
          </p>
          <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
            <Button asChild size="lg">
              <Link href="/signup">Create your free account</Link>
            </Button>
            <Button asChild size="lg" variant="outline">
              <Link href="/login">I already have an account</Link>
            </Button>
          </div>
        </section>
        <section className="mx-auto grid max-w-6xl gap-4 px-4 pb-24 sm:grid-cols-2 sm:px-6 lg:grid-cols-3">
          {features.map((f) => (
            <div key={f.title} className="rounded-xl border bg-card p-5 shadow-xs">
              <span className="mb-3 flex size-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <f.icon className="size-[18px]" />
              </span>
              <h2 className="font-semibold">{f.title}</h2>
              <p className="mt-1 text-sm text-muted-foreground">{f.text}</p>
            </div>
          ))}
        </section>
      </main>
      <footer className="border-t py-6 text-center text-xs text-muted-foreground">© {new Date().getFullYear()} ClientChase</footer>
    </div>
  );
}
