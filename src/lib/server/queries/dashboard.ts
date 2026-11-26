import "server-only";
import { prisma } from "@/lib/server/db";
import type { SessionUser } from "@/lib/server/auth";
import { OPEN_PROPOSAL_STATUSES } from "@/lib/constants";
import { addTo, type CurrencyTotals } from "@/lib/money";
import { dayContext, n } from "./common";
import { invoiceSummary, withDerived } from "./invoices";

/** Everything on the Overview page, computed from the user's real records. */
export async function getDashboard(user: SessionUser) {
  const { today, startOfToday, startOfTomorrow, in7Days } = dayContext(user);
  const uid = user.id;

  const [
    invoices,
    proposalGroups,
    totalClients,
    activeClients,
    activity,
    followUps,
    overdueInvoices,
    recentProposals,
    pendingDueSoon,
  ] = await Promise.all([
    invoiceSummary(user),
    prisma.proposal.groupBy({ by: ["currency"], where: { userId: uid, status: { in: OPEN_PROPOSAL_STATUSES } }, _sum: { amountMinor: true }, _count: { _all: true } }),
    prisma.client.count({ where: { userId: uid, status: { not: "ARCHIVED" } } }),
    prisma.client.count({ where: { userId: uid, status: "ACTIVE" } }),
    prisma.activityLog.findMany({ where: { userId: uid }, orderBy: { createdAt: "desc" }, take: 8 }),
    prisma.followUp.findMany({
      where: { userId: uid, status: { in: ["PENDING", "SNOOZED"] }, dueAt: { lt: in7Days } },
      orderBy: { dueAt: "asc" },
      take: 6,
      include: { client: { select: { id: true, name: true } }, invoice: { select: { id: true, number: true } }, proposal: { select: { id: true, title: true } } },
    }),
    prisma.invoice.findMany({
      where: { userId: uid, status: "SENT", balanceMinor: { gt: 0 }, dueDate: { lt: today } },
      orderBy: { dueDate: "asc" },
      take: 5,
      include: { client: { select: { id: true, name: true } } },
    }),
    prisma.proposal.findMany({ where: { userId: uid }, orderBy: { createdAt: "desc" }, take: 5, include: { client: { select: { id: true, name: true } } } }),
    // "Pending" = unpaid and not yet overdue
    prisma.invoice.groupBy({
      by: ["currency"],
      where: { userId: uid, status: "SENT", balanceMinor: { gt: 0 }, dueDate: { gte: today } },
      _sum: { balanceMinor: true },
    }),
  ]);

  const activeProposalValue: CurrencyTotals = {};
  let activeProposalCount = 0;
  for (const g of proposalGroups) {
    addTo(activeProposalValue, g.currency, n(g._sum.amountMinor));
    activeProposalCount += g._count._all;
  }
  const pending: CurrencyTotals = {};
  for (const g of pendingDueSoon) addTo(pending, g.currency, n(g._sum.balanceMinor));

  const followUpCounts = await Promise.all([
    prisma.followUp.count({ where: { userId: uid, status: { in: ["PENDING", "SNOOZED"] }, dueAt: { lt: startOfToday } } }),
    prisma.followUp.count({ where: { userId: uid, status: { in: ["PENDING", "SNOOZED"] }, dueAt: { gte: startOfToday, lt: startOfTomorrow } } }),
    prisma.followUp.count({ where: { userId: uid, status: { in: ["PENDING", "SNOOZED"] }, dueAt: { gte: startOfTomorrow } } }),
  ]);

  const isEmpty = totalClients === 0 && recentProposals.length === 0 && activity.length === 0;

  return {
    today,
    startOfToday,
    isEmpty,
    stats: {
      outstanding: invoices.outstanding,
      overdue: invoices.overdue,
      paid: invoices.paid,
      pending,
      overdueCount: invoices.overdueCount,
      outstandingCount: invoices.outstandingCount,
      activeProposalValue,
      activeProposalCount,
      totalClients,
      activeClients,
    },
    followUpCounts: { overdue: followUpCounts[0], today: followUpCounts[1], upcoming: followUpCounts[2] },
    activity,
    followUps,
    overdueInvoices: overdueInvoices.map((i) => withDerived(i, today)),
    recentProposals: recentProposals.map((p) => ({ ...p, amountMinor: n(p.amountMinor) })),
  };
}
