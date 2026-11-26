import { Loader2 } from "lucide-react";

/** Authentication loading state. */
export function AuthRedirecting({ label = "Signing you in…" }: { label?: string }) {
  return (
    <div className="flex flex-col items-center gap-3 py-16 text-sm text-muted-foreground" role="status" aria-live="polite">
      <Loader2 className="size-6 animate-spin text-primary" />
      {label}
    </div>
  );
}
