"use client";

import { useActionState, useState, useSyncExternalStore } from "react";
import { Card, CardContent, CardFooter } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Field, FormMessage, SubmitButton, v } from "@/components/forms";
import { completeOnboarding } from "@/lib/server/actions/onboarding";
import { initialActionState } from "@/lib/validation";
import { COUNTRIES } from "@/lib/constants";
import { CURRENCIES, CURRENCY_META } from "@/lib/money";

const noopSubscribe = () => () => {};
function browserTimeZone(): string | null {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || null;
  } catch {
    return null;
  }
}

export function OnboardingForm({
  email,
  defaults,
  timeZones,
}: {
  email: string;
  defaults: { fullName: string; businessName: string };
  timeZones: string[];
}) {
  const [state, action] = useActionState(completeOnboarding, initialActionState);
  // Browser time zone (null during server render) used to pre-fill sensible defaults.
  const detected = useSyncExternalStore(noopSubscribe, browserTimeZone, () => null);
  const [tzChoice, setTz] = useState<string | null>(null);
  const [countryChoice, setCountry] = useState<string | null>(null);
  const [currencyChoice, setCurrency] = useState<string | null>(null);
  const inLagos = detected === "Africa/Lagos";
  const tz = tzChoice ?? state.values?.timeZone ?? (detected && timeZones.includes(detected) ? detected : "UTC");
  const country = countryChoice ?? state.values?.country ?? (inLagos ? "Nigeria" : "");
  const currency = currencyChoice ?? state.values?.currency ?? (inLagos ? "NGN" : "USD");

  return (
    <form action={action}>
      <Card>
        <CardContent className="grid gap-5 sm:grid-cols-2">
          <Field label="Full name" name="fullName" state={state} required>
            {(p) => <Input {...p} defaultValue={v(state, "fullName", defaults.fullName)} autoComplete="name" />}
          </Field>
          <Field label="Business or freelancer name" name="businessName" state={state} required hint="Shown on invoices.">
            {(p) => <Input {...p} defaultValue={v(state, "businessName", defaults.businessName)} autoComplete="organization" />}
          </Field>
          <Field label="Email address" name="email" hint="Managed by your sign-in account.">
            {(p) => <Input {...p} value={email} readOnly disabled />}
          </Field>
          <Field label="Country" name="country" state={state} required>
            {(p) => (
              <NativeSelect {...p} value={country} onChange={(e) => setCountry(e.target.value)}>
                <option value="">Select a country</option>
                {COUNTRIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </NativeSelect>
            )}
          </Field>
          <Field label="Preferred currency" name="currency" state={state} required>
            {(p) => (
              <NativeSelect {...p} value={currency} onChange={(e) => setCurrency(e.target.value)}>
                {CURRENCIES.map((c) => (
                  <option key={c} value={c}>
                    {CURRENCY_META[c].label}
                  </option>
                ))}
              </NativeSelect>
            )}
          </Field>
          <Field label="Time zone" name="timeZone" state={state} required hint="Used for due dates and reminders.">
            {(p) => (
              <NativeSelect {...p} value={tz} onChange={(e) => setTz(e.target.value)}>
                {timeZones.map((z) => (
                  <option key={z} value={z}>
                    {z.replace(/_/g, " ")}
                  </option>
                ))}
              </NativeSelect>
            )}
          </Field>
          <div className="sm:col-span-2">
            <FormMessage state={state} />
          </div>
        </CardContent>
        <CardFooter className="justify-end">
          <SubmitButton pendingLabel="Saving…">Continue to dashboard</SubmitButton>
        </CardFooter>
      </Card>
    </form>
  );
}
