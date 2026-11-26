"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/server/db";
import { requireUserForAction, type SessionUser } from "@/lib/server/auth";
import { logActivity } from "@/lib/server/activity";
import { formToObject, proposalSchema, validationFailure, type ActionState } from "@/lib/validation";
import { PROPOSAL_STATUSES, label } from "@/lib/constants";
import { zonedWallTimeToUtc } from "@/lib/dates";

/** Keep one pending "proposal follow-up" reminder in sync with the proposal's follow-up date. */
async function syncProposalFollowUp(
  tx: Prisma.TransactionClient,
  user: SessionUser,
  proposal: { id: string; title: string; clientId: string; followUpOn: string | null },
) {
  const existing = await tx.followUp.findFirst({
    where: { userId: user.id, proposalId: proposal.id, category: "PROPOSAL", status: { not: "COMPLETED" } },
  });
  if (!proposal.followUpOn) return;
  const dueAt = zonedWallTimeToUtc(proposal.followUpOn, "09:00", user.settings.timeZone);
  if (existing) {
    if (existing.dueAt.getTime() !== dueAt.getTime()) {
      await tx.followUp.update({ where: { id: existing.id }, data: { dueAt, status: "PENDING" } });
    }
    return;
  }
  await tx.followUp.create({
    data: {
      userId: user.id,
      clientId: proposal.clientId,
      proposalId: proposal.id,
      category: "PROPOSAL",
      priority: "MEDIUM",
      title: `Follow up on proposal: ${proposal.title}`.slice(0, 200),
      dueAt,
    },
  });
}

async function ownedClient(userId: string, clientId: string) {
  return prisma.client.findFirst({ where: { id: clientId, userId }, select: { id: true, name: true } });
}

export async function createProposal(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireUserForAction();
  const values = formToObject(formData);
  const parsed = proposalSchema.safeParse(values);
  if (!parsed.success) return validationFailure(parsed.error, values);
  const { amount, ...data } = parsed.data;
  if (!(await ownedClient(user.id, data.clientId))) {
    return { ok: false, fieldErrors: { clientId: ["Choose one of your clients"] }, values };
  }

  const proposal = await prisma.$transaction(async (tx) => {
    const p = await tx.proposal.create({ data: { ...data, amountMinor: BigInt(amount), userId: user.id } });
    await syncProposalFollowUp(tx, user, p);
    await logActivity(tx, user.id, "PROPOSAL", p.id, "CREATED", `Created proposal "${p.title}"`);
    return p;
  });
  revalidatePath("/proposals");
  revalidatePath("/overview");
  redirect(`/proposals/${proposal.id}?created=1`);
}

export async function updateProposal(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireUserForAction();
  const values = formToObject(formData);
  const id = values.id ?? "";
  const parsed = proposalSchema.safeParse(values);
  if (!parsed.success) return validationFailure(parsed.error, values);
  const { amount, ...data } = parsed.data;

  const existing = await prisma.proposal.findFirst({ where: { id, userId: user.id }, select: { id: true, status: true } });
  if (!existing) return { ok: false, message: "Proposal not found." };
  if (!(await ownedClient(user.id, data.clientId))) {
    return { ok: false, fieldErrors: { clientId: ["Choose one of your clients"] }, values };
  }

  await prisma.$transaction(async (tx) => {
    const p = await tx.proposal.update({ where: { id }, data: { ...data, amountMinor: BigInt(amount) } });
    await syncProposalFollowUp(tx, user, p);
    await logActivity(
      tx,
      user.id,
      "PROPOSAL",
      id,
      existing.status !== p.status ? "STATUS_CHANGED" : "UPDATED",
      existing.status !== p.status ? `Proposal "${p.title}" marked ${label(p.status).toLowerCase()}` : `Updated proposal "${p.title}"`,
    );
  });
  revalidatePath("/proposals");
  revalidatePath(`/proposals/${id}`);
  redirect(`/proposals/${id}?updated=1`);
}

export async function setProposalStatus(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireUserForAction();
  const id = String(formData.get("id") ?? "");
  const status = String(formData.get("status") ?? "");
  if (!(PROPOSAL_STATUSES as readonly string[]).includes(status)) return { ok: false, message: "Invalid status." };
  const existing = await prisma.proposal.findFirst({ where: { id, userId: user.id }, select: { id: true, title: true, status: true } });
  if (!existing) return { ok: false, message: "Proposal not found." };
  if (existing.status === status) return { ok: true, message: "Status unchanged." };

  await prisma.$transaction(async (tx) => {
    await tx.proposal.update({ where: { id }, data: { status } });
    // A decided proposal no longer needs chasing.
    if (status === "ACCEPTED" || status === "REJECTED" || status === "EXPIRED") {
      await tx.followUp.updateMany({
        where: { userId: user.id, proposalId: id, category: "PROPOSAL", status: { not: "COMPLETED" } },
        data: { status: "COMPLETED", completedAt: new Date() },
      });
    }
    await logActivity(tx, user.id, "PROPOSAL", id, "STATUS_CHANGED", `Proposal "${existing.title}" marked ${label(status).toLowerCase()}`);
  });
  revalidatePath("/proposals");
  revalidatePath(`/proposals/${id}`);
  revalidatePath("/overview");
  return { ok: true, message: `Marked as ${label(status).toLowerCase()}.` };
}

export async function deleteProposal(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireUserForAction();
  const id = String(formData.get("id") ?? "");
  const existing = await prisma.proposal.findFirst({ where: { id, userId: user.id }, select: { id: true, title: true } });
  if (!existing) return { ok: false, message: "Proposal not found." };
  await prisma.$transaction(async (tx) => {
    await tx.followUp.deleteMany({ where: { userId: user.id, proposalId: id, category: "PROPOSAL", status: { not: "COMPLETED" } } });
    await tx.proposal.delete({ where: { id } });
    await logActivity(tx, user.id, "PROPOSAL", id, "DELETED", `Deleted proposal "${existing.title}"`);
  });
  revalidatePath("/proposals");
  revalidatePath("/overview");
  redirect("/proposals?deleted=1");
}
