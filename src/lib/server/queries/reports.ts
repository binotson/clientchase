import "server-only";
import { prisma } from "@/lib/server/db";
import type { SessionUser } from "@/lib/server/auth";
import { addTo, type CurrencyTotals } from "@/lib/money";
import { monthsBetween } from "@/lib/report-range";
import { zonedWallTimeToUtc, addDaysIso } from "@/lib/dates";
import { dayContext, n } from "./common";

export async function getReport(user: SessionUser, range: { from: string; to: string }, chartCurrency: string) {
  const { today } = dayContext(user);
  const uid = user.id;
  const { from, to } = range;
  const tz = user.settings.timeZone;
  const fromInstant = zonedWallTimeToUtc(from, "00:00", tz);
  const toInstant = zonedWallTimeToUtc(addDaysIso(to, 1), "00:00", tz);

  const [payments, invoicesIssued, outstandingG, overdueG, proposals, totalClients, newClients] = await Promise.all([
    prisma.payment.findMany({ where: { userId: uid, paidOn: { gte: from, lte: to } }, select: { paidOn: true, amountMinor: true, currency: true, method: true } }),
    prisma.invoice.findMany({
      where: { userId: uid, status: "SENT", issueDate: { gte: from, lte: to } },
      select: { issueDate: true, amountMinor: true, currency: true },
    }),
    prisma.invoice.groupBy({ by: ["currency"], where: { userId: uid, status: "SENT", balanceMinor: { gt: 0 } }, _sum: { balanceMinor: true } }),
    prisma.invoice.groupBy({ by: ["currency"], where: { userId: uid, status: "SENT", balanceMinor: { gt: 0 }, dueDate: { lt: today } }, _sum: { balanceMinor: true } }),
    prisma.proposal.groupBy({ by: ["status"], where: { userId: uid, createdAt: { gte: fromInstant, lt: toInstant } }, _count: { _all: true } }),
    prisma.client.count({ where: { userId: uid, status: { not: "ARCHIVED" } } }),
    prisma.client.count({ where: { userId: uid, createdAt: { gte: fromInstant, lt: toInstant } } }),
  ]);

  const received: CurrencyTotals = {};
  const invoiced: CurrencyTotals = {};
  const outstanding: CurrencyTotals = {};
  const overdue: CurrencyTotals = {};
  for (const p of payments) addTo(received, p.currency, n(p.amountMinor));
  for (const i of invoicesIssued) addTo(invoiced, i.currency, n(i.amountMinor));
  for (const g of outstandingG) addTo(outstanding, g.currency, n(g._sum.balanceMinor));
  for (const g of overdueG) addTo(overdue, g.currency, n(g._sum.balanceMinor));

  const count = (s: string) => proposals.find((p) => p.status === s)?._count._all ?? 0;
  const accepted = count("ACCEPTED");
  const rejected = count("REJECTED");
  const expired = count("EXPIRED");
  const decided = accepted + rejected + expired;
  const totalProposals = proposals.reduce((a, p) => a + p._count._all, 0);

  // Monthly series for one currency (amounts in minor units).
  const months = monthsBetween(from, to);
  const series = months.map((m) => ({ month: m, received: 0, invoiced: 0, paymentCount: 0 }));
  const idx = new Map(months.map((m, i) => [m, i]));
  for (const p of payments) {
    if (p.currency !== chartCurrency) continue;
    const i = idx.get(p.paidOn.slice(0, 7));
    if (i !== undefined) {
      series[i].received += n(p.amountMinor);
      series[i].paymentCount += 1;
    }
  }
  for (const inv of invoicesIssued) {
    if (inv.currency !== chartCurrency) continue;
    const i = idx.get(inv.issueDate.slice(0, 7));
    if (i !== undefined) series[i].invoiced += n(inv.amountMinor);
  }

  const byMethod: Record<string, number> = {};
  for (const p of payments) if (p.currency === chartCurrency) byMethod[p.method] = (byMethod[p.method] ?? 0) + n(p.amountMinor);

  const currenciesUsed = Array.from(new Set([...payments.map((p) => p.currency), ...invoicesIssued.map((i) => i.currency), user.settings.currency]));

  return {
    received,
    invoiced,
    outstanding,
    overdue,
    paymentCount: payments.length,
    proposals: { total: totalProposals, accepted, rejected, expired, decided, acceptanceRate: decided > 0 ? accepted / decided : null },
    clients: { total: totalClients, new: newClients },
    series,
    byMethod,
    currenciesUsed,
  };
}
