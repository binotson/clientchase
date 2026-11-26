import "server-only";
import { prisma } from "./db";
import { DEFAULT_TEMPLATES } from "@/lib/templates";

/** Create (or fetch) the local user row for a verified Firebase identity. New users start empty. */
export async function upsertUserFromFirebase(firebaseUid: string, email: string, displayName?: string | null) {
  const existing = await prisma.user.findUnique({ where: { firebaseUid } });
  if (existing) {
    if (email && existing.email !== email) {
      await prisma.user.update({ where: { id: existing.id }, data: { email } });
    }
    return existing;
  }
  return prisma.user.create({
    data: {
      firebaseUid,
      email,
      settings: { create: { fullName: displayName ?? "" } },
      templates: { create: DEFAULT_TEMPLATES.map((t) => ({ key: t.key, name: t.name, subject: t.subject, body: t.body })) },
    },
  });
}
