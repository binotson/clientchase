import "server-only";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/server/db";
import type { SessionUser } from "@/lib/server/auth";
import { CLIENT_STATUSES, PAGE_SIZE } from "@/lib/constants";
import { addTo, type CurrencyTotals } from "@/lib/money";
import { deriveInvoiceStatus } from "@/lib/invoice-status";
import { dayContext, n } from "./common";

export const CLIENT_SORTS = {
  newest: { createdAt: "desc" },
  oldest: { createdAt: "asc" },
  name: { name: "asc" },
  "name-desc": { name: "desc" },
} as const satisfies Record<string, Prisma.ClientOrderByWithRelationInput>;
export type ClientSort = keyof typeof CLIENT_SORTS;

export async function listClients(user: SessionUser, opts: { q?: string; status?: string; sort?: string; page?: number }) {
  const where: Prisma.ClientWhereInput = { userId: user.id };
  if (opts.q) {
    where.OR = [{ name: { contains: opts.q, mode: "insensitive" } }, { company: { contains: opts.q, mode: "insensitive" } }, { email: { contains: opts.q, mode: "insensitive" } }, { phone: { contains: opts.q, mode: "insensitive" } }];
  }
  if (opts.status && (CLIENT_STATUSES as readonly string[]).includes(opts.status)) where.status = opts.status;
  else where.status = { not: "ARCHIVED" };
  if (opts.status === "ALL") delete where.status;

  const sortKey = (opts.sort && opts.sort in CLIENT_SORTS ? opts.sort : "newest") as ClientSort;
  const page = opts.page ?? 1;
  const [total, rows] = await Promise.all([
    prisma.client.count({ where }),
    prisma.client.findMany({
      where,
      orderBy: CLIENT_SORTS[sortKey],
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: {
        id: true,
        name: true,
        company: true,
        email: true,
        phone: true,
        country: true,
        status: true,
        createdAt: true,
        invoices: { where: { status: "SENT", balanceMinor: { gt: 0 } }, select: { balanceMinor: true, currency: true } },
      },
    }),
  ]);

  return {
    total,
    page,
    rows: rows.map((r) => {
      const outstanding: CurrencyTotals = {};
      for (const i of r.invoices) addTo(outstanding, i.currency, n(i.balanceMinor));
      return { ...r, invoices: undefined, outstanding };
    }),
  };
}

export async function getClientDetail(user: SessionUser, id: string) {
  const client = await prisma.client.findFirst({
    where: { id, userId: user.id },
    include: {
      proposals: { orderBy: { createdAt: "desc" } },
      invoices: { orderBy: { issueDate: "desc" } },
      followUps: { orderBy: { dueAt: "desc" }, take: 50 },
    },
  });
  if (!client) return null;

  const { today } = dayContext(user);
  const payments = await prisma.payment.findMany({
    where: { userId: user.id, invoice: { clientId: client.id } },
    orderBy: [{ paidOn: "desc" }, { createdAt: "desc" }],
    include: { invoice: { select: { id: true, number: true } } },
  });

  const outstanding: CurrencyTotals = {};
  const paid: CurrencyTotals = {};
  const invoiced: CurrencyTotals = {};
  for (const inv of client.invoices) {
    if (inv.status === "CANCELLED") continue;
    if (inv.status === "SENT") addTo(outstanding, inv.currency, n(inv.balanceMinor));
    addTo(invoiced, inv.currency, n(inv.amountMinor));
  }
  for (const p of payments) addTo(paid, p.currency, n(p.amountMinor));

  return {
    client,
    proposals: client.proposals.map((p) => ({ ...p, amountMinor: n(p.amountMinor) })),
    invoices: client.invoices.map((i) => ({
      ...i,
      amountMinor: n(i.amountMinor),
      amountPaidMinor: n(i.amountPaidMinor),
      balanceMinor: n(i.balanceMinor),
      derivedStatus: deriveInvoiceStatus({
        status: i.status,
        amountPaidMinor: n(i.amountPaidMinor),
        balanceMinor: n(i.balanceMinor),
        dueDate: i.dueDate,
        today,
      }),
    })),
    payments: payments.map((p) => ({ ...p, amountMinor: n(p.amountMinor) })),
    followUps: client.followUps,
    totals: { outstanding, paid, invoiced },
  };
}

/** Lightweight list for <select> pickers. */
export async function clientOptions(user: SessionUser, includeId?: string | null) {
  return prisma.client.findMany({
    where: { userId: user.id, OR: [{ status: { not: "ARCHIVED" } }, ...(includeId ? [{ id: includeId }] : [])] },
    orderBy: { name: "asc" },
    select: { id: true, name: true, company: true },
    take: 1000,
  });
}
