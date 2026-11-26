"use client";

import { useActionState, useEffect } from "react";
import { toast } from "sonner";
import { NativeSelect } from "@/components/ui/native-select";
import { SubmitButton } from "@/components/forms";
import { initialActionState, type ActionState } from "@/lib/validation";

type Action = (prev: ActionState, formData: FormData) => Promise<ActionState>;

function useToastState(action: Action) {
  const [state, formAction] = useActionState(action, initialActionState);
  useEffect(() => {
    if (!state.message) return;
    if (state.ok) toast.success(state.message);
    else toast.error(state.message);
  }, [state]);
  return formAction;
}

/** Small "change status" form: select + button. */
export function StatusChanger({
  action,
  id,
  value,
  options,
}: {
  action: Action;
  id: string;
  value: string;
  options: { value: string; label: string }[];
}) {
  const formAction = useToastState(action);
  return (
    <form action={formAction} className="flex items-center gap-2">
      <input type="hidden" name="id" value={id} />
      <NativeSelect name="status" defaultValue={value} aria-label="Status" className="w-40" key={value}>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </NativeSelect>
      <SubmitButton variant="secondary" size="sm">
        Update
      </SubmitButton>
    </form>
  );
}

/** A single-button form that calls a server action with hidden fields and toasts the result. */
export function ActionButton({
  action,
  fields,
  children,
  variant = "outline",
  size = "sm",
  className,
}: {
  action: Action;
  fields: Record<string, string>;
  children: React.ReactNode;
  variant?: "default" | "outline" | "secondary" | "ghost" | "destructive";
  size?: "default" | "sm" | "icon";
  className?: string;
}) {
  const formAction = useToastState(action);
  return (
    <form action={formAction} className={className}>
      {Object.entries(fields).map(([k, val]) => (
        <input key={k} type="hidden" name={k} value={val} />
      ))}
      <SubmitButton variant={variant} size={size}>
        {children}
      </SubmitButton>
    </form>
  );
}
