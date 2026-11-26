import "server-only";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/server/db";
import type { SessionUser } from "@/lib/server/auth";
import { INVOICE_STATUSES, PAGE_SIZE, type InvoiceStatus } from "@/lib/constants";
import { deriveInvoiceStatus, invoiceStatusWhere } from "@/lib/invoice-status";
import { addTo, type CurrencyTotals } from "@/lib/money";
import { formatInvoiceNumber } from "@/lib/invoice-number";
import { dayContext, n } from "./common";

const SORTS = {
  newest: [{ issueDate: "desc" }, { createdAt: "desc" }],
  oldest: [{ issueDate: "asc" }, { createdAt: "asc" }],
  due: [{ dueDate: "asc" }],
  "amount-desc": [{ amountMinor: "desc" }],
  "balance-desc": [{ balanceMinor: "desc" }],
  number: [{ number: "asc" }],
} as const satisfies Record<string, Prisma.InvoiceOrderByWithRelationInput[]>;

type InvoiceRow = {
  status: string;
  amountMinor: bigint;
  amountPaidMinor: bigint;
  balanceMinor: bigint;
  dueDate: string;
};

export function withDerived<T extends InvoiceRow>(inv: T, today: string) {
  return {
    ...inv,
    amountMinor: n(inv.amountMinor),
    amountPaidMinor: n(inv.amountPaidMinor),
    balanceMinor: n(inv.balanceMinor),
    derivedStatus: deriveInvoiceStatus({
      status: inv.status,
      amountPaidMinor: n(inv.amountPaidMinor),
      balanceMinor: n(inv.balanceMinor),
      dueDate: inv.dueDate,
      today,
    }),
  };
}

export async function listInvoices(user: SessionUser, opts: { q?: string; status?: string; sort?: string; page?: number }) {
  const { today } = dayContext(user);
  const where: Prisma.InvoiceWhereInput = { userId: user.id };
  if (opts.q) {
    where.OR = [{ number: { contains: opts.q, mode: "insensitive" } }, { title: { contains: opts.q, mode: "insensitive" } }, { client: { name: { contains: opts.q, mode: "insensitive" } } }, { client: { company: { contains: opts.q, mode: "insensitive" } } }];
  }
  if (opts.status === "UNPAID") Object.assign(where, { status: "SENT", balanceMinor: { gt: 0 } });
  else if (opts.status && (INVOICE_STATUSES as readonly string[]).includes(opts.status)) {
    Object.assign(where, invoiceStatusWhere(opts.status as InvoiceStatus, today));
  }
  const sortKey = (opts.sort && opts.sort in SORTS ? opts.sort : "newest") as keyof typeof SORTS;
  const page = opts.page ?? 1;

  const [total, rows] = await Promise.all([
    prisma.invoice.count({ where }),
    prisma.invoice.findMany({
      where,
      orderBy: [...SORTS[sortKey]],
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      include: { client: { select: { id: true, name: true } } },
    }),
  ]);
  return { total, page, rows: rows.map((r) => withDerived(r, today)) };
}

/** Outstanding / overdue / paid totals per currency (excludes drafts and cancelled). */
export async function invoiceSummary(user: SessionUser) {
  const { today } = dayContext(user);
  const [outstandingG, overdueG, paidG, overdueCount, outstandingCount] = await Promise.all([
    prisma.invoice.groupBy({ by: ["currency"], where: { userId: user.id, status: "SENT", balanceMinor: { gt: 0 } }, _sum: { balanceMinor: true } }),
    prisma.invoice.groupBy({
      by: ["currency"],
      where: { userId: user.id, status: "SENT", balanceMinor: { gt: 0 }, dueDate: { lt: today } },
      _sum: { balanceMinor: true },
    }),
    prisma.payment.groupBy({ by: ["currency"], where: { userId: user.id }, _sum: { amountMinor: true } }),
    prisma.invoice.count({ where: { userId: user.id, status: "SENT", balanceMinor: { gt: 0 }, dueDate: { lt: today } } }),
    prisma.invoice.count({ where: { userId: user.id, status: "SENT", balanceMinor: { gt: 0 } } }),
  ]);
  const outstanding: CurrencyTotals = {};
  const overdue: CurrencyTotals = {};
  const paid: CurrencyTotals = {};
  for (const g of outstandingG) addTo(outstanding, g.currency, n(g._sum.balanceMinor));
  for (const g of overdueG) addTo(overdue, g.currency, n(g._sum.balanceMinor));
  for (const g of paidG) addTo(paid, g.currency, n(g._sum.amountMinor));
  return { outstanding, overdue, paid, overdueCount, outstandingCount };
}

export async function getInvoice(user: SessionUser, id: string) {
  const { today } = dayContext(user);
  const inv = await prisma.invoice.findFirst({
    where: { id, userId: user.id },
    include: {
      client: true,
      payments: { orderBy: [{ paidOn: "desc" }, { createdAt: "desc" }] },
      followUps: { orderBy: { dueAt: "desc" } },
    },
  });
  if (!inv) return null;
  return { ...withDerived(inv, today), payments: inv.payments.map((p) => ({ ...p, amountMinor: n(p.amountMinor) })) };
}

export async function suggestInvoiceNumber(user: SessionUser): Promise<string> {
  const s = await prisma.userSettings.findUnique({ where: { userId: user.id }, select: { invoicePrefix: true, nextInvoiceNumber: true } });
  const prefix = s?.invoicePrefix ?? "INV-";
  let seq = s?.nextInvoiceNumber ?? 1;
  // Skip numbers already used (e.g. entered manually).
  for (let i = 0; i < 50; i++) {
    const candidate = formatInvoiceNumber(prefix, seq);
    const exists = await prisma.invoice.findUnique({ where: { userId_number: { userId: user.id, number: candidate } }, select: { id: true } });
    if (!exists) return candidate;
    seq++;
  }
  return formatInvoiceNumber(prefix, seq);
}
