"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { useTheme } from "next-themes";
import { ImageUp, Trash2 } from "lucide-react";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { NativeSelect } from "@/components/ui/native-select";
import { Field, FormMessage, SubmitButton, v } from "@/components/forms";
import { removeLogo, updatePreferences, updateProfile, uploadLogo } from "@/lib/server/actions/settings";
import { initialActionState, type ActionState } from "@/lib/validation";
import { COUNTRIES } from "@/lib/constants";
import { CURRENCIES, CURRENCY_META } from "@/lib/money";
import { DATE_FORMATS, formatIsoDate } from "@/lib/dates";

function useToast(state: ActionState) {
  const last = useRef(state);
  useEffect(() => {
    if (state === last.current) return;
    last.current = state;
    if (state.ok && state.message) toast.success(state.message);
    else if (!state.ok && state.message && !state.fieldErrors) toast.error(state.message);
  }, [state]);
}

export function ProfileForm({
  email,
  values,
}: {
  email: string;
  values: { fullName: string; businessName: string; businessAddress: string; phone: string; country: string; paymentInstructions: string };
}) {
  const [state, action] = useActionState(updateProfile, initialActionState);
  useToast(state);
  return (
    <form action={action} noValidate>
      <Card>
        <CardHeader>
          <CardTitle>Profile</CardTitle>
          <CardDescription>These details appear on your invoice PDFs.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-5 sm:grid-cols-2">
          <Field label="Full name" name="fullName" state={state} required>
            {(p) => <Input {...p} defaultValue={v(state, "fullName", values.fullName)} />}
          </Field>
          <Field label="Email" name="email" hint="Your sign-in email (managed by Firebase).">
            {(p) => <Input {...p} value={email} readOnly disabled />}
          </Field>
          <Field label="Business name" name="businessName" state={state} required>
            {(p) => <Input {...p} defaultValue={v(state, "businessName", values.businessName)} />}
          </Field>
          <Field label="Phone number" name="phone" state={state}>
            {(p) => <Input {...p} type="tel" defaultValue={v(state, "phone", values.phone)} />}
          </Field>
          <Field label="Country" name="country" state={state}>
            {(p) => (
              <NativeSelect {...p} defaultValue={v(state, "country", values.country)}>
                <option value="">—</option>
                {COUNTRIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </NativeSelect>
            )}
          </Field>
          <Field label="Business address" name="businessAddress" state={state} className="sm:col-span-2">
            {(p) => <Textarea {...p} rows={2} defaultValue={v(state, "businessAddress", values.businessAddress)} />}
          </Field>
          <Field
            label="Payment instructions"
            name="paymentInstructions"
            state={state}
            className="sm:col-span-2"
            hint="Printed on every invoice — e.g. bank name, account name and number, or payment link."
          >
            {(p) => <Textarea {...p} rows={4} defaultValue={v(state, "paymentInstructions", values.paymentInstructions)} placeholder={"Bank: …\nAccount name: …\nAccount number: …"} />}
          </Field>
          {!state.ok && state.fieldErrors ? (
            <div className="sm:col-span-2">
              <FormMessage state={state} />
            </div>
          ) : null}
        </CardContent>
        <CardFooter className="justify-end">
          <SubmitButton pendingLabel="Saving…">Save profile</SubmitButton>
        </CardFooter>
      </Card>
    </form>
  );
}

export function LogoForm({ hasLogo, version }: { hasLogo: boolean; version: number }) {
  const [state, action] = useActionState(uploadLogo, initialActionState);
  const [removeState, removeAction] = useActionState(removeLogo, initialActionState);
  const [fileName, setFileName] = useState("");
  useToast(state);
  useToast(removeState);
  return (
    <Card>
      <CardHeader>
        <CardTitle>Business logo</CardTitle>
        <CardDescription>PNG or JPEG, up to 512 KB. Shown at the top of your invoices.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4 sm:flex-row sm:items-center">
        <div className="flex h-20 w-40 shrink-0 items-center justify-center overflow-hidden rounded-lg border bg-muted/40">
          {hasLogo ? (
            // eslint-disable-next-line @next/next/no-img-element -- private, authenticated image route; next/image would cache it publicly
            <img src={`/api/logo?v=${version}`} alt="Your business logo" className="max-h-full max-w-full object-contain" />
          ) : (
            <span className="text-xs text-muted-foreground">No logo</span>
          )}
        </div>
        <div className="flex flex-1 flex-wrap items-center gap-2">
          <form action={action} className="flex flex-wrap items-center gap-2">
            <label className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-md border bg-card px-3 text-sm font-medium shadow-xs hover:bg-accent">
              <ImageUp className="size-4" />
              {fileName || "Choose file"}
              <input type="file" name="logo" accept="image/png,image/jpeg" className="sr-only" onChange={(e) => setFileName(e.target.files?.[0]?.name ?? "")} />
            </label>
            <SubmitButton size="sm" pendingLabel="Uploading…">
              Upload
            </SubmitButton>
          </form>
          {hasLogo ? (
            <form action={removeAction}>
              <SubmitButton size="sm" variant="ghost" pendingLabel="Removing…">
                <Trash2 /> Remove
              </SubmitButton>
            </form>
          ) : null}
        </div>
      </CardContent>
    </Card>
  );
}

export function PreferencesForm({
  timeZones,
  values,
}: {
  timeZones: string[];
  values: { currency: string; timeZone: string; dateFormat: string; theme: string; invoicePrefix: string };
}) {
  const { setTheme } = useTheme();
  const [theme, setThemeValue] = useState(values.theme);
  const [state, action] = useActionState(async (prev: ActionState, fd: FormData) => {
    const result = await updatePreferences(prev, fd);
    if (result.ok) setTheme(String(fd.get("theme") ?? "system"));
    return result;
  }, initialActionState);
  useToast(state);

  return (
    <form action={action} noValidate>
      <Card>
        <CardHeader>
          <CardTitle>Preferences</CardTitle>
          <CardDescription>Defaults for new records and how dates and money are displayed.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-5 sm:grid-cols-2">
          <Field label="Default currency" name="currency" state={state} hint="Used for new proposals and invoices and as the main dashboard currency.">
            {(p) => (
              <NativeSelect {...p} defaultValue={v(state, "currency", values.currency)}>
                {CURRENCIES.map((c) => (
                  <option key={c} value={c}>
                    {CURRENCY_META[c].label}
                  </option>
                ))}
              </NativeSelect>
            )}
          </Field>
          <Field label="Time zone" name="timeZone" state={state} hint="Determines what “today” and “overdue” mean.">
            {(p) => (
              <NativeSelect {...p} defaultValue={v(state, "timeZone", values.timeZone)}>
                {timeZones.map((z) => (
                  <option key={z} value={z}>
                    {z.replace(/_/g, " ")}
                  </option>
                ))}
              </NativeSelect>
            )}
          </Field>
          <Field label="Date format" name="dateFormat" state={state}>
            {(p) => (
              <NativeSelect {...p} defaultValue={v(state, "dateFormat", values.dateFormat)}>
                {DATE_FORMATS.map((f) => (
                  <option key={f} value={f}>
                    {formatIsoDate("2026-03-31", f)}
                  </option>
                ))}
              </NativeSelect>
            )}
          </Field>
          <Field label="Theme" name="theme" state={state}>
            {(p) => (
              <NativeSelect {...p} value={theme} onChange={(e) => setThemeValue(e.target.value)}>
                <option value="system">Match system</option>
                <option value="light">Light</option>
                <option value="dark">Dark</option>
              </NativeSelect>
            )}
          </Field>
          <Field label="Invoice number prefix" name="invoicePrefix" state={state} hint="New invoices are numbered PREFIX0001, PREFIX0002…">
            {(p) => <Input {...p} defaultValue={v(state, "invoicePrefix", values.invoicePrefix)} />}
          </Field>
          {!state.ok && state.fieldErrors ? (
            <div className="sm:col-span-2">
              <FormMessage state={state} />
            </div>
          ) : null}
        </CardContent>
        <CardFooter className="justify-end">
          <SubmitButton pendingLabel="Saving…">Save preferences</SubmitButton>
        </CardFooter>
      </Card>
    </form>
  );
}
