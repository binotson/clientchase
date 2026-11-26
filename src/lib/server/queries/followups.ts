import "server-only";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/server/db";
import type { SessionUser } from "@/lib/server/auth";
import { dayContext } from "./common";

const include = {
  client: { select: { id: true, name: true } },
  proposal: { select: { id: true, title: true } },
  invoice: { select: { id: true, number: true } },
} satisfies Prisma.FollowUpInclude;

export type FollowUpWithLinks = Prisma.FollowUpGetPayload<{ include: typeof include }>;

/** Open follow-ups bucketed relative to "today" in the user's time zone. */
export async function followUpBuckets(user: SessionUser, opts: { q?: string; priority?: string; category?: string } = {}) {
  const { startOfToday, startOfTomorrow } = dayContext(user);
  const base: Prisma.FollowUpWhereInput = { userId: user.id };
  if (opts.q) base.OR = [{ title: { contains: opts.q, mode: "insensitive" } }, { description: { contains: opts.q, mode: "insensitive" } }, { client: { name: { contains: opts.q, mode: "insensitive" } } }];
  if (opts.priority) base.priority = opts.priority;
  if (opts.category) base.category = opts.category;
  const open: Prisma.FollowUpWhereInput = { ...base, status: { in: ["PENDING", "SNOOZED"] } };

  const [overdue, today, upcoming, completed] = await Promise.all([
    prisma.followUp.findMany({ where: { ...open, dueAt: { lt: startOfToday } }, orderBy: { dueAt: "asc" }, include, take: 200 }),
    prisma.followUp.findMany({ where: { ...open, dueAt: { gte: startOfToday, lt: startOfTomorrow } }, orderBy: { dueAt: "asc" }, include, take: 200 }),
    prisma.followUp.findMany({ where: { ...open, dueAt: { gte: startOfTomorrow } }, orderBy: { dueAt: "asc" }, include, take: 200 }),
    prisma.followUp.findMany({ where: { ...base, status: "COMPLETED" }, orderBy: { completedAt: "desc" }, include, take: 50 }),
  ]);
  return { overdue, today, upcoming, completed };
}

export async function getFollowUp(user: SessionUser, id: string) {
  return prisma.followUp.findFirst({ where: { id, userId: user.id }, include });
}

/** Options for linking a follow-up to a proposal or invoice. */
export async function linkOptions(user: SessionUser) {
  const [proposals, invoices] = await Promise.all([
    prisma.proposal.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      take: 300,
      select: { id: true, title: true, clientId: true, client: { select: { name: true } } },
    }),
    prisma.invoice.findMany({
      where: { userId: user.id, status: { not: "CANCELLED" } },
      orderBy: { issueDate: "desc" },
      take: 300,
      select: { id: true, number: true, title: true, clientId: true, client: { select: { name: true } } },
    }),
  ]);
  return { proposals, invoices };
}
