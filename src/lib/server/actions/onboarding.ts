"use server";

import { redirect } from "next/navigation";
import { prisma } from "@/lib/server/db";
import { requireUserForAction } from "@/lib/server/auth";
import { formToObject, onboardingSchema, validationFailure, type ActionState } from "@/lib/validation";

export async function completeOnboarding(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireUserForAction();
  const values = formToObject(formData);
  const parsed = onboardingSchema.safeParse(values);
  if (!parsed.success) return validationFailure(parsed.error, values);

  await prisma.userSettings.upsert({
    where: { userId: user.id },
    create: { userId: user.id, ...parsed.data, onboardedAt: new Date() },
    update: { ...parsed.data, onboardedAt: new Date() },
  });
  redirect("/overview");
}
