import Link from "next/link";
import { Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState, PageHeader } from "@/components/page";
import { requireUser } from "@/lib/server/auth";
import { prisma } from "@/lib/server/db";
import { clientOptions } from "@/lib/server/queries/clients";
import { strParam } from "@/lib/server/queries/common";
import { suggestInvoiceNumber } from "@/lib/server/queries/invoices";
import { addDaysIso, todayInZone } from "@/lib/dates";
import { minorToInput } from "@/lib/money";
import { InvoiceForm } from "../invoice-form";

export const metadata = { title: "New invoice" };

export default async function NewInvoicePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const user = await requireUser();
  const sp = await searchParams;
  const [clients, number] = await Promise.all([clientOptions(user), suggestInvoiceNumber(user)]);
  const clientId = strParam(sp.clientId);
  const fromProposal = strParam(sp.fromProposal);
  const proposal = fromProposal ? await prisma.proposal.findFirst({ where: { id: fromProposal, userId: user.id } }) : null;
  const today = todayInZone(user.settings.timeZone);

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="New invoice" back={{ href: "/invoices", label: "Invoices" }} />
      {clients.length === 0 ? (
        <Card>
          <EmptyState
            icon={Users}
            title="Add a client first"
            description="Invoices are issued to a client. Add your first client, then create an invoice."
            action={
              <Button asChild>
                <Link href="/clients/new">Add client</Link>
              </Button>
            }
          />
        </Card>
      ) : (
        <InvoiceForm
          clients={clients}
          cancelHref="/invoices"
          invoice={{
            number,
            clientId: proposal?.clientId ?? (clients.some((c) => c.id === clientId) ? clientId : ""),
            title: proposal?.title ?? "",
            description: proposal?.description ?? "",
            amount: proposal ? minorToInput(Number(proposal.amountMinor)) : "",
            currency: proposal?.currency ?? user.settings.currency,
            status: "SENT",
            issueDate: today,
            dueDate: addDaysIso(today, 14),
            notes: "",
          }}
        />
      )}
    </div>
  );
}
