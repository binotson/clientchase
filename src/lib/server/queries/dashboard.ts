import "server-only";
import { prisma } from "@/lib/server/db";
import type { SessionUser } from "@/lib/server/auth";
import { dayContext, n } from "./common";
import { getUserAggregates } from "./aggregates";
import { overdueInvoices as overdueInvoicesQuery, withDerived } from "./invoices";

/** Everything on the Overview page, computed from the user's real records (one parallel round of queries). */
export async function getDashboard(user: SessionUser) {
  const ctx = dayContext(user);
  const { today, startOfToday, in7Days } = ctx;
  const uid = user.id;

  const [agg, activity, followUps, overdueInvoices, recentProposals] = await Promise.all([
    getUserAggregates(uid, ctx),
    prisma.activityLog.findMany({ where: { userId: uid }, orderBy: { createdAt: "desc" }, take: 8 }),
    prisma.followUp.findMany({
      where: { userId: uid, status: { in: ["PENDING", "SNOOZED"] }, dueAt: { lt: in7Days } },
      orderBy: { dueAt: "asc" },
      take: 6,
      include: { client: { select: { id: true, name: true } }, invoice: { select: { id: true, number: true } }, proposal: { select: { id: true, title: true } } },
    }),
    overdueInvoicesQuery(uid, today),
    prisma.proposal.findMany({ where: { userId: uid }, orderBy: { createdAt: "desc" }, take: 5, include: { client: { select: { id: true, name: true } } } }),
  ]);

  const isEmpty = agg.clients.total === 0 && recentProposals.length === 0 && activity.length === 0;

  return {
    today,
    startOfToday,
    isEmpty,
    stats: {
      outstanding: agg.invoices.outstanding,
      overdue: agg.invoices.overdue,
      paid: agg.paid,
      pending: agg.invoices.pending,
      overdueCount: agg.invoices.overdueCount,
      outstandingCount: agg.invoices.outstandingCount,
      activeProposalValue: agg.openProposals.value,
      activeProposalCount: agg.openProposals.count,
      totalClients: agg.clients.total,
      activeClients: agg.clients.active,
    },
    followUpCounts: agg.followUps,
    activity,
    followUps,
    overdueInvoices: overdueInvoices.map((i) => withDerived(i, today)),
    recentProposals: recentProposals.map((p) => ({ ...p, amountMinor: n(p.amountMinor) })),
  };
}
