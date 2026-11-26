import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/server/auth";
import { prisma } from "@/lib/server/db";
import { getInvoice } from "@/lib/server/queries/invoices";
import { renderInvoicePdf } from "@/lib/server/invoice-pdf";

export const runtime = "nodejs";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;

  const inv = await getInvoice(user, id);
  if (!inv) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const settings = await prisma.userSettings.findUnique({ where: { userId: user.id } });

  const pdf = await renderInvoicePdf({
    business: {
      name: settings?.businessName ?? "",
      ownerName: settings?.fullName ?? "",
      email: user.email,
      phone: settings?.phone ?? "",
      address: settings?.businessAddress ?? "",
      country: settings?.country ?? "",
      paymentInstructions: settings?.paymentInstructions ?? "",
      logo: settings?.logo && settings.logoMimeType ? { bytes: new Uint8Array(settings.logo), mime: settings.logoMimeType } : null,
    },
    client: {
      name: inv.client.name,
      company: inv.client.company,
      email: inv.client.email,
      phone: inv.client.phone,
      address: inv.client.address,
      country: inv.client.country,
    },
    invoice: {
      number: inv.number,
      title: inv.title,
      description: inv.description,
      notes: inv.notes,
      currency: inv.currency,
      issueDate: inv.issueDate,
      dueDate: inv.dueDate,
      amountMinor: inv.amountMinor,
      amountPaidMinor: inv.amountPaidMinor,
      balanceMinor: inv.balanceMinor,
      status: inv.derivedStatus,
    },
    payments: inv.payments.map((p) => ({ paidOn: p.paidOn, amountMinor: p.amountMinor, method: p.method, reference: p.reference })),
    dateFormat: user.settings.dateFormat,
  });

  const filename = `invoice-${inv.number.replace(/[^A-Za-z0-9_-]/g, "_")}.pdf`;
  return new NextResponse(Buffer.from(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
