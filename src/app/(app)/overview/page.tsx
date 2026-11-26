import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  BellRing,
  CircleDollarSign,
  Clock,
  FilePlus2,
  FileSignature,
  History,
  ReceiptText,
  UserPlus,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState, PageHeader, StatCard } from "@/components/page";
import { StatusBadge } from "@/components/status-badge";
import { Money, MultiCurrency } from "@/components/money";
import { requireUser } from "@/lib/server/auth";
import { getDashboard } from "@/lib/server/queries/dashboard";
import { diffDaysIso, formatInstantDate, formatIsoDate, isoDateInZone, relativeDay, timeInZone } from "@/lib/dates";
import { formatMoney, type CurrencyTotals } from "@/lib/money";
import { cn } from "@/lib/utils";
import { FollowUpActions } from "../follow-ups/item-actions";

export const metadata = { title: "Overview" };

export default async function OverviewPage() {
  const user = await requireUser();
  const d = await getDashboard(user);
  const { currency, timeZone: tz, dateFormat: df, fullName } = user.settings;
  const firstName = fullName.split(" ")[0];

  if (d.isEmpty) {
    return (
      <>
        <PageHeader title={`Welcome${firstName ? `, ${firstName}` : ""}`} description="Your workspace is ready. Here's how to get started." />
        <div className="grid gap-4 md:grid-cols-3">
          {[
            { icon: UserPlus, title: "1. Add your first client", text: "Record who you work with — name, contact details and status.", href: "/clients/new", cta: "Add client" },
            { icon: FilePlus2, title: "2. Send a proposal", text: "Track quotes from draft to accepted, with follow-up dates.", href: "/proposals/new", cta: "New proposal" },
            { icon: ReceiptText, title: "3. Create an invoice", text: "Record payments as they arrive and see what's still owed.", href: "/invoices/new", cta: "New invoice" },
          ].map((s) => (
            <Card key={s.title}>
              <CardContent className="flex h-full flex-col">
                <span className="mb-4 flex size-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <s.icon className="size-5" />
                </span>
                <h2 className="font-semibold">{s.title}</h2>
                <p className="mt-1 flex-1 text-sm text-muted-foreground">{s.text}</p>
                <Button asChild variant={s.href === "/clients/new" ? "default" : "outline"} className="mt-5 w-full">
                  <Link href={s.href}>{s.cta}</Link>
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
        <p className="mt-6 text-sm text-muted-foreground">
          All figures on this dashboard are calculated from your own records — it stays empty until you add some.
        </p>
      </>
    );
  }

  return (
    <>
      <PageHeader
        title={`Good to see you${firstName ? `, ${firstName}` : ""}`}
        description={`Here's where things stand today, ${formatIsoDate(d.today, df)}.`}
        actions={
          <>
            <Button asChild variant="outline">
              <Link href="/follow-ups/new">
                <BellRing /> Follow-up
              </Link>
            </Button>
            <Button asChild>
              <Link href="/invoices/new">
                <ReceiptText /> New invoice
              </Link>
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-6">
        <StatCard label="Outstanding" icon={Clock} tone="warning" value={<MultiCurrency totals={d.stats.outstanding} primary={currency} />} sub={`${d.stats.outstandingCount} unpaid`} />
        <StatCard label="Overdue" icon={AlertTriangle} tone="danger" value={<MultiCurrency totals={d.stats.overdue} primary={currency} />} sub={`${d.stats.overdueCount} past due`} />
        <StatCard label="Paid" icon={CircleDollarSign} tone="success" value={<MultiCurrency totals={d.stats.paid} primary={currency} />} sub="Recorded payments" />
        <StatCard label="Active proposals" icon={FileSignature} tone="primary" value={<MultiCurrency totals={d.stats.activeProposalValue} primary={currency} />} sub={`${d.stats.activeProposalCount} open`} />
        <StatCard label="Total clients" icon={Users} value={d.stats.totalClients} sub="Excluding archived" />
        <StatCard label="Active clients" icon={Users} tone="success" value={d.stats.activeClients} sub={d.stats.totalClients ? `${Math.round((d.stats.activeClients / d.stats.totalClients) * 100)}% of clients` : "—"} />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card className="overflow-hidden lg:col-span-2">
          <WidgetHeader title="Upcoming follow-ups" href="/follow-ups">
            <span className="flex gap-3 text-xs">
              <span className={cn(d.followUpCounts.overdue ? "text-destructive" : "text-muted-foreground")}>{d.followUpCounts.overdue} overdue</span>
              <span className={cn(d.followUpCounts.today ? "text-amber-700 dark:text-warning" : "text-muted-foreground")}>{d.followUpCounts.today} today</span>
              <span className="text-muted-foreground">{d.followUpCounts.upcoming} upcoming</span>
            </span>
          </WidgetHeader>
          {d.followUps.length === 0 ? (
            <EmptyState className="py-8" icon={BellRing} title="No follow-ups this week" description="Schedule reminders to chase proposals and payments." action={<Button asChild size="sm" variant="outline"><Link href="/follow-ups/new">Schedule follow-up</Link></Button>} />
          ) : (
            <ul className="divide-y">
              {d.followUps.map((f) => {
                const date = isoDateInZone(f.dueAt, tz);
                const time = timeInZone(f.dueAt, tz);
                const overdue = f.dueAt < d.startOfToday;
                return (
                  <li key={f.id} className="flex items-center gap-3 px-5 py-3">
                    <span className={cn("size-2 shrink-0 rounded-full", overdue ? "bg-destructive" : date === d.today ? "bg-warning" : "bg-primary")} aria-hidden />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{f.title}</p>
                      <p className={cn("truncate text-xs", overdue ? "text-destructive" : "text-muted-foreground")}>
                        {relativeDay(date, d.today)} · {time}
                        {f.client ? ` · ${f.client.name}` : ""}
                      </p>
                    </div>
                    <FollowUpActions id={f.id} completed={false} dueDate={date} dueTime={time} />
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Financial summary</CardTitle>
          </CardHeader>
          <CardContent>
            <FinancialSummary currency={currency} paid={d.stats.paid} pending={d.stats.pending} overdue={d.stats.overdue} />
          </CardContent>
        </Card>

        <Card className="overflow-hidden lg:col-span-2">
          <WidgetHeader title="Overdue payments" href="/invoices?status=OVERDUE" />
          {d.overdueInvoices.length === 0 ? (
            <p className="px-5 py-8 text-center text-sm text-muted-foreground">No overdue invoices. Everything is on track.</p>
          ) : (
            <ul className="divide-y">
              {d.overdueInvoices.map((i) => (
                <li key={i.id}>
                  <Link href={`/invoices/${i.id}`} className="flex items-center justify-between gap-3 px-5 py-3 hover:bg-muted/40">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">
                        {i.number} · {i.client.name}
                      </p>
                      <p className="text-xs text-destructive">
                        {diffDaysIso(i.dueDate, d.today)} day{diffDaysIso(i.dueDate, d.today) === 1 ? "" : "s"} overdue · due {formatIsoDate(i.dueDate, df)}
                      </p>
                    </div>
                    <Money minor={i.balanceMinor} currency={i.currency} className="shrink-0 text-sm font-semibold" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="overflow-hidden">
          <WidgetHeader title="Recent activity" />
          {d.activity.length === 0 ? (
            <p className="px-5 py-8 text-center text-sm text-muted-foreground">No activity yet.</p>
          ) : (
            <ul className="divide-y">
              {d.activity.map((a) => (
                <li key={a.id} className="flex gap-3 px-5 py-3">
                  <History className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                  <div className="min-w-0">
                    <p className="text-sm break-words">{a.summary}</p>
                    <p className="text-xs text-muted-foreground">{formatInstantDate(a.createdAt, tz, df)}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="overflow-hidden lg:col-span-3">
          <WidgetHeader title="Recent proposals" href="/proposals" />
          {d.recentProposals.length === 0 ? (
            <EmptyState className="py-8" icon={FileSignature} title="No proposals yet" description="Record quotes you've sent so nothing slips through." action={<Button asChild size="sm" variant="outline"><Link href="/proposals/new">New proposal</Link></Button>} />
          ) : (
            <ul className="divide-y">
              {d.recentProposals.map((p) => (
                <li key={p.id}>
                  <Link href={`/proposals/${p.id}`} className="flex items-center justify-between gap-3 px-5 py-3 hover:bg-muted/40">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{p.title}</p>
                      <p className="truncate text-xs text-muted-foreground">{p.client.name}</p>
                    </div>
                    <div className="flex shrink-0 items-center gap-3">
                      <Money minor={p.amountMinor} currency={p.currency} className="hidden text-sm font-medium sm:inline" />
                      <StatusBadge status={p.status} />
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
}

function WidgetHeader({ title, href, children }: { title: string; href?: string; children?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-b px-5 py-3">
      <h2 className="text-sm font-semibold">{title}</h2>
      <div className="flex items-center gap-3">
        {children}
        {href ? (
          <Link href={href} className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline">
            View all <ArrowRight className="size-3.5" />
          </Link>
        ) : null}
      </div>
    </div>
  );
}

function FinancialSummary({ currency, paid, pending, overdue }: { currency: string; paid: CurrencyTotals; pending: CurrencyTotals; overdue: CurrencyTotals }) {
  const currencies = Array.from(new Set([currency, ...Object.keys(paid), ...Object.keys(pending), ...Object.keys(overdue)]));
  return (
    <div className="space-y-6">
      {currencies.map((c) => {
        const vals = { paid: paid[c] ?? 0, pending: pending[c] ?? 0, overdue: overdue[c] ?? 0 };
        const total = vals.paid + vals.pending + vals.overdue;
        if (c !== currency && total === 0) return null;
        const pct = (v: number) => (total > 0 ? (v / total) * 100 : 0);
        return (
          <div key={c}>
            {currencies.length > 1 ? <p className="mb-2 text-xs font-medium text-muted-foreground">{c}</p> : null}
            <div className="flex h-2.5 overflow-hidden rounded-full bg-muted" aria-hidden>
              <div className="bg-success" style={{ width: `${pct(vals.paid)}%` }} />
              <div className="bg-warning" style={{ width: `${pct(vals.pending)}%` }} />
              <div className="bg-destructive" style={{ width: `${pct(vals.overdue)}%` }} />
            </div>
            <dl className="mt-4 space-y-2.5 text-sm">
              {[
                ["Paid", vals.paid, "bg-success"],
                ["Pending (not yet due)", vals.pending, "bg-warning"],
                ["Overdue", vals.overdue, "bg-destructive"],
              ].map(([l, v, cls]) => (
                <div key={l as string} className="flex items-center justify-between gap-2">
                  <dt className="flex items-center gap-2 text-muted-foreground">
                    <span className={cn("size-2 rounded-full", cls as string)} />
                    {l}
                  </dt>
                  <dd className="font-medium tabular-nums">{formatMoney(v as number, c)}</dd>
                </div>
              ))}
            </dl>
          </div>
        );
      })}
      <p className="text-xs text-muted-foreground">Paid = payments recorded. Pending and overdue = outstanding invoice balances.</p>
    </div>
  );
}
