import { notFound } from "next/navigation";
import { PageHeader } from "@/components/page";
import { requireUser } from "@/lib/server/auth";
import { clientOptions } from "@/lib/server/queries/clients";
import { getFollowUp, linkOptions } from "@/lib/server/queries/followups";
import { isoDateInZone, timeInZone } from "@/lib/dates";
import { FollowUpForm } from "../../followup-form";

export const metadata = { title: "Edit follow-up" };

export default async function EditFollowUpPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  const f = await getFollowUp(user, id);
  if (!f) notFound();
  const [clients, links] = await Promise.all([clientOptions(user, f.clientId), linkOptions(user)]);
  const tz = user.settings.timeZone;

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Edit follow-up" back={{ href: "/follow-ups", label: "Follow-ups" }} />
      <FollowUpForm
        timeZone={tz}
        clients={clients}
        proposals={links.proposals.map((p) => ({ id: p.id, clientId: p.clientId, label: `${p.title} — ${p.client.name}` }))}
        invoices={links.invoices.map((i) => ({ id: i.id, clientId: i.clientId, label: `${i.number} · ${i.title} — ${i.client.name}` }))}
        followUp={{
          id: f.id,
          title: f.title,
          description: f.description,
          category: f.category,
          priority: f.priority,
          clientId: f.clientId ?? "",
          proposalId: f.proposalId ?? "",
          invoiceId: f.invoiceId ?? "",
          dueDate: isoDateInZone(f.dueAt, tz),
          dueTime: timeInZone(f.dueAt, tz),
        }}
      />
    </div>
  );
}
