export function AuthCard({ title, description, children }: { title: string; description?: string; children: React.ReactNode }) {
  return (
    <div className="rounded-xl border bg-card p-6 shadow-sm sm:p-7">
      <div className="mb-6 space-y-1.5">
        <h1 className="text-xl font-semibold tracking-tight">{title}</h1>
        {description ? <p className="text-sm text-muted-foreground">{description}</p> : null}
      </div>
      {children}
    </div>
  );
}

export function FormError({ message }: { message?: string | null }) {
  if (!message) return null;
  return (
    <p role="alert" className="rounded-md border border-destructive/25 bg-destructive/10 px-3 py-2 text-sm text-destructive">
      {message}
    </p>
  );
}

export function FormSuccess({ message }: { message?: string | null }) {
  if (!message) return null;
  return (
    <p role="status" className="rounded-md border border-success/25 bg-success/10 px-3 py-2 text-sm text-success">
      {message}
    </p>
  );
}

export function NotConfigured() {
  return (
    <div className="mb-4 rounded-md border border-warning/40 bg-warning/10 p-3 text-sm">
      Firebase is not configured. Add the <code>NEXT_PUBLIC_FIREBASE_*</code> variables to <code>.env</code> (see README) and restart
      the server.
    </div>
  );
}
