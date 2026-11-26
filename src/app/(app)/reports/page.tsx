import { AlertTriangle, CheckCircle2, CircleDollarSign, Clock, FileText, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { PageHeader, StatCard } from "@/components/page";
import { MultiCurrency } from "@/components/money";
import { requireUser } from "@/lib/server/auth";
import { getReport } from "@/lib/server/queries/reports";
import { strParam } from "@/lib/server/queries/common";
import { RANGE_PRESETS, resolveRange } from "@/lib/report-range";
import { formatIsoDate, todayInZone } from "@/lib/dates";
import { CURRENCIES, isCurrency } from "@/lib/money";
import { MethodChart, MonthlyChart } from "./charts";

export const metadata = { title: "Reports" };

export default async function ReportsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const user = await requireUser();
  const sp = await searchParams;
  const today = todayInZone(user.settings.timeZone);
  const range = resolveRange(strParam(sp.range) || "last_6_months", today, strParam(sp.from), strParam(sp.to));
  const cur = strParam(sp.currency);
  const chartCurrency = isCurrency(cur) ? cur : user.settings.currency;
  const r = await getReport(user, range, chartCurrency);
  const { currency, dateFormat: df } = user.settings;

  return (
    <>
      <PageHeader
        title="Reports"
        description={`${formatIsoDate(range.from, df)} – ${formatIsoDate(range.to, df)}. All figures come from your recorded invoices and payments.`}
      />

      <Card className="mb-6">
        <CardContent className="py-4">
          <form method="get" className="grid gap-3 sm:grid-cols-[1fr_1fr_1fr_1fr_auto] sm:items-end">
            <label className="space-y-1.5 text-sm">
              <span className="font-medium">Period</span>
              <NativeSelect name="range" defaultValue={range.preset}>
                {RANGE_PRESETS.map((p) => (
                  <option key={p.value} value={p.value}>
                    {p.label}
                  </option>
                ))}
              </NativeSelect>
            </label>
            <label className="space-y-1.5 text-sm">
              <span className="font-medium">From (custom)</span>
              <Input type="date" name="from" defaultValue={range.preset === "custom" ? range.from : ""} />
            </label>
            <label className="space-y-1.5 text-sm">
              <span className="font-medium">To (custom)</span>
              <Input type="date" name="to" defaultValue={range.preset === "custom" ? range.to : ""} />
            </label>
            <label className="space-y-1.5 text-sm">
              <span className="font-medium">Chart currency</span>
              <NativeSelect name="currency" defaultValue={chartCurrency}>
                {CURRENCIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </NativeSelect>
            </label>
            <Button type="submit" variant="secondary">
              Apply
            </Button>
          </form>
          <p className="mt-2 text-xs text-muted-foreground">Custom dates are used when the period is set to “Custom range”.</p>
        </CardContent>
      </Card>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        <StatCard
          label="Revenue recorded"
          icon={CircleDollarSign}
          tone="success"
          value={<MultiCurrency totals={r.received} primary={currency} />}
          sub={`${r.paymentCount} payment(s) received in period`}
        />
        <StatCard label="Invoiced in period" icon={FileText} tone="primary" value={<MultiCurrency totals={r.invoiced} primary={currency} />} sub="Issued invoices (excl. drafts & cancelled)" />
        <StatCard
          label="Proposal acceptance"
          icon={CheckCircle2}
          tone="primary"
          value={r.proposals.acceptanceRate === null ? "—" : `${Math.round(r.proposals.acceptanceRate * 100)}%`}
          sub={r.proposals.decided ? `${r.proposals.accepted} of ${r.proposals.decided} decided proposals` : `${r.proposals.total} proposal(s), none decided yet`}
        />
        <StatCard label="Outstanding now" icon={Clock} tone="warning" value={<MultiCurrency totals={r.outstanding} primary={currency} />} sub="All unpaid balances today" />
        <StatCard label="Overdue now" icon={AlertTriangle} tone="danger" value={<MultiCurrency totals={r.overdue} primary={currency} />} sub="Unpaid and past due" />
        <StatCard label="Clients" icon={Users} value={r.clients.total} sub={`${r.clients.new} new in period`} />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Monthly payment activity</CardTitle>
            <CardDescription>
              Payments received (money in) compared with amounts invoiced, in {chartCurrency}. Invoiced revenue is not cash received.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <MonthlyChart data={r.series} currency={chartCurrency} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Payments by method</CardTitle>
            <CardDescription>{chartCurrency}, in period</CardDescription>
          </CardHeader>
          <CardContent>
            <MethodChart data={r.byMethod} currency={chartCurrency} />
          </CardContent>
        </Card>
      </div>
      {r.currenciesUsed.length > 1 ? (
        <p className="mt-4 text-xs text-muted-foreground">
          You have records in {r.currenciesUsed.join(" and ")}. Totals are shown per currency and never combined; switch the chart currency to compare.
        </p>
      ) : null}
    </>
  );
}
