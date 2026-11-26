"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { NativeSelect } from "@/components/ui/native-select";
import { Field, FormMessage, SubmitButton, v } from "@/components/forms";
import { createProposal, updateProposal } from "@/lib/server/actions/proposals";
import { initialActionState } from "@/lib/validation";
import { PROPOSAL_STATUSES, label } from "@/lib/constants";
import { CURRENCIES } from "@/lib/money";

export type ProposalFormValues = {
  id?: string;
  title: string;
  clientId: string;
  description: string;
  amount: string;
  currency: string;
  status: string;
  expiresOn: string;
  followUpOn: string;
  notes: string;
};

export function ProposalForm({
  proposal,
  clients,
  cancelHref,
}: {
  proposal: ProposalFormValues;
  clients: { id: string; name: string; company: string }[];
  cancelHref: string;
}) {
  const [state, action] = useActionState(proposal.id ? updateProposal : createProposal, initialActionState);
  const d = proposal;

  return (
    <form action={action} noValidate>
      {d.id ? <input type="hidden" name="id" value={d.id} /> : null}
      <Card>
        <CardContent className="grid gap-5 sm:grid-cols-2">
          <Field label="Proposal title" name="title" state={state} required className="sm:col-span-2">
            {(p) => <Input {...p} defaultValue={v(state, "title", d.title)} placeholder="e.g. Website redesign" />}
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
          <Field label="Status" name="status" state={state} required>
            {(p) => (
              <NativeSelect {...p} defaultValue={v(state, "status", d.status)}>
                {PROPOSAL_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {label(s)}
                  </option>
                ))}
              </NativeSelect>
            )}
          </Field>
          <Field label="Amount" name="amount" state={state} required>
            {(p) => <Input {...p} inputMode="decimal" defaultValue={v(state, "amount", d.amount)} placeholder="0.00" />}
          </Field>
          <Field label="Currency" name="currency" state={state} required>
            {(p) => (
              <NativeSelect {...p} defaultValue={v(state, "currency", d.currency)}>
                {CURRENCIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </NativeSelect>
            )}
          </Field>
          <Field label="Expiration date" name="expiresOn" state={state}>
            {(p) => <Input {...p} type="date" defaultValue={v(state, "expiresOn", d.expiresOn)} />}
          </Field>
          <Field label="Follow-up date" name="followUpOn" state={state} hint="Creates a reminder in Follow-ups (9:00 your time).">
            {(p) => <Input {...p} type="date" defaultValue={v(state, "followUpOn", d.followUpOn)} />}
          </Field>
          <Field label="Description" name="description" state={state} className="sm:col-span-2">
            {(p) => <Textarea {...p} rows={4} defaultValue={v(state, "description", d.description)} placeholder="Scope, deliverables, timeline…" />}
          </Field>
          <Field label="Notes" name="notes" state={state} className="sm:col-span-2" hint="Private notes.">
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
          <SubmitButton pendingLabel="Saving…">{d.id ? "Save changes" : "Create proposal"}</SubmitButton>
        </CardFooter>
      </Card>
    </form>
  );
}
