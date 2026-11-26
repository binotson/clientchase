import { notFound } from "next/navigation";
import { PageHeader } from "@/components/page";
import { requireUser } from "@/lib/server/auth";
import { getInvoice } from "@/lib/server/queries/invoices";
import { clientOptions } from "@/lib/server/queries/clients";
import { minorToInput } from "@/lib/money";
import { InvoiceForm } from "../../invoice-form";

export const metadata = { title: "Edit invoice" };

export default async function EditInvoicePage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  const inv = await getInvoice(user, id);
  if (!inv) notFound();
  const clients = await clientOptions(user, inv.clientId);

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title={`Edit invoice ${inv.number}`} back={{ href: `/invoices/${inv.id}`, label: inv.number }} />
      <InvoiceForm
        clients={clients}
        cancelHref={`/invoices/${inv.id}`}
        invoice={{
          id: inv.id,
          number: inv.number,
          clientId: inv.clientId,
          title: inv.title,
          description: inv.description,
          amount: minorToInput(inv.amountMinor),
          currency: inv.currency,
          status: inv.status,
          issueDate: inv.issueDate,
          dueDate: inv.dueDate,
          notes: inv.notes,
          hasPayments: inv.payments.length > 0,
        }}
      />
    </div>
  );
}
