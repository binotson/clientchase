import { PageHeader } from "@/components/page";
import { requireUser } from "@/lib/server/auth";
import { clientOptions } from "@/lib/server/queries/clients";
import { linkOptions } from "@/lib/server/queries/followups";
import { strParam } from "@/lib/server/queries/common";
import { FOLLOWUP_CATEGORIES } from "@/lib/constants";
import { addDaysIso, todayInZone } from "@/lib/dates";
import { FollowUpForm } from "../followup-form";

export const metadata = { title: "Schedule follow-up" };

export default async function NewFollowUpPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const user = await requireUser();
  const sp = await searchParams;
  const [clients, links] = await Promise.all([clientOptions(user), linkOptions(user)]);
  const category = strParam(sp.category);
  const proposalId = strParam(sp.proposalId);
  const invoiceId = strParam(sp.invoiceId);
  const proposal = links.proposals.find((p) => p.id === proposalId);
  const invoice = links.invoices.find((i) => i.id === invoiceId);
  const clientId = strParam(sp.clientId);

  const title = invoice
    ? `Chase payment for invoice ${invoice.number}`
    : proposal
      ? `Follow up on proposal: ${proposal.title}`
      : "";

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Schedule follow-up" back={{ href: "/follow-ups", label: "Follow-ups" }} />
      <FollowUpForm
        timeZone={user.settings.timeZone}
        clients={clients}
        proposals={links.proposals.map((p) => ({ id: p.id, clientId: p.clientId, label: `${p.title} — ${p.client.name}` }))}
        invoices={links.invoices.map((i) => ({ id: i.id, clientId: i.clientId, label: `${i.number} · ${i.title} — ${i.client.name}` }))}
        followUp={{
          title,
          description: "",
          category: (FOLLOWUP_CATEGORIES as readonly string[]).includes(category) ? category : "GENERAL",
          priority: invoice ? "HIGH" : "MEDIUM",
          clientId: invoice?.clientId ?? proposal?.clientId ?? (clients.some((c) => c.id === clientId) ? clientId : ""),
          proposalId: proposal?.id ?? "",
          invoiceId: invoice?.id ?? "",
          dueDate: addDaysIso(todayInZone(user.settings.timeZone), 1),
          dueTime: "09:00",
        }}
      />
    </div>
  );
}
