import { prisma } from "@/lib/server/db";
import { PageHeader } from "@/components/page";
import { requireUser } from "@/lib/server/auth";
import { strParam } from "@/lib/server/queries/common";
import { DEFAULT_TEMPLATES, type TemplateVariable } from "@/lib/templates";
import { formatMoney } from "@/lib/money";
import { formatIsoDate, todayInZone } from "@/lib/dates";
import { TemplateWorkbench } from "./workbench";

export const metadata = { title: "Message templates" };

export default async function TemplatesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const user = await requireUser();
  const sp = await searchParams;
  const invoiceId = strParam(sp.invoiceId);
  const proposalId = strParam(sp.proposalId);
  const clientId = strParam(sp.clientId);
  const df = user.settings.dateFormat;

  // Make sure every default template exists for this user (e.g. new defaults added in an update).
  const existing = await prisma.messageTemplate.findMany({ where: { userId: user.id }, select: { key: true } });
  const missing = DEFAULT_TEMPLATES.filter((d) => !existing.some((e) => e.key === d.key));
  if (missing.length) {
    await prisma.messageTemplate.createMany({ data: missing.map((m) => ({ ...m, userId: user.id })) });
  }

  const [templates, invoices, proposals, clients] = await Promise.all([
    prisma.messageTemplate.findMany({ where: { userId: user.id }, orderBy: { createdAt: "asc" } }),
    prisma.invoice.findMany({
      where: { userId: user.id, status: { not: "CANCELLED" } },
      orderBy: { issueDate: "desc" },
      take: 200,
      include: { client: { select: { name: true } } },
    }),
    prisma.proposal.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, take: 200, include: { client: { select: { name: true } } } }),
    prisma.client.findMany({ where: { userId: user.id, status: { not: "ARCHIVED" } }, orderBy: { name: "asc" }, take: 500, select: { id: true, name: true } }),
  ]);

  const base: Partial<Record<TemplateVariable, string>> = {
    business_name: user.settings.businessName,
    sender_name: user.settings.fullName,
  };

  // Each "context" is a set of variable values the user can preview a template with.
  const contexts = [
    { id: "none", label: "No record — show placeholders", vars: base },
    ...invoices.map((i) => ({
      id: `invoice:${i.id}`,
      label: `Invoice ${i.number} — ${i.client.name}`,
      vars: {
        ...base,
        client_name: i.client.name,
        invoice_number: i.number,
        invoice_title: i.title,
        amount: formatMoney(Number(i.amountMinor), i.currency),
        balance: formatMoney(Number(i.balanceMinor), i.currency),
        due_date: formatIsoDate(i.dueDate, df),
      },
    })),
    ...proposals.map((p) => ({
      id: `proposal:${p.id}`,
      label: `Proposal "${p.title}" — ${p.client.name}`,
      vars: { ...base, client_name: p.client.name, proposal_title: p.title, amount: formatMoney(Number(p.amountMinor), p.currency) },
    })),
    ...clients.map((c) => ({ id: `client:${c.id}`, label: `Client — ${c.name}`, vars: { ...base, client_name: c.name } })),
  ];

  const initialContext = invoiceId ? `invoice:${invoiceId}` : proposalId ? `proposal:${proposalId}` : clientId ? `client:${clientId}` : "none";
  const initialTemplateKey = invoiceId ? "invoice_due" : proposalId ? "proposal_followup_initial" : clientId ? "client_checkin" : undefined;
  const selectedInvoice = invoiceId ? invoices.find((i) => i.id === invoiceId) : undefined;
  const overdueKey = selectedInvoice && selectedInvoice.balanceMinor > 0n && selectedInvoice.status === "SENT" && selectedInvoice.dueDate < todayInZone(user.settings.timeZone) ? "invoice_overdue_first" : undefined;

  return (
    <>
      <PageHeader
        title="Message templates"
        back={{ href: "/follow-ups", label: "Follow-ups" }}
        description="Polite, professional messages you can personalise, copy and send yourself by email or WhatsApp. Nothing is sent automatically."
      />
      <TemplateWorkbench
        templates={templates.map((t) => ({ id: t.id, key: t.key, name: t.name, subject: t.subject, body: t.body }))}
        contexts={contexts}
        initialContext={contexts.some((c) => c.id === initialContext) ? initialContext : "none"}
        initialTemplateKey={overdueKey ?? initialTemplateKey}
      />
    </>
  );
}
