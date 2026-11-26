import "server-only";
import { cache } from "react";
import { prisma } from "@/lib/server/db";
import { OPEN_PROPOSAL_STATUSES } from "@/lib/constants";
import { addTo, type CurrencyTotals } from "@/lib/money";

/**
 * Every per-user total and count the app shell, Overview, Invoices and Reports pages need,
 * fetched in ONE database round trip (previously ~12 separate queries).
 *
 * Money stays in integer minor units and is always grouped by currency (never mixed).
 * `today` is the user's local business date (YYYY-MM-DD); the instants are UTC.
 */
export type UserAggregates = {
  invoices: {
    outstanding: CurrencyTotals;
    overdue: CurrencyTotals;
    /** Unpaid and not yet overdue. */
    pending: CurrencyTotals;
    outstandingCount: number;
    overdueCount: number;
  };
  /** Sum of all recorded payments. */
  paid: CurrencyTotals;
  openProposals: { value: CurrencyTotals; count: number };
  clients: { total: number; active: number };
  /** Open (pending or snoozed) follow-ups. */
  followUps: { overdue: number; today: number; upcoming: number };
};

type Row = { kind: string; currency: string | null; a: bigint; b: bigint; c: bigint; d: bigint; e: bigint };

async function load(userId: string, today: string, startOfTodayIso: string, startOfTomorrowIso: string): Promise<UserAggregates> {
  const open = OPEN_PROPOSAL_STATUSES as readonly string[];
  // Timestamps are stored as UTC wall time in TIMESTAMP(3) columns, so compare against UTC strings.
  const rows = await prisma.$queryRaw<Row[]>`
    SELECT 'invoice' AS kind, "currency",
      COALESCE(SUM("balanceMinor") FILTER (WHERE "status" = 'SENT' AND "balanceMinor" > 0), 0)::bigint AS a,
      COALESCE(SUM("balanceMinor") FILTER (WHERE "status" = 'SENT' AND "balanceMinor" > 0 AND "dueDate" < ${today}), 0)::bigint AS b,
      COALESCE(SUM("balanceMinor") FILTER (WHERE "status" = 'SENT' AND "balanceMinor" > 0 AND "dueDate" >= ${today}), 0)::bigint AS c,
      COUNT(*) FILTER (WHERE "status" = 'SENT' AND "balanceMinor" > 0)::bigint AS d,
      COUNT(*) FILTER (WHERE "status" = 'SENT' AND "balanceMinor" > 0 AND "dueDate" < ${today})::bigint AS e
    FROM "Invoice" WHERE "userId" = ${userId} GROUP BY "currency"
    UNION ALL
    SELECT 'payment', "currency", COALESCE(SUM("amountMinor"), 0)::bigint, 0, 0, 0, 0
    FROM "Payment" WHERE "userId" = ${userId} GROUP BY "currency"
    UNION ALL
    SELECT 'proposal', "currency", COALESCE(SUM("amountMinor"), 0)::bigint, COUNT(*)::bigint, 0, 0, 0
    FROM "Proposal" WHERE "userId" = ${userId} AND "status" = ANY(${open}) GROUP BY "currency"
    UNION ALL
    SELECT 'clients', NULL,
      COUNT(*) FILTER (WHERE "status" <> 'ARCHIVED')::bigint,
      COUNT(*) FILTER (WHERE "status" = 'ACTIVE')::bigint, 0, 0, 0
    FROM "Client" WHERE "userId" = ${userId}
    UNION ALL
    SELECT 'followups', NULL,
      COUNT(*) FILTER (WHERE "dueAt" < ${startOfTodayIso}::timestamp)::bigint,
      COUNT(*) FILTER (WHERE "dueAt" >= ${startOfTodayIso}::timestamp AND "dueAt" < ${startOfTomorrowIso}::timestamp)::bigint,
      COUNT(*) FILTER (WHERE "dueAt" >= ${startOfTomorrowIso}::timestamp)::bigint, 0, 0
    FROM "FollowUp" WHERE "userId" = ${userId} AND "status" IN ('PENDING', 'SNOOZED')
  `;

  const out: UserAggregates = {
    invoices: { outstanding: {}, overdue: {}, pending: {}, outstandingCount: 0, overdueCount: 0 },
    paid: {},
    openProposals: { value: {}, count: 0 },
    clients: { total: 0, active: 0 },
    followUps: { overdue: 0, today: 0, upcoming: 0 },
  };
  const num = (v: bigint | number) => Number(v);
  const nonZero = (t: CurrencyTotals, cur: string, v: number) => {
    if (v !== 0) addTo(t, cur, v);
  };
  for (const r of rows) {
    if (r.kind === "invoice" && r.currency) {
      nonZero(out.invoices.outstanding, r.currency, num(r.a));
      nonZero(out.invoices.overdue, r.currency, num(r.b));
      nonZero(out.invoices.pending, r.currency, num(r.c));
      out.invoices.outstandingCount += num(r.d);
      out.invoices.overdueCount += num(r.e);
    } else if (r.kind === "payment" && r.currency) {
      addTo(out.paid, r.currency, num(r.a));
    } else if (r.kind === "proposal" && r.currency) {
      addTo(out.openProposals.value, r.currency, num(r.a));
      out.openProposals.count += num(r.b);
    } else if (r.kind === "clients") {
      out.clients = { total: num(r.a), active: num(r.b) };
    } else if (r.kind === "followups") {
      out.followUps = { overdue: num(r.a), today: num(r.b), upcoming: num(r.c) };
    }
  }
  return out;
}

/** Deduplicated per request: the layout and the page can both ask without a second query. */
const loadCached = cache(load);

export function getUserAggregates(userId: string, ctx: { today: string; startOfToday: Date; startOfTomorrow: Date }) {
  return loadCached(userId, ctx.today, ctx.startOfToday.toISOString(), ctx.startOfTomorrow.toISOString());
}
