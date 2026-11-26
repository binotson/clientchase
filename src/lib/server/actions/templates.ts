"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/server/db";
import { requireUserForAction } from "@/lib/server/auth";
import { formToObject, templateSchema, validationFailure, type ActionState } from "@/lib/validation";
import { DEFAULT_TEMPLATES } from "@/lib/templates";

export async function updateTemplate(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireUserForAction();
  const values = formToObject(formData);
  const parsed = templateSchema.safeParse(values);
  if (!parsed.success) return validationFailure(parsed.error, values);
  const { id, ...data } = parsed.data;
  const result = await prisma.messageTemplate.updateMany({ where: { id, userId: user.id }, data });
  if (result.count !== 1) return { ok: false, message: "Template not found." };
  revalidatePath("/follow-ups/templates");
  return { ok: true, message: "Template saved." };
}

export async function resetTemplate(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireUserForAction();
  const id = String(formData.get("id") ?? "");
  const t = await prisma.messageTemplate.findFirst({ where: { id, userId: user.id } });
  if (!t) return { ok: false, message: "Template not found." };
  const def = DEFAULT_TEMPLATES.find((d) => d.key === t.key);
  if (!def) return { ok: false, message: "This template has no default version." };
  await prisma.messageTemplate.update({ where: { id }, data: { name: def.name, subject: def.subject, body: def.body } });
  revalidatePath("/follow-ups/templates");
  return { ok: true, message: "Template restored to the default wording.", values: { name: def.name, subject: def.subject, body: def.body } };
}
