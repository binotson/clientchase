"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/server/db";
import { requireUserForAction } from "@/lib/server/auth";
import { logActivity } from "@/lib/server/activity";
import { clientSchema, formToObject, validationFailure, type ActionState } from "@/lib/validation";

export async function createClient(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireUserForAction();
  const values = formToObject(formData);
  const parsed = clientSchema.safeParse(values);
  if (!parsed.success) return validationFailure(parsed.error, values);

  const client = await prisma.$transaction(async (tx) => {
    const c = await tx.client.create({ data: { ...parsed.data, userId: user.id } });
    await logActivity(tx, user.id, "CLIENT", c.id, "CREATED", `Added client ${c.name}`);
    return c;
  });
  revalidatePath("/clients");
  revalidatePath("/overview");
  redirect(`/clients/${client.id}?created=1`);
}

export async function updateClient(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireUserForAction();
  const values = formToObject(formData);
  const id = values.id ?? "";
  const parsed = clientSchema.safeParse(values);
  if (!parsed.success) return validationFailure(parsed.error, values);

  const existing = await prisma.client.findFirst({ where: { id, userId: user.id }, select: { id: true, status: true } });
  if (!existing) return { ok: false, message: "Client not found." };

  await prisma.$transaction(async (tx) => {
    await tx.client.update({ where: { id: existing.id }, data: parsed.data });
    await logActivity(
      tx,
      user.id,
      "CLIENT",
      id,
      existing.status !== parsed.data.status ? "STATUS_CHANGED" : "UPDATED",
      existing.status !== parsed.data.status ? `${parsed.data.name} marked ${parsed.data.status.toLowerCase()}` : `Updated client ${parsed.data.name}`,
    );
  });
  revalidatePath("/clients");
  revalidatePath(`/clients/${id}`);
  redirect(`/clients/${id}?updated=1`);
}

export async function deleteClient(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireUserForAction();
  const id = String(formData.get("id") ?? "");
  const client = await prisma.client.findFirst({
    where: { id, userId: user.id },
    select: { id: true, name: true, _count: { select: { invoices: true, proposals: true } } },
  });
  if (!client) return { ok: false, message: "Client not found." };
  if (client._count.invoices > 0 || client._count.proposals > 0) {
    return {
      ok: false,
      message: `This client has ${client._count.invoices} invoice(s) and ${client._count.proposals} proposal(s). To preserve your financial history, archive the client instead, or delete those records first.`,
    };
  }
  await prisma.$transaction(async (tx) => {
    await tx.client.delete({ where: { id: client.id } });
    await logActivity(tx, user.id, "CLIENT", client.id, "DELETED", `Deleted client ${client.name}`);
  });
  revalidatePath("/clients");
  revalidatePath("/overview");
  redirect("/clients?deleted=1");
}
