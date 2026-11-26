"use client";

import Link from "next/link";
import { useActionState, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { NativeSelect } from "@/components/ui/native-select";
import { Field, FormMessage, SubmitButton, v } from "@/components/forms";
import { createFollowUp, updateFollowUp } from "@/lib/server/actions/followups";
import { initialActionState } from "@/lib/validation";
import { FOLLOWUP_CATEGORIES, FOLLOWUP_PRIORITIES, label } from "@/lib/constants";

export type FollowUpFormValues = {
  id?: string;
  title: string;
  description: string;
  category: string;
  priority: string;
  clientId: string;
  proposalId: string;
  invoiceId: string;
  dueDate: string;
  dueTime: string;
};

type Opt = { id: string; clientId: string; label: string };

export function FollowUpForm({
  followUp,
  clients,
  proposals,
  invoices,
  timeZone,
}: {
  followUp: FollowUpFormValues;
  clients: { id: string; name: string }[];
  proposals: Opt[];
  invoices: Opt[];
  timeZone: string;
}) {
  const [state, action] = useActionState(followUp.id ? updateFollowUp : createFollowUp, initialActionState);
  const d = followUp;
  const [category, setCategory] = useState(v(state, "category", d.category));
  const [clientId, setClientId] = useState(v(state, "clientId", d.clientId));

  const proposalOpts = useMemo(() => proposals.filter((p) => !clientId || p.clientId === clientId), [proposals, clientId]);
  const invoiceOpts = useMemo(() => invoices.filter((i) => !clientId || i.clientId === clientId), [invoices, clientId]);

  return (
    <form action={action} noValidate>
      {d.id ? <input type="hidden" name="id" value={d.id} /> : null}
      <Card>
        <CardContent className="grid gap-5 sm:grid-cols-2">
          <Field label="Title" name="title" state={state} required className="sm:col-span-2">
            {(p) => <Input {...p} defaultValue={v(state, "title", d.title)} placeholder="e.g. Call Ada about the website proposal" />}
          </Field>
          <Field label="Category" name="category" state={state} required>
            {(p) => (
              <NativeSelect {...p} value={category} onChange={(e) => setCategory(e.target.value)}>
                {FOLLOWUP_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {label(c)}
                  </option>
                ))}
              </NativeSelect>
            )}
          </Field>
          <Field label="Priority" name="priority" state={state} required>
            {(p) => (
              <NativeSelect {...p} defaultValue={v(state, "priority", d.priority)}>
                {FOLLOWUP_PRIORITIES.map((c) => (
                  <option key={c} value={c}>
                    {label(c)}
                  </option>
                ))}
              </NativeSelect>
            )}
          </Field>
          <Field label="Client" name="clientId" state={state}>
            {(p) => (
              <NativeSelect {...p} value={clientId} onChange={(e) => setClientId(e.target.value)}>
                <option value="">No client</option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </NativeSelect>
            )}
          </Field>
          {category === "PROPOSAL" ? (
            <Field label="Related proposal" name="proposalId" state={state}>
              {(p) => (
                <NativeSelect {...p} defaultValue={v(state, "proposalId", d.proposalId)} key={`p-${clientId}`}>
                  <option value="">None</option>
                  {proposalOpts.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.label}
                    </option>
                  ))}
                </NativeSelect>
              )}
            </Field>
          ) : category === "INVOICE" ? (
            <Field label="Related invoice" name="invoiceId" state={state}>
              {(p) => (
                <NativeSelect {...p} defaultValue={v(state, "invoiceId", d.invoiceId)} key={`i-${clientId}`}>
                  <option value="">None</option>
                  {invoiceOpts.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.label}
                    </option>
                  ))}
                </NativeSelect>
              )}
            </Field>
          ) : (
            <div className="hidden sm:block" />
          )}
          <Field label="Due date" name="dueDate" state={state} required>
            {(p) => <Input {...p} type="date" defaultValue={v(state, "dueDate", d.dueDate)} />}
          </Field>
          <Field label="Time" name="dueTime" state={state} required hint={`Your time zone: ${timeZone.replace(/_/g, " ")}`}>
            {(p) => <Input {...p} type="time" defaultValue={v(state, "dueTime", d.dueTime)} />}
          </Field>
          <Field label="Description" name="description" state={state} className="sm:col-span-2">
            {(p) => <Textarea {...p} rows={3} defaultValue={v(state, "description", d.description)} placeholder="What do you need to do or say?" />}
          </Field>
          <div className="sm:col-span-2">
            <FormMessage state={state} />
          </div>
        </CardContent>
        <CardFooter className="justify-end gap-2">
          <Button asChild variant="outline">
            <Link href="/follow-ups">Cancel</Link>
          </Button>
          <SubmitButton pendingLabel="Saving…">{d.id ? "Save changes" : "Schedule follow-up"}</SubmitButton>
        </CardFooter>
      </Card>
    </form>
  );
}
