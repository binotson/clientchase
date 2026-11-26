import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { BellPlus, FilePlus2, Mail, MapPin, Pencil, Phone, ReceiptText, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader, StatCard } from "@/components/page";
import { StatusBadge } from "@/components/status-badge";
import { Money, MultiCurrency } from "@/components/money";
import { ConfirmAction } from "@/components/confirm-action";
import { Flash } from "@/components/flash";
import { requireUser } from "@/lib/server/auth";
import { getClientDetail } from "@/lib/server/queries/clients";
import { deleteClient } from "@/lib/server/actions/clients";
import { formatInstantDate, formatInstantDateTime, formatIsoDate } from "@/lib/dates";
import { label } from "@/lib/constants";

export const metadata = { title: "Client" };

export default async function ClientDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  const data = await getClientDetail(user, id);
  if (!data) notFound();
  const { client, proposals, invoices, payments, followUps, totals } = data;
  const { timeZone: tz, dateFormat: df, currency } = user.settings;

  return (
    <>
      <Suspense>
        <Flash />
      </Suspense>
      <PageHeader
        back={{ href: "/clients", label: "Clients" }}
        title={
          <span className="flex flex-wrap items-center gap-3">
            {client.name} <StatusBadge status={client.status} />
          </span>
        }
        description={client.company || undefined}
        actions={
          <>
            <Button asChild variant="outline" size="sm">
              <Link href={`/clients/${client.id}/edit`}>
                <Pencil /> Edit
              </Link>
            </Button>
            <ConfirmAction
              action={deleteClient}
              fields={{ id: client.id }}
              title="Delete this client?"
              description="This permanently removes the client. Clients with invoices or proposals can't be deleted — archive them instead to keep your history."
              trigger={
                <Button variant="outline" size="sm" className="text-destructive hover:text-destructive">
                  <Trash2 /> Delete
                </Button>
              }
            />
          </>
        }
      />

      <div className="mb-6 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
        <Button asChild size="sm">
          <Link href={`/proposals/new?clientId=${client.id}`}>
            <FilePlus2 /> New proposal
          </Link>
        </Button>
        <Button asChild size="sm" variant="secondary">
          <Link href={`/invoices/new?clientId=${client.id}`}>
            <ReceiptText /> New invoice
          </Link>
        </Button>
        <Button asChild size="sm" variant="secondary">
          <Link href={`/follow-ups/new?clientId=${client.id}&category=CLIENT`}>
            <BellPlus /> Schedule follow-up
          </Link>
        </Button>
      </div>

      <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <StatCard label="Outstanding balance" value={<MultiCurrency totals={totals.outstanding} primary={currency} />} tone="warning" />
        <StatCard label="Total paid" value={<MultiCurrency totals={totals.paid} primary={currency} />} tone="success" sub="Recorded payments" />
        <StatCard label="Total business value" value={<MultiCurrency totals={totals.invoiced} primary={currency} />} sub="Invoiced, excl. cancelled" />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-1">
          <Card>
            <CardHeader>
              <CardTitle>Details</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <p className="flex items-center gap-2 break-all">
                <Mail className="size-4 shrink-0 text-muted-foreground" />
                {client.email ? <a href={`mailto:${client.email}`} className="hover:underline">{client.email}</a> : "—"}
              </p>
              <p className="flex items-center gap-2">
                <Phone className="size-4 shrink-0 text-muted-foreground" />
                {client.phone ? <a href={`tel:${client.phone}`} className="hover:underline">{client.phone}</a> : "—"}
              </p>
              <p className="flex items-start gap-2">
                <MapPin className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                <span className="whitespace-pre-line">{[client.address, client.country].filter(Boolean).join("\n") || "—"}</span>
              </p>
              <p className="text-xs text-muted-foreground">Client since {formatInstantDate(client.createdAt, tz, df)}</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Notes</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm whitespace-pre-line text-muted-foreground">{client.notes || "No notes yet."}</p>
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6 lg:col-span-2">
          <Section title="Invoices" count={invoices.length} href={`/invoices/new?clientId=${client.id}`} cta="New invoice">
            {invoices.map((i) => (
              <Row
                key={i.id}
                href={`/invoices/${i.id}`}
                title={`${i.number} · ${i.title}`}
                meta={`Due ${formatIsoDate(i.dueDate, df)}`}
                right={
                  <>
                    <Money minor={i.amountMinor} currency={i.currency} className="font-medium" />
                    <StatusBadge status={i.derivedStatus} />
                  </>
                }
              />
            ))}
          </Section>

          <Section title="Proposals" count={proposals.length} href={`/proposals/new?clientId=${client.id}`} cta="New proposal">
            {proposals.map((p) => (
              <Row
                key={p.id}
                href={`/proposals/${p.id}`}
                title={p.title}
                meta={`Created ${formatInstantDate(p.createdAt, tz, df)}`}
                right={
                  <>
                    <Money minor={p.amountMinor} currency={p.currency} className="font-medium" />
                    <StatusBadge status={p.status} />
                  </>
                }
              />
            ))}
          </Section>

          <Section title="Payment history" count={payments.length}>
            {payments.map((p) => (
              <Row
                key={p.id}
                href={`/invoices/${p.invoice.id}`}
                title={`${label(p.method)}${p.reference ? ` · ${p.reference}` : ""}`}
                meta={`${formatIsoDate(p.paidOn, df)} · Invoice ${p.invoice.number}`}
                right={<Money minor={p.amountMinor} currency={p.currency} className="font-medium text-success" />}
              />
            ))}
          </Section>

          <Section title="Follow-up history" count={followUps.length} href={`/follow-ups/new?clientId=${client.id}&category=CLIENT`} cta="Schedule">
            {followUps.map((f) => (
              <Row
                key={f.id}
                href="/follow-ups"
                title={f.title}
                meta={formatInstantDateTime(f.dueAt, tz, df)}
                right={<StatusBadge status={f.status} />}
              />
            ))}
          </Section>
        </div>
      </div>
    </>
  );
}

function Section({ title, count, href, cta, children }: { title: string; count: number; href?: string; cta?: string; children: React.ReactNode }) {
  return (
    <Card className="overflow-hidden">
      <div className="flex items-center justify-between border-b px-5 py-3">
        <h2 className="text-sm font-semibold">
          {title} <span className="ml-1 font-normal text-muted-foreground">{count}</span>
        </h2>
        {href && cta ? (
          <Link href={href} className="text-sm font-medium text-primary hover:underline">
            {cta}
          </Link>
        ) : null}
      </div>
      {count === 0 ? <p className="px-5 py-6 text-center text-sm text-muted-foreground">Nothing here yet.</p> : <ul className="divide-y">{children}</ul>}
    </Card>
  );
}

function Row({ href, title, meta, right }: { href: string; title: string; meta: string; right: React.ReactNode }) {
  return (
    <li>
      <Link href={href} className="flex items-center justify-between gap-3 px-5 py-3 hover:bg-muted/40">
        <div className="min-w-0">
          <p className="truncate text-sm font-medium">{title}</p>
          <p className="truncate text-xs text-muted-foreground">{meta}</p>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1 text-sm sm:flex-row sm:items-center sm:gap-3">{right}</div>
      </Link>
    </li>
  );
}
