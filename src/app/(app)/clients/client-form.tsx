"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { NativeSelect } from "@/components/ui/native-select";
import { Field, FormMessage, SubmitButton, v } from "@/components/forms";
import { createClient, updateClient } from "@/lib/server/actions/clients";
import { initialActionState } from "@/lib/validation";
import { CLIENT_STATUSES, COUNTRIES, label } from "@/lib/constants";

export type ClientFormValues = {
  id?: string;
  name: string;
  company: string;
  email: string;
  phone: string;
  country: string;
  address: string;
  notes: string;
  status: string;
};

export function ClientForm({ client, cancelHref }: { client?: ClientFormValues; cancelHref: string }) {
  const [state, action] = useActionState(client?.id ? updateClient : createClient, initialActionState);
  const d = client ?? { name: "", company: "", email: "", phone: "", country: "", address: "", notes: "", status: "ACTIVE" };

  return (
    <form action={action} noValidate>
      {client?.id ? <input type="hidden" name="id" value={client.id} /> : null}
      <Card>
        <CardContent className="grid gap-5 sm:grid-cols-2">
          <Field label="Client name" name="name" state={state} required>
            {(p) => <Input {...p} defaultValue={v(state, "name", d.name)} autoFocus={!client} />}
          </Field>
          <Field label="Company" name="company" state={state}>
            {(p) => <Input {...p} defaultValue={v(state, "company", d.company)} />}
          </Field>
          <Field label="Email" name="email" state={state}>
            {(p) => <Input {...p} type="email" defaultValue={v(state, "email", d.email)} />}
          </Field>
          <Field label="Phone" name="phone" state={state}>
            {(p) => <Input {...p} type="tel" defaultValue={v(state, "phone", d.phone)} />}
          </Field>
          <Field label="Country" name="country" state={state}>
            {(p) => (
              <NativeSelect {...p} defaultValue={v(state, "country", d.country)}>
                <option value="">—</option>
                {COUNTRIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
                {d.country && !COUNTRIES.includes(d.country) ? <option value={d.country}>{d.country}</option> : null}
              </NativeSelect>
            )}
          </Field>
          <Field label="Status" name="status" state={state} required>
            {(p) => (
              <NativeSelect {...p} defaultValue={v(state, "status", d.status)}>
                {CLIENT_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {label(s)}
                  </option>
                ))}
              </NativeSelect>
            )}
          </Field>
          <Field label="Address" name="address" state={state} className="sm:col-span-2">
            {(p) => <Textarea {...p} rows={2} defaultValue={v(state, "address", d.address)} />}
          </Field>
          <Field label="Notes" name="notes" state={state} className="sm:col-span-2" hint="Private notes — only you can see these.">
            {(p) => <Textarea {...p} rows={4} defaultValue={v(state, "notes", d.notes)} />}
          </Field>
          <div className="sm:col-span-2">
            <FormMessage state={state} />
          </div>
        </CardContent>
        <CardFooter className="justify-end gap-2">
          <Button asChild variant="outline">
            <Link href={cancelHref}>Cancel</Link>
          </Button>
          <SubmitButton pendingLabel="Saving…">{client?.id ? "Save changes" : "Add client"}</SubmitButton>
        </CardFooter>
      </Card>
    </form>
  );
}
