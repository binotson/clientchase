"use client";

import { useActionState, useState } from "react";
import { toast } from "sonner";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { NativeSelect } from "@/components/ui/native-select";
import { Field, FormMessage, SubmitButton, v } from "@/components/forms";
import { recordPayment } from "@/lib/server/actions/invoices";
import { initialActionState, type ActionState } from "@/lib/validation";
import { PAYMENT_METHODS, label } from "@/lib/constants";
import { formatMoney, minorToInput } from "@/lib/money";

export function RecordPaymentDialog({
  invoiceId,
  balanceMinor,
  currency,
  today,
}: {
  invoiceId: string;
  balanceMinor: number;
  currency: string;
  today: string;
}) {
  const [open, setOpen] = useState(false);
  const [state, action] = useActionState(async (prev: ActionState, fd: FormData) => {
    const result = await recordPayment(prev, fd);
    if (result.ok) {
      toast.success(result.message ?? "Payment recorded.");
      setOpen(false);
    }
    return result;
  }, initialActionState);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button disabled={balanceMinor <= 0}>
          <Plus /> Record payment
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Record a payment</DialogTitle>
          <DialogDescription>Outstanding balance: {formatMoney(balanceMinor, currency)}</DialogDescription>
        </DialogHeader>
        <form action={action} className="grid gap-4 sm:grid-cols-2" noValidate>
          <input type="hidden" name="invoiceId" value={invoiceId} />
          <Field label={`Amount (${currency})`} name="amount" state={state.ok ? undefined : state} required>
            {(p) => <Input {...p} inputMode="decimal" defaultValue={state.ok ? minorToInput(balanceMinor) : v(state, "amount", minorToInput(balanceMinor))} />}
          </Field>
          <Field label="Payment date" name="paidOn" state={state.ok ? undefined : state} required>
            {(p) => <Input {...p} type="date" max={today} defaultValue={state.ok ? today : v(state, "paidOn", today)} />}
          </Field>
          <Field label="Method" name="method" state={state.ok ? undefined : state} required>
            {(p) => (
              <NativeSelect {...p} defaultValue={state.ok ? "BANK_TRANSFER" : v(state, "method", "BANK_TRANSFER")}>
                {PAYMENT_METHODS.map((m) => (
                  <option key={m} value={m}>
                    {label(m)}
                  </option>
                ))}
              </NativeSelect>
            )}
          </Field>
          <Field label="Transaction reference" name="reference" state={state.ok ? undefined : state}>
            {(p) => <Input {...p} defaultValue={state.ok ? "" : v(state, "reference")} placeholder="Optional" />}
          </Field>
          <Field label="Notes" name="notes" state={state.ok ? undefined : state} className="sm:col-span-2">
            {(p) => <Textarea {...p} rows={2} defaultValue={state.ok ? "" : v(state, "notes")} />}
          </Field>
          {!state.ok ? (
            <div className="sm:col-span-2">
              <FormMessage state={state} />
            </div>
          ) : null}
          <DialogFooter className="sm:col-span-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <SubmitButton pendingLabel="Recording…">Record payment</SubmitButton>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
