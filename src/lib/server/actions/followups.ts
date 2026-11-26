"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/server/db";
import { requireUserForAction, type SessionUser } from "@/lib/server/auth";
import { logActivity } from "@/lib/server/activity";
import { followUpSchema, formToObject, rescheduleSchema, validationFailure, type ActionState } from "@/lib/validation";
import { addDaysIso, timeInZone, todayInZone, zonedWallTimeToUtc } from "@/lib/dates";

function revalidateFollowUps() {
  revalidatePath("/follow-ups");
  revalidatePath("/overview");
  // the layout notification bell
  revalidatePath("/", "layout");
}

/** Verify every linked record belongs to this user; fill clientId from the proposal/invoice if needed. */
async function resolveLinks(user: SessionUser, links: { clientId: string | null; proposalId: string | null; invoiceId: string | null }) {
  let { clientId } = links;
  const { proposalId, invoiceId } = links;
  if (proposalId) {
    const p = await prisma.proposal.findFirst({ where: { id: proposalId, userId: user.id }, select: { clientId: true } });
    if (!p) return { error: { proposalId: ["Choose one of your proposals"] } };
    clientId ??= p.clientId;
  }
  if (invoiceId) {
    const i = await prisma.invoice.findFirst({ where: { id: invoiceId, userId: user.id }, select: { clientId: true } });
    if (!i) return { error: { invoiceId: ["Choose one of your invoices"] } };
    clientId ??= i.clientId;
  }
  if (clientId) {
    const c = await prisma.client.findFirst({ where: { id: clientId, userId: user.id }, select: { id: true } });
    if (!c) return { error: { clientId: ["Choose one of your clients"] } };
  }
  return { links: { clientId, proposalId, invoiceId } };
}

export async function createFollowUp(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireUserForAction();
  const values = formToObject(formData);
  const parsed = followUpSchema.safeParse(values);
  if (!parsed.success) return validationFailure(parsed.error, values);
  const { dueDate, dueTime, clientId, proposalId, invoiceId, ...data } = parsed.data;
  const resolved = await resolveLinks(user, { clientId, proposalId, invoiceId });
  if ("error" in resolved) return { ok: false, fieldErrors: resolved.error, values };

  const dueAt = zonedWallTimeToUtc(dueDate, dueTime, user.settings.timeZone);
  await prisma.$transaction(async (tx) => {
    const f = await tx.followUp.create({ data: { ...data, ...resolved.links, dueAt, userId: user.id } });
    await logActivity(tx, user.id, "FOLLOWUP", f.id, "CREATED", `Scheduled follow-up "${f.title}"`);
  });
  revalidateFollowUps();
  redirect("/follow-ups?created=1");
}

export async function updateFollowUp(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireUserForAction();
  const values = formToObject(formData);
  const id = values.id ?? "";
  const parsed = followUpSchema.safeParse(values);
  if (!parsed.success) return validationFailure(parsed.error, values);
  const existing = await prisma.followUp.findFirst({ where: { id, userId: user.id }, select: { id: true } });
  if (!existing) return { ok: false, message: "Follow-up not found." };
  const { dueDate, dueTime, clientId, proposalId, invoiceId, ...data } = parsed.data;
  const resolved = await resolveLinks(user, { clientId, proposalId, invoiceId });
  if ("error" in resolved) return { ok: false, fieldErrors: resolved.error, values };

  const dueAt = zonedWallTimeToUtc(dueDate, dueTime, user.settings.timeZone);
  await prisma.$transaction(async (tx) => {
    await tx.followUp.update({ where: { id }, data: { ...data, ...resolved.links, dueAt } });
    await logActivity(tx, user.id, "FOLLOWUP", id, "UPDATED", `Updated follow-up "${data.title}"`);
  });
  revalidateFollowUps();
  redirect("/follow-ups?updated=1");
}

export async function completeFollowUp(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireUserForAction();
  const id = String(formData.get("id") ?? "");
  const f = await prisma.followUp.findFirst({ where: { id, userId: user.id }, select: { id: true, title: true, status: true } });
  if (!f) return { ok: false, message: "Follow-up not found." };
  const reopen = f.status === "COMPLETED";
  await prisma.$transaction(async (tx) => {
    await tx.followUp.update({ where: { id }, data: reopen ? { status: "PENDING", completedAt: null } : { status: "COMPLETED", completedAt: new Date() } });
    if (!reopen) await logActivity(tx, user.id, "FOLLOWUP", id, "COMPLETED", `Completed follow-up "${f.title}"`);
  });
  revalidateFollowUps();
  return { ok: true, message: reopen ? "Follow-up reopened." : "Marked as done." };
}

/** Snooze presets ("1d", "3d", "7d") keep the original time of day; or an explicit date/time reschedule. */
export async function snoozeFollowUp(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireUserForAction();
  const id = String(formData.get("id") ?? "");
  const days = Number(String(formData.get("days") ?? ""));
  if (![1, 3, 7].includes(days)) return { ok: false, message: "Invalid snooze option." };
  const f = await prisma.followUp.findFirst({ where: { id, userId: user.id } });
  if (!f) return { ok: false, message: "Follow-up not found." };
  const tz = user.settings.timeZone;
  const dueAt = zonedWallTimeToUtc(addDaysIso(todayInZone(tz), days), timeInZone(f.dueAt, tz), tz);
  await prisma.followUp.update({ where: { id }, data: { dueAt, status: "SNOOZED", completedAt: null } });
  revalidateFollowUps();
  return { ok: true, message: `Snoozed for ${days} day${days === 1 ? "" : "s"}.` };
}

export async function rescheduleFollowUp(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireUserForAction();
  const values = formToObject(formData);
  const parsed = rescheduleSchema.safeParse(values);
  if (!parsed.success) return validationFailure(parsed.error, values);
  const f = await prisma.followUp.findFirst({ where: { id: parsed.data.id, userId: user.id }, select: { id: true, title: true } });
  if (!f) return { ok: false, message: "Follow-up not found." };
  const dueAt = zonedWallTimeToUtc(parsed.data.dueDate, parsed.data.dueTime, user.settings.timeZone);
  await prisma.$transaction(async (tx) => {
    await tx.followUp.update({ where: { id: f.id }, data: { dueAt, status: parsed.data.snooze === "true" ? "SNOOZED" : "PENDING", completedAt: null } });
    await logActivity(tx, user.id, "FOLLOWUP", f.id, "UPDATED", `Rescheduled follow-up "${f.title}"`);
  });
  revalidateFollowUps();
  return { ok: true, message: "Follow-up rescheduled." };
}

export async function deleteFollowUp(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireUserForAction();
  const id = String(formData.get("id") ?? "");
  const f = await prisma.followUp.findFirst({ where: { id, userId: user.id }, select: { id: true, title: true } });
  if (!f) return { ok: false, message: "Follow-up not found." };
  await prisma.$transaction(async (tx) => {
    await tx.followUp.delete({ where: { id } });
    await logActivity(tx, user.id, "FOLLOWUP", id, "DELETED", `Deleted follow-up "${f.title}"`);
  });
  revalidateFollowUps();
  return { ok: true, message: "Follow-up deleted." };
}
