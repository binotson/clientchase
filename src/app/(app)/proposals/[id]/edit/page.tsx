import { notFound } from "next/navigation";
import { PageHeader } from "@/components/page";
import { requireUser } from "@/lib/server/auth";
import { getProposal } from "@/lib/server/queries/proposals";
import { clientOptions } from "@/lib/server/queries/clients";
import { minorToInput } from "@/lib/money";
import { ProposalForm } from "../../proposal-form";

export const metadata = { title: "Edit proposal" };

export default async function EditProposalPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  const p = await getProposal(user, id);
  if (!p) notFound();
  const clients = await clientOptions(user, p.clientId);

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Edit proposal" back={{ href: `/proposals/${p.id}`, label: p.title }} />
      <ProposalForm
        clients={clients}
        cancelHref={`/proposals/${p.id}`}
        proposal={{
          id: p.id,
          title: p.title,
          clientId: p.clientId,
          description: p.description,
          amount: minorToInput(p.amountMinor),
          currency: p.currency,
          status: p.status,
          expiresOn: p.expiresOn ?? "",
          followUpOn: p.followUpOn ?? "",
          notes: p.notes,
        }}
      />
    </div>
  );
}
