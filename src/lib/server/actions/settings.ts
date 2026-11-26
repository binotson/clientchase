"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/server/db";
import { requireUserForAction } from "@/lib/server/auth";
import { formToObject, preferencesSchema, profileSchema, validationFailure, type ActionState } from "@/lib/validation";
import { detectImageType, MAX_LOGO_BYTES } from "@/lib/server/uploads";

export async function updateProfile(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireUserForAction();
  const values = formToObject(formData);
  const parsed = profileSchema.safeParse(values);
  if (!parsed.success) return validationFailure(parsed.error, values);
  await prisma.userSettings.update({ where: { userId: user.id }, data: parsed.data });
  revalidatePath("/", "layout");
  return { ok: true, message: "Profile saved." };
}

export async function updatePreferences(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireUserForAction();
  const values = formToObject(formData);
  const parsed = preferencesSchema.safeParse(values);
  if (!parsed.success) return validationFailure(parsed.error, values);
  await prisma.userSettings.update({ where: { userId: user.id }, data: parsed.data });
  revalidatePath("/", "layout");
  return { ok: true, message: "Preferences saved." };
}

export async function saveThemePreference(theme: string): Promise<void> {
  const user = await requireUserForAction();
  if (!["light", "dark", "system"].includes(theme)) return;
  await prisma.userSettings.update({ where: { userId: user.id }, data: { theme } });
}

export async function uploadLogo(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireUserForAction();
  const file = formData.get("logo");
  if (!(file instanceof File) || file.size === 0) return { ok: false, message: "Choose an image to upload." };
  if (file.size > MAX_LOGO_BYTES) return { ok: false, message: "Logo must be 512 KB or smaller." };
  const bytes = new Uint8Array(await file.arrayBuffer());
  // Trust the file's actual bytes, not its name or the browser-reported type.
  const mime = detectImageType(bytes);
  if (!mime) return { ok: false, message: "Logo must be a PNG or JPEG image." };
  await prisma.userSettings.update({ where: { userId: user.id }, data: { logo: bytes, logoMimeType: mime } });
  revalidatePath("/settings");
  return { ok: true, message: "Logo uploaded. It will appear on your invoice PDFs." };
}

export async function removeLogo(): Promise<ActionState> {
  const user = await requireUserForAction();
  await prisma.userSettings.update({ where: { userId: user.id }, data: { logo: null, logoMimeType: null } });
  revalidatePath("/settings");
  return { ok: true, message: "Logo removed." };
}
