import "server-only";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/server/db";
import type { SessionUser } from "@/lib/server/auth";
import { OPEN_PROPOSAL_STATUSES, PAGE_SIZE, PROPOSAL_STATUSES } from "@/lib/constants";
import { addTo, type CurrencyTotals } from "@/lib/money";
import { n } from "./common";

const SORTS = {
  newest: { createdAt: "desc" },
  oldest: { createdAt: "asc" },
  "amount-desc": { amountMinor: "desc" },
  "amount-asc": { amountMinor: "asc" },
  expiry: { expiresOn: "asc" },
} as const satisfies Record<string, Prisma.ProposalOrderByWithRelationInput>;

export async function listProposals(user: SessionUser, opts: { q?: string; status?: string; sort?: string; page?: number; clientId?: string }) {
  const where: Prisma.ProposalWhereInput = { userId: user.id };
  if (opts.q) where.OR = [{ title: { contains: opts.q, mode: "insensitive" } }, { client: { name: { contains: opts.q, mode: "insensitive" } } }, { client: { company: { contains: opts.q, mode: "insensitive" } } }];
  if (opts.status === "OPEN") where.status = { in: OPEN_PROPOSAL_STATUSES };
  else if (opts.status && (PROPOSAL_STATUSES as readonly string[]).includes(opts.status)) where.status = opts.status;
  if (opts.clientId) where.clientId = opts.clientId;
  const sortKey = (opts.sort && opts.sort in SORTS ? opts.sort : "newest") as keyof typeof SORTS;
  const page = opts.page ?? 1;

  const [total, rows] = await Promise.all([
    prisma.proposal.count({ where }),
    prisma.proposal.findMany({
      where,
      orderBy: SORTS[sortKey],
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      include: { client: { select: { id: true, name: true } } },
    }),
  ]);
  return { total, page, rows: rows.map((r) => ({ ...r, amountMinor: n(r.amountMinor) })) };
}

/** Totals by status and currency, across all of the user's proposals. */
export async function proposalSummary(user: SessionUser) {
  const groups = await prisma.proposal.groupBy({
    by: ["status", "currency"],
    where: { userId: user.id },
    _sum: { amountMinor: true },
    _count: { _all: true },
  });
  const total: CurrencyTotals = {};
  const pending: CurrencyTotals = {};
  const accepted: CurrencyTotals = {};
  const rejected: CurrencyTotals = {};
  const counts = { total: 0, pending: 0, accepted: 0, rejected: 0 };
  for (const g of groups) {
    const amt = n(g._sum.amountMinor);
    addTo(total, g.currency, amt);
    counts.total += g._count._all;
    if ((OPEN_PROPOSAL_STATUSES as string[]).includes(g.status)) {
      addTo(pending, g.currency, amt);
      counts.pending += g._count._all;
    } else if (g.status === "ACCEPTED") {
      addTo(accepted, g.currency, amt);
      counts.accepted += g._count._all;
    } else if (g.status === "REJECTED") {
      addTo(rejected, g.currency, amt);
      counts.rejected += g._count._all;
    }
  }
  return { total, pending, accepted, rejected, counts };
}

export async function getProposal(user: SessionUser, id: string) {
  const p = await prisma.proposal.findFirst({
    where: { id, userId: user.id },
    include: {
      client: { select: { id: true, name: true, company: true, email: true } },
      followUps: { orderBy: { dueAt: "desc" } },
    },
  });
  return p ? { ...p, amountMinor: n(p.amountMinor) } : null;
}
