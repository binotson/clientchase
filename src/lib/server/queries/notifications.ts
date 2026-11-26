import "server-only";
import { prisma } from "@/lib/server/db";
import type { SessionUser } from "@/lib/server/auth";
import { dayContext } from "./common";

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
  const { today, startOfTomorrow, startOfToday } = dayContext(user);
  const [followUps, overdueInvoices, overdueInvoiceCount, followUpCount] = await Promise.all([
    prisma.followUp.findMany({
      where: { userId: user.id, status: { not: "COMPLETED" }, dueAt: { lt: startOfTomorrow } },
      orderBy: { dueAt: "asc" },
      take: 8,
      select: { id: true, title: true, dueAt: true, client: { select: { name: true } } },
    }),
    prisma.invoice.findMany({
      where: { userId: user.id, status: "SENT", balanceMinor: { gt: 0 }, dueDate: { lt: today } },
      orderBy: { dueDate: "asc" },
      take: 5,
      select: { id: true, number: true, dueDate: true, client: { select: { name: true } } },
    }),
    prisma.invoice.count({ where: { userId: user.id, status: "SENT", balanceMinor: { gt: 0 }, dueDate: { lt: today } } }),
    prisma.followUp.count({ where: { userId: user.id, status: { not: "COMPLETED" }, dueAt: { lt: startOfTomorrow } } }),
  ]);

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
