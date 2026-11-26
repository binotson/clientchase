"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/server/db";
import { requireUserForAction } from "@/lib/server/auth";
import { logActivity } from "@/lib/server/activity";
import { formToObject, invoiceSchema, paymentSchema, validationFailure, type ActionState } from "@/lib/validation";
import { formatMoney } from "@/lib/money";
import { todayInZone } from "@/lib/dates";
import { nextNumberAfter } from "@/lib/invoice-number";

function revalidateInvoice(id?: string) {
  revalidatePath("/invoices");
  revalidatePath("/overview");
  revalidatePath("/reports");
  if (id) revalidatePath(`/invoices/${id}`);
}

const isUniqueViolation = (e: unknown) => e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002";

export async function createInvoice(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireUserForAction();
  const values = formToObject(formData);
  const parsed = invoiceSchema.safeParse(values);
  if (!parsed.success) return validationFailure(parsed.error, values);
  const { amount, status, ...data } = parsed.data;
  if (status === "CANCELLED") return { ok: false, fieldErrors: { status: ["A new invoice can't be cancelled"] }, values };

  const client = await prisma.client.findFirst({ where: { id: data.clientId, userId: user.id }, select: { id: true } });
  if (!client) return { ok: false, fieldErrors: { clientId: ["Choose one of your clients"] }, values };

  let invoiceId: string;
  try {
    invoiceId = await prisma.$transaction(async (tx) => {
      const inv = await tx.invoice.create({
        data: {
          ...data,
          status,
          userId: user.id,
          amountMinor: BigInt(amount),
          amountPaidMinor: 0n,
          balanceMinor: BigInt(amount),
        },
      });
      // Advance the auto-numbering counter when the number follows the user's pattern.
      const settings = await tx.userSettings.findUnique({ where: { userId: user.id }, select: { invoicePrefix: true, nextInvoiceNumber: true } });
      if (settings) {
        const next = nextNumberAfter(data.number, settings.invoicePrefix);
        if (next !== null && next > settings.nextInvoiceNumber) {
          await tx.userSettings.update({ where: { userId: user.id }, data: { nextInvoiceNumber: next } });
        }
      }
      await logActivity(tx, user.id, "INVOICE", inv.id, "CREATED", `Created invoice ${inv.number} (${formatMoney(amount, inv.currency)})`);
      return inv.id;
    });
  } catch (e) {
    if (isUniqueViolation(e)) return { ok: false, fieldErrors: { number: ["You already have an invoice with this number"] }, values };
    throw e;
  }
  revalidateInvoice();
  redirect(`/invoices/${invoiceId}?created=1`);
}

export async function updateInvoice(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireUserForAction();
  const values = formToObject(formData);
  const id = values.id ?? "";
  const parsed = invoiceSchema.safeParse(values);
  if (!parsed.success) return validationFailure(parsed.error, values);
  const { amount, ...data } = parsed.data;

  const existing = await prisma.invoice.findFirst({ where: { id, userId: user.id } });
  if (!existing) return { ok: false, message: "Invoice not found." };
  const client = await prisma.client.findFirst({ where: { id: data.clientId, userId: user.id }, select: { id: true } });
  if (!client) return { ok: false, fieldErrors: { clientId: ["Choose one of your clients"] }, values };

  const paid = Number(existing.amountPaidMinor);
  if (amount < paid) {
    return { ok: false, fieldErrors: { amount: [`Amount can't be less than the ${formatMoney(paid, existing.currency)} already paid`] }, values };
  }
  if (paid > 0 && data.currency !== existing.currency) {
    return { ok: false, fieldErrors: { currency: ["Currency can't change after payments have been recorded"] }, values };
  }
  if (paid > 0 && data.status !== "SENT") {
    return { ok: false, fieldErrors: { status: ["Invoices with payments must stay issued. Delete the payments first."] }, values };
  }

  const balance = amount - paid;
  try {
    await prisma.$transaction(async (tx) => {
      await tx.invoice.update({
        where: { id },
        data: {
          ...data,
          amountMinor: BigInt(amount),
          balanceMinor: BigInt(balance),
          paidDate: balance === 0 && paid > 0 ? (existing.paidDate ?? todayInZone(user.settings.timeZone)) : null,
        },
      });
      await logActivity(tx, user.id, "INVOICE", id, "UPDATED", `Updated invoice ${data.number}`);
    });
  } catch (e) {
    if (isUniqueViolation(e)) return { ok: false, fieldErrors: { number: ["You already have an invoice with this number"] }, values };
    throw e;
  }
  revalidateInvoice(id);
  redirect(`/invoices/${id}?updated=1`);
}

export async function setInvoiceStatus(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireUserForAction();
  const id = String(formData.get("id") ?? "");
  const status = String(formData.get("status") ?? "");
  if (!["DRAFT", "SENT", "CANCELLED"].includes(status)) return { ok: false, message: "Invalid status." };
  const inv = await prisma.invoice.findFirst({ where: { id, userId: user.id } });
  if (!inv) return { ok: false, message: "Invoice not found." };
  if (inv.amountPaidMinor > 0n && status !== "SENT") {
    return { ok: false, message: "This invoice has payments recorded. Delete the payments before cancelling or reverting it to draft." };
  }
  if (inv.status === status) return { ok: true, message: "Status unchanged." };

  await prisma.$transaction(async (tx) => {
    await tx.invoice.update({ where: { id }, data: { status } });
    if (status === "CANCELLED") {
      await tx.followUp.updateMany({
        where: { userId: user.id, invoiceId: id, status: { not: "COMPLETED" } },
        data: { status: "COMPLETED", completedAt: new Date() },
      });
    }
    const verb = status === "SENT" ? "marked as sent" : status === "CANCELLED" ? "cancelled" : "reverted to draft";
    await logActivity(tx, user.id, "INVOICE", id, "STATUS_CHANGED", `Invoice ${inv.number} ${verb}`);
  });
  revalidateInvoice(id);
  return { ok: true, message: status === "SENT" ? "Invoice marked as sent." : status === "CANCELLED" ? "Invoice cancelled." : "Invoice reverted to draft." };
}

export async function deleteInvoice(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireUserForAction();
  const id = String(formData.get("id") ?? "");
  const inv = await prisma.invoice.findFirst({ where: { id, userId: user.id }, select: { id: true, number: true, _count: { select: { payments: true } } } });
  if (!inv) return { ok: false, message: "Invoice not found." };
  if (inv._count.payments > 0) {
    return { ok: false, message: "This invoice has recorded payments, so it's part of your financial history and can't be deleted. Delete its payments first if it was entered by mistake." };
  }
  await prisma.$transaction(async (tx) => {
    await tx.followUp.deleteMany({ where: { userId: user.id, invoiceId: id, status: { not: "COMPLETED" } } });
    await tx.invoice.delete({ where: { id } });
    await logActivity(tx, user.id, "INVOICE", id, "DELETED", `Deleted invoice ${inv.number}`);
  });
  revalidateInvoice();
  redirect("/invoices?deleted=1");
}

export async function recordPayment(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireUserForAction();
  const values = formToObject(formData);
  const parsed = paymentSchema.safeParse(values);
  if (!parsed.success) return validationFailure(parsed.error, values);
  const { invoiceId, amount, ...data } = parsed.data;

  const inv = await prisma.invoice.findFirst({ where: { id: invoiceId, userId: user.id } });
  if (!inv) return { ok: false, message: "Invoice not found." };
  if (inv.status === "CANCELLED") return { ok: false, message: "You can't record payments on a cancelled invoice." };
  if (data.paidOn < inv.issueDate) {
    return { ok: false, fieldErrors: { paidOn: ["Payment date can't be before the invoice issue date"] }, values };
  }
  if (data.paidOn > todayInZone(user.settings.timeZone)) {
    return { ok: false, fieldErrors: { paidOn: ["Payment date can't be in the future"] }, values };
  }
  const balance = Number(inv.balanceMinor);
  if (amount > balance) {
    return {
      ok: false,
      fieldErrors: { amount: [`Amount exceeds the outstanding balance of ${formatMoney(balance, inv.currency)}`] },
      values,
    };
  }

  try {
    await prisma.$transaction(async (tx) => {
      // Atomic, conditional decrement: fails if another payment reduced the balance meanwhile.
      const updated = await tx.invoice.updateMany({
        where: { id: inv.id, userId: user.id, status: { not: "CANCELLED" }, balanceMinor: { gte: BigInt(amount) } },
        data: { balanceMinor: { decrement: BigInt(amount) }, amountPaidMinor: { increment: BigInt(amount) }, status: "SENT" },
      });
      if (updated.count !== 1) throw new Error("BALANCE_CHANGED");

      await tx.payment.create({
        data: { ...data, amountMinor: BigInt(amount), currency: inv.currency, invoiceId: inv.id, userId: user.id },
      });
      const after = await tx.invoice.findUniqueOrThrow({ where: { id: inv.id }, select: { balanceMinor: true } });
      if (after.balanceMinor === 0n) {
        const last = await tx.payment.findFirst({ where: { invoiceId: inv.id }, orderBy: { paidOn: "desc" }, select: { paidOn: true } });
        await tx.invoice.update({ where: { id: inv.id }, data: { paidDate: last?.paidOn ?? data.paidOn } });
        await tx.followUp.updateMany({
          where: { userId: user.id, invoiceId: inv.id, category: "INVOICE", status: { not: "COMPLETED" } },
          data: { status: "COMPLETED", completedAt: new Date() },
        });
      }
      await logActivity(tx, user.id, "PAYMENT", inv.id, "PAYMENT_RECORDED", `Payment of ${formatMoney(amount, inv.currency)} recorded on ${inv.number}`);
    });
  } catch (e) {
    if (e instanceof Error && e.message === "BALANCE_CHANGED") {
      return { ok: false, message: "The invoice balance changed while you were recording this payment. Please review and try again.", values };
    }
    throw e;
  }
  revalidateInvoice(inv.id);
  revalidatePath(`/clients/${inv.clientId}`);
  return { ok: true, message: `Payment of ${formatMoney(amount, inv.currency)} recorded.` };
}

export async function deletePayment(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireUserForAction();
  const id = String(formData.get("id") ?? "");
  const payment = await prisma.payment.findFirst({ where: { id, userId: user.id }, include: { invoice: { select: { id: true, number: true, clientId: true } } } });
  if (!payment) return { ok: false, message: "Payment not found." };

  await prisma.$transaction(async (tx) => {
    await tx.payment.delete({ where: { id: payment.id } });
    await tx.invoice.update({
      where: { id: payment.invoiceId },
      data: {
        balanceMinor: { increment: payment.amountMinor },
        amountPaidMinor: { decrement: payment.amountMinor },
        paidDate: null,
      },
    });
    await logActivity(
      tx,
      user.id,
      "PAYMENT",
      payment.invoiceId,
      "PAYMENT_DELETED",
      `Payment of ${formatMoney(Number(payment.amountMinor), payment.currency)} removed from ${payment.invoice.number}`,
    );
  });
  revalidateInvoice(payment.invoiceId);
  revalidatePath(`/clients/${payment.invoice.clientId}`);
  return { ok: true, message: "Payment deleted and balance restored." };
}
