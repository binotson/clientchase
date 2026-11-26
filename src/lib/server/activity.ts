import "server-only";
import type { Prisma } from "@prisma/client";
import { prisma } from "./db";

type Tx = Prisma.TransactionClient | typeof prisma;

export async function logActivity(
  tx: Tx,
  userId: string,
  entityType: "CLIENT" | "PROPOSAL" | "INVOICE" | "PAYMENT" | "FOLLOWUP",
  entityId: string,
  action: "CREATED" | "UPDATED" | "DELETED" | "STATUS_CHANGED" | "PAYMENT_RECORDED" | "PAYMENT_DELETED" | "COMPLETED",
  summary: string,
) {
  await tx.activityLog.create({ data: { userId, entityType, entityId, action, summary: summary.slice(0, 300) } });
}
