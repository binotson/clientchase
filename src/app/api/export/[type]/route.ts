import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/server/auth";
import { prisma } from "@/lib/server/db";
import { toCsv } from "@/lib/csv";
import { minorToInput } from "@/lib/money";
import { deriveInvoiceStatus } from "@/lib/invoice-status";
import { todayInZone } from "@/lib/dates";
import { rateLimit } from "@/lib/server/rate-limit";

export const runtime = "nodejs";

const TYPES = ["clients", "proposals", "invoices", "payments"] as const;
type ExportType = (typeof TYPES)[number];

export async function GET(_req: Request, { params }: { params: Promise<{ type: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { type } = await params;
  if (!(TYPES as readonly string[]).includes(type)) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (!rateLimit(`export:${user.id}`, 30, 60_000).ok) return NextResponse.json({ error: "Too many exports, try again shortly." }, { status: 429 });

  const csv = await build(type as ExportType, user.id, todayInZone(user.settings.timeZone));
  const date = todayInZone(user.settings.timeZone);
  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="clientchase-${type}-${date}.csv"`,
      "Cache-Control": "private, no-store",
    },
  });
}

async function build(type: ExportType, userId: string, today: string): Promise<string> {
  switch (type) {
    case "clients": {
      const rows = await prisma.client.findMany({ where: { userId }, orderBy: { createdAt: "asc" } });
      return toCsv(
        ["Name", "Company", "Email", "Phone", "Country", "Address", "Status", "Notes", "Created at (UTC)"],
        rows.map((c) => [c.name, c.company, c.email, c.phone, c.country, c.address, c.status, c.notes, c.createdAt.toISOString()]),
      );
    }
    case "proposals": {
      const rows = await prisma.proposal.findMany({ where: { userId }, orderBy: { createdAt: "asc" }, include: { client: { select: { name: true } } } });
      return toCsv(
        ["Title", "Client", "Status", "Currency", "Amount", "Expires on", "Follow up on", "Description", "Notes", "Created at (UTC)"],
        rows.map((p) => [p.title, p.client.name, p.status, p.currency, minorToInput(Number(p.amountMinor)), p.expiresOn ?? "", p.followUpOn ?? "", p.description, p.notes, p.createdAt.toISOString()]),
      );
    }
    case "invoices": {
      const rows = await prisma.invoice.findMany({ where: { userId }, orderBy: [{ issueDate: "asc" }, { createdAt: "asc" }], include: { client: { select: { name: true } } } });
      return toCsv(
        ["Invoice number", "Client", "Title", "Status", "Currency", "Amount", "Paid", "Balance", "Issue date", "Due date", "Paid date", "Description", "Notes"],
        rows.map((i) => [
          i.number,
          i.client.name,
          i.title,
          deriveInvoiceStatus({ status: i.status, amountPaidMinor: Number(i.amountPaidMinor), balanceMinor: Number(i.balanceMinor), dueDate: i.dueDate, today }),
          i.currency,
          minorToInput(Number(i.amountMinor)),
          minorToInput(Number(i.amountPaidMinor)),
          minorToInput(i.status === "CANCELLED" ? 0 : Number(i.balanceMinor)),
          i.issueDate,
          i.dueDate,
          i.paidDate ?? "",
          i.description,
          i.notes,
        ]),
      );
    }
    case "payments": {
      const rows = await prisma.payment.findMany({
        where: { userId },
        orderBy: [{ paidOn: "asc" }, { createdAt: "asc" }],
        include: { invoice: { select: { number: true, client: { select: { name: true } } } } },
      });
      return toCsv(
        ["Payment date", "Invoice number", "Client", "Currency", "Amount", "Method", "Reference", "Notes", "Recorded at (UTC)"],
        rows.map((p) => [p.paidOn, p.invoice.number, p.invoice.client.name, p.currency, minorToInput(Number(p.amountMinor)), p.method, p.reference, p.notes, p.createdAt.toISOString()]),
      );
    }
  }
}
