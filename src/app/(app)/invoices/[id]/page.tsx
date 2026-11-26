import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { Ban, BellPlus, Download, MessageSquareText, Pencil, Send, Trash2, Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/page";
import { StatusBadge } from "@/components/status-badge";
import { Money } from "@/components/money";
import { ConfirmAction } from "@/components/confirm-action";
import { ActionButton } from "@/components/inline-action";
import { Flash } from "@/components/flash";
import { requireUser } from "@/lib/server/auth";
import { getInvoice } from "@/lib/server/queries/invoices";
import { deleteInvoice, deletePayment, setInvoiceStatus } from "@/lib/server/actions/invoices";
import { formatInstantDateTime, formatIsoDate, relativeDay, todayInZone } from "@/lib/dates";
import { label } from "@/lib/constants";
import { RecordPaymentDialog } from "./payment-form";

export const metadata = { title: "Invoice" };

export default async function InvoicePage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  const inv = await getInvoice(user, id);
  if (!inv) notFound();
  const { timeZone: tz, dateFormat: df } = user.settings;
  const today = todayInZone(tz);
  const paidPct = inv.amountMinor > 0 ? Math.min(100, Math.round((inv.amountPaidMinor / inv.amountMinor) * 100)) : 0;
  const hasPayments = inv.payments.length > 0;

  return (
    <>
      <Suspense>
        <Flash />
      </Suspense>
      <PageHeader
        back={{ href: "/invoices", label: "Invoices" }}
        title={
          <span className="flex flex-wrap items-center gap-3">
            Invoice {inv.number} <StatusBadge status={inv.derivedStatus} />
          </span>
        }
        description={
          <>
            {inv.title} ·{" "}
            <Link href={`/clients/${inv.client.id}`} className="font-medium text-foreground hover:underline">
              {inv.client.name}
            </Link>
          </>
        }
        actions={
          <>
            <Button asChild variant="outline" size="sm">
              <a href={`/api/invoices/${inv.id}/pdf`} download>
                <Download /> PDF
              </a>
            </Button>
            <Button asChild variant="outline" size="sm">
              <Link href={`/invoices/${inv.id}/edit`}>
                <Pencil /> Edit
              </Link>
            </Button>
            {!hasPayments ? (
              <ConfirmAction
                action={deleteInvoice}
                fields={{ id: inv.id }}
                title={`Delete invoice ${inv.number}?`}
                description="This permanently removes the invoice. Consider cancelling instead if it was already sent to the client."
                trigger={
                  <Button variant="outline" size="sm" className="text-destructive hover:text-destructive">
                    <Trash2 /> Delete
                  </Button>
                }
              />
            ) : null}
          </>
        }
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card>
            <CardContent className="grid grid-cols-1 gap-5 sm:grid-cols-3">
              <div>
                <p className="text-sm text-muted-foreground">Invoice total</p>
                <Money minor={inv.amountMinor} currency={inv.currency} className="text-xl font-semibold" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Paid</p>
                <Money minor={inv.amountPaidMinor} currency={inv.currency} className="text-xl font-semibold text-success" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Outstanding balance</p>
                <Money
                  minor={inv.status === "CANCELLED" ? 0 : inv.balanceMinor}
                  currency={inv.currency}
                  className={inv.derivedStatus === "OVERDUE" ? "text-xl font-semibold text-destructive" : "text-xl font-semibold"}
                />
              </div>
              <div className="sm:col-span-3">
                <div className="h-2 overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuenow={paidPct} aria-valuemin={0} aria-valuemax={100} aria-label="Amount paid">
                  <div className="h-full rounded-full bg-success transition-all" style={{ width: `${paidPct}%` }} />
                </div>
                <p className="mt-1.5 text-xs text-muted-foreground">{paidPct}% paid</p>
              </div>
            </CardContent>
          </Card>

          <Card className="overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b px-5 py-3">
              <h2 className="text-sm font-semibold">
                Payments <span className="ml-1 font-normal text-muted-foreground">{inv.payments.length}</span>
              </h2>
              {inv.status !== "CANCELLED" && inv.balanceMinor > 0 ? (
                <RecordPaymentDialog invoiceId={inv.id} balanceMinor={inv.balanceMinor} currency={inv.currency} today={today} />
              ) : null}
            </div>
            {inv.payments.length === 0 ? (
              <p className="px-5 py-6 text-center text-sm text-muted-foreground">
                {inv.status === "CANCELLED" ? "This invoice is cancelled." : "No payments recorded yet. Record partial or full payments as they arrive."}
              </p>
            ) : (
              <ul className="divide-y">
                {inv.payments.map((p) => (
                  <li key={p.id} className="flex items-center justify-between gap-3 px-5 py-3 text-sm">
                    <div className="min-w-0">
                      <p className="font-medium">
                        <Money minor={p.amountMinor} currency={p.currency} /> <span className="font-normal text-muted-foreground">via {label(p.method)}</span>
                      </p>
                      <p className="truncate text-xs text-muted-foreground">
                        {formatIsoDate(p.paidOn, df)}
                        {p.reference ? ` · Ref ${p.reference}` : ""}
                        {p.notes ? ` · ${p.notes}` : ""}
                      </p>
                    </div>
                    <ConfirmAction
                      action={deletePayment}
                      fields={{ id: p.id }}
                      title="Delete this payment?"
                      description="Use this only to correct a mistake. The invoice balance will be restored."
                      trigger={
                        <Button variant="ghost" size="icon" aria-label="Delete payment" className="text-muted-foreground hover:text-destructive">
                          <Trash2 />
                        </Button>
                      }
                    />
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Description</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm whitespace-pre-line text-muted-foreground">{inv.description || "No description."}</p>
              {inv.notes ? (
                <div>
                  <p className="text-sm font-medium">Notes</p>
                  <p className="text-sm whitespace-pre-line text-muted-foreground">{inv.notes}</p>
                </div>
              ) : null}
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardContent className="space-y-4 text-sm">
              <dl className="grid grid-cols-2 gap-3">
                <div>
                  <dt className="text-muted-foreground">Issued</dt>
                  <dd className="font-medium">{formatIsoDate(inv.issueDate, df)}</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Due</dt>
                  <dd className="font-medium">
                    {formatIsoDate(inv.dueDate, df)}
                    {inv.balanceMinor > 0 && inv.status === "SENT" ? (
                      <span className={inv.derivedStatus === "OVERDUE" ? "block text-xs font-normal text-destructive" : "block text-xs font-normal text-muted-foreground"}>
                        {relativeDay(inv.dueDate, today)}
                      </span>
                    ) : null}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Paid on</dt>
                  <dd className="font-medium">{formatIsoDate(inv.paidDate, df)}</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Currency</dt>
                  <dd className="font-medium">{inv.currency}</dd>
                </div>
              </dl>
              <div className={hasPayments && inv.status === "SENT" ? "hidden" : "flex flex-col gap-2 border-t pt-4"}>
                {inv.status === "DRAFT" ? (
                  <ActionButton action={setInvoiceStatus} fields={{ id: inv.id, status: "SENT" }} variant="default" className="[&_button]:w-full">
                    <Send /> Mark as sent
                  </ActionButton>
                ) : null}
                {inv.status === "SENT" && !hasPayments ? (
                  <ActionButton action={setInvoiceStatus} fields={{ id: inv.id, status: "DRAFT" }} className="[&_button]:w-full">
                    <Undo2 /> Revert to draft
                  </ActionButton>
                ) : null}
                {inv.status === "CANCELLED" ? (
                  <ActionButton action={setInvoiceStatus} fields={{ id: inv.id, status: "SENT" }} className="[&_button]:w-full">
                    <Undo2 /> Restore invoice
                  </ActionButton>
                ) : !hasPayments ? (
                  <ConfirmAction
                    action={setInvoiceStatus}
                    fields={{ id: inv.id, status: "CANCELLED" }}
                    title="Cancel this invoice?"
                    description="Cancelled invoices are excluded from outstanding balances and reports. You can restore it later."
                    confirmLabel="Cancel invoice"
                    trigger={
                      <Button variant="outline" size="sm" className="w-full">
                        <Ban /> Cancel invoice
                      </Button>
                    }
                  />
                ) : null}
              </div>
            </CardContent>
          </Card>

          {inv.balanceMinor > 0 && inv.status === "SENT" ? (
            <div className="grid gap-2">
              <Button asChild variant="secondary">
                <Link href={`/follow-ups/new?clientId=${inv.client.id}&invoiceId=${inv.id}&category=INVOICE`}>
                  <BellPlus /> Schedule payment follow-up
                </Link>
              </Button>
              <Button asChild variant="secondary">
                <Link href={`/follow-ups/templates?invoiceId=${inv.id}`}>
                  <MessageSquareText /> Write a payment reminder
                </Link>
              </Button>
            </div>
          ) : null}

          {inv.followUps.length > 0 ? (
            <Card>
              <CardHeader>
                <CardTitle className="text-sm">Follow-ups</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 pt-3">
                {inv.followUps.map((f) => (
                  <div key={f.id} className="flex items-center justify-between gap-2 text-sm">
                    <div className="min-w-0">
                      <p className="truncate font-medium">{f.title}</p>
                      <p className="text-xs text-muted-foreground">{formatInstantDateTime(f.dueAt, tz, df)}</p>
                    </div>
                    <StatusBadge status={f.status} />
                  </div>
                ))}
              </CardContent>
            </Card>
          ) : null}
        </div>
      </div>
    </>
  );
}
