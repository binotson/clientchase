"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { NativeSelect } from "@/components/ui/native-select";
import { Field, FormMessage, SubmitButton, v } from "@/components/forms";
import { createInvoice, updateInvoice } from "@/lib/server/actions/invoices";
import { initialActionState } from "@/lib/validation";
import { CURRENCIES } from "@/lib/money";

export type InvoiceFormValues = {
  id?: string;
  number: string;
  clientId: string;
  title: string;
  description: string;
  amount: string;
  currency: string;
  status: string;
  issueDate: string;
  dueDate: string;
  notes: string;
  hasPayments?: boolean;
};

export function InvoiceForm({
  invoice,
  clients,
  cancelHref,
}: {
  invoice: InvoiceFormValues;
  clients: { id: string; name: string; company: string }[];
  cancelHref: string;
}) {
  const [state, action] = useActionState(invoice.id ? updateInvoice : createInvoice, initialActionState);
  const d = invoice;
  const statusOptions = d.hasPayments
    ? [{ value: "SENT", label: "Issued / sent" }]
    : [
        { value: "DRAFT", label: "Draft (not yet sent)" },
        { value: "SENT", label: "Issued / sent" },
        ...(d.id ? [{ value: "CANCELLED", label: "Cancelled" }] : []),
      ];

  return (
    <form action={action} noValidate>
      {d.id ? <input type="hidden" name="id" value={d.id} /> : null}
      <Card>
        <CardContent className="grid gap-5 sm:grid-cols-2">
          <Field label="Invoice number" name="number" state={state} required hint="Must be unique across your invoices.">
            {(p) => <Input {...p} defaultValue={v(state, "number", d.number)} />}
          </Field>
          <Field label="Client" name="clientId" state={state} required>
            {(p) => (
              <NativeSelect {...p} defaultValue={v(state, "clientId", d.clientId)}>
                <option value="">Select a client</option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                    {c.company ? ` — ${c.company}` : ""}
                  </option>
                ))}
              </NativeSelect>
            )}
          </Field>
          <Field label="Invoice title" name="title" state={state} required className="sm:col-span-2">
            {(p) => <Input {...p} defaultValue={v(state, "title", d.title)} placeholder="e.g. Brand identity – milestone 1" />}
          </Field>
          <Field label="Amount" name="amount" state={state} required>
            {(p) => <Input {...p} inputMode="decimal" defaultValue={v(state, "amount", d.amount)} placeholder="0.00" />}
          </Field>
          <Field label="Currency" name="currency" state={state} required hint={d.hasPayments ? "Locked because payments exist." : undefined}>
            {(p) => (
              <NativeSelect {...p} defaultValue={v(state, "currency", d.currency)}>
                {CURRENCIES.filter((c) => !d.hasPayments || c === d.currency).map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </NativeSelect>
            )}
          </Field>
          <Field label="Issue date" name="issueDate" state={state} required>
            {(p) => <Input {...p} type="date" defaultValue={v(state, "issueDate", d.issueDate)} />}
          </Field>
          <Field label="Due date" name="dueDate" state={state} required>
            {(p) => <Input {...p} type="date" defaultValue={v(state, "dueDate", d.dueDate)} />}
          </Field>
          <Field
            label="Status"
            name="status"
            state={state}
            required
            hint="Paid, partially paid and overdue are calculated automatically from payments and the due date."
            className="sm:col-span-2"
          >
            {(p) => (
              <NativeSelect {...p} defaultValue={v(state, "status", d.status)}>
                {statusOptions.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </NativeSelect>
            )}
          </Field>
          <Field label="Description" name="description" state={state} className="sm:col-span-2" hint="Shown on the PDF.">
            {(p) => <Textarea {...p} rows={4} defaultValue={v(state, "description", d.description)} placeholder="Work completed, line items, deliverables…" />}
          </Field>
          <Field label="Notes" name="notes" state={state} className="sm:col-span-2" hint="Shown on the PDF below the totals (e.g. thank-you note or terms).">
            {(p) => <Textarea {...p} rows={3} defaultValue={v(state, "notes", d.notes)} />}
          </Field>
          <div className="sm:col-span-2">
            <FormMessage state={state} />
          </div>
        </CardContent>
        <CardFooter className="justify-end gap-2">
          <Button asChild variant="outline">
            <Link href={cancelHref}>Cancel</Link>
          </Button>
          <SubmitButton pendingLabel="Saving…">{d.id ? "Save changes" : "Create invoice"}</SubmitButton>
        </CardFooter>
      </Card>
    </form>
  );
}
