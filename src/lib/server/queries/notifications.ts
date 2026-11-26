import "server-only";
import { prisma } from "@/lib/server/db";
import type { SessionUser } from "@/lib/server/auth";
import { dayContext } from "./common";
import { getUserAggregates } from "./aggregates";
import { overdueInvoices as overdueInvoicesQuery } from "./invoices";

export type NotificationItem = {
  id: string;
  kind: "followup_overdue" | "followup_today" | "invoice_overdue";
  title: string;
  detail: string;
  href: string;
};

/**
 * In-app notifications, computed on each request from real records:
 * overdue follow-ups, follow-ups due today, and overdue invoices.
 * (No background scheduler or emails are involved.)
 */
export async function getNotifications(user: SessionUser): Promise<{ count: number; items: NotificationItem[] }> {
  const ctx = dayContext(user);
  const { today, startOfTomorrow, startOfToday } = ctx;
  // The totals and the overdue-invoice list are shared (per request) with the page being rendered.
  const [followUps, overdueInvoices, agg] = await Promise.all([
    prisma.followUp.findMany({
      where: { userId: user.id, status: { not: "COMPLETED" }, dueAt: { lt: startOfTomorrow } },
      orderBy: { dueAt: "asc" },
      take: 8,
      select: { id: true, title: true, dueAt: true, client: { select: { name: true } } },
    }),
    overdueInvoicesQuery(user.id, today),
    getUserAggregates(user.id, ctx),
  ]);
  const followUpCount = agg.followUps.overdue + agg.followUps.today;
  const overdueInvoiceCount = agg.invoices.overdueCount;

  const items: NotificationItem[] = [
    ...followUps.map((f) => ({
      id: `f-${f.id}`,
      kind: (f.dueAt < startOfToday ? "followup_overdue" : "followup_today") as NotificationItem["kind"],
      title: f.title,
      detail: `${f.dueAt < startOfToday ? "Overdue follow-up" : "Due today"}${f.client ? ` · ${f.client.name}` : ""}`,
      href: "/follow-ups",
    })),
    ...overdueInvoices.map((i) => ({
      id: `i-${i.id}`,
      kind: "invoice_overdue" as const,
      title: `Invoice ${i.number} is overdue`,
      detail: `${i.client.name} · was due ${i.dueDate}`,
      href: `/invoices/${i.id}`,
    })),
  ];
  return { count: followUpCount + overdueInvoiceCount, items };
}
