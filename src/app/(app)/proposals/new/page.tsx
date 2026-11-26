import Link from "next/link";
import { Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState, PageHeader } from "@/components/page";
import { requireUser } from "@/lib/server/auth";
import { clientOptions } from "@/lib/server/queries/clients";
import { strParam } from "@/lib/server/queries/common";
import { ProposalForm } from "../proposal-form";

export const metadata = { title: "New proposal" };

export default async function NewProposalPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const user = await requireUser();
  const sp = await searchParams;
  const clients = await clientOptions(user);
  const clientId = strParam(sp.clientId);

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="New proposal" back={{ href: "/proposals", label: "Proposals" }} />
      {clients.length === 0 ? (
        <Card>
          <EmptyState
            icon={Users}
            title="Add a client first"
            description="Proposals belong to a client. Add your first client, then come back to create a proposal."
            action={
              <Button asChild>
                <Link href="/clients/new">Add client</Link>
              </Button>
            }
          />
        </Card>
      ) : (
        <ProposalForm
          clients={clients}
          cancelHref="/proposals"
          proposal={{
            title: "",
            clientId: clients.some((c) => c.id === clientId) ? clientId : "",
            description: "",
            amount: "",
            currency: user.settings.currency,
            status: "DRAFT",
            expiresOn: "",
            followUpOn: "",
            notes: "",
          }}
        />
      )}
    </div>
  );
}
