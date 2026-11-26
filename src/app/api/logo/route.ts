import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/server/auth";
import { prisma } from "@/lib/server/db";

export const runtime = "nodejs";

/** Serves the signed-in user's own logo only. */
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return new NextResponse(null, { status: 401 });
  const s = await prisma.userSettings.findUnique({ where: { userId: user.id }, select: { logo: true, logoMimeType: true, updatedAt: true } });
  if (!s?.logo || !s.logoMimeType) return new NextResponse(null, { status: 404 });
  return new NextResponse(Buffer.from(s.logo), {
    headers: {
      "Content-Type": s.logoMimeType,
      "Cache-Control": "private, max-age=60",
      "Content-Security-Policy": "default-src 'none'",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
