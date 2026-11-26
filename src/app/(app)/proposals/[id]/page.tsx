import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { BellPlus, Pencil, ReceiptText, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/page";
import { StatusBadge } from "@/components/status-badge";
import { Money } from "@/components/money";
import { ConfirmAction } from "@/components/confirm-action";
import { StatusChanger } from "@/components/inline-action";
import { Flash } from "@/components/flash";
import { requireUser } from "@/lib/server/auth";
import { getProposal } from "@/lib/server/queries/proposals";
import { deleteProposal, setProposalStatus } from "@/lib/server/actions/proposals";
import { PROPOSAL_STATUSES, label } from "@/lib/constants";
import { formatInstantDate, formatInstantDateTime, formatIsoDate, relativeDay, todayInZone } from "@/lib/dates";

export const metadata = { title: "Proposal" };

export default async function ProposalPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  const p = await getProposal(user, id);
  if (!p) notFound();
  const { timeZone: tz, dateFormat: df } = user.settings;
  const today = todayInZone(tz);
  const expired = p.expiresOn && p.expiresOn < today && ["DRAFT", "SENT", "VIEWED"].includes(p.status);

  return (
    <>
      <Suspense>
        <Flash />
      </Suspense>
      <PageHeader
        back={{ href: "/proposals", label: "Proposals" }}
        title={
          <span className="flex flex-wrap items-center gap-3">
            {p.title} <StatusBadge status={p.status} />
          </span>
        }
        description={
          <>
            For{" "}
            <Link href={`/clients/${p.client.id}`} className="font-medium text-foreground hover:underline">
              {p.client.name}
            </Link>
          </>
        }
        actions={
          <>
            <Button asChild variant="outline" size="sm">
              <Link href={`/proposals/${p.id}/edit`}>
                <Pencil /> Edit
              </Link>
            </Button>
            <ConfirmAction
              action={deleteProposal}
              fields={{ id: p.id }}
              title="Delete this proposal?"
              description="The proposal and its pending follow-up reminders will be permanently removed."
              trigger={
                <Button variant="outline" size="sm" className="text-destructive hover:text-destructive">
                  <Trash2 /> Delete
                </Button>
              }
            />
          </>
        }
      />
      {expired ? (
        <p className="mb-4 rounded-md border border-warning/40 bg-warning/10 px-3 py-2 text-sm">
          This proposal passed its expiration date ({formatIsoDate(p.expiresOn, df)}). Consider marking it as expired or following up.
        </p>
      ) : null}
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle>Description</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm whitespace-pre-line text-muted-foreground">{p.description || "No description."}</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Notes</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm whitespace-pre-line text-muted-foreground">{p.notes || "No notes."}</p>
            </CardContent>
          </Card>
          <Card className="overflow-hidden">
            <div className="flex items-center justify-between border-b px-5 py-3">
              <h2 className="text-sm font-semibold">Follow-ups</h2>
              <Link href={`/follow-ups/new?clientId=${p.client.id}&proposalId=${p.id}&category=PROPOSAL`} className="text-sm font-medium text-primary hover:underline">
                Schedule
              </Link>
            </div>
            {p.followUps.length === 0 ? (
              <p className="px-5 py-6 text-center text-sm text-muted-foreground">No follow-ups scheduled.</p>
            ) : (
              <ul className="divide-y">
                {p.followUps.map((f) => (
                  <li key={f.id} className="flex items-center justify-between gap-3 px-5 py-3 text-sm">
                    <div className="min-w-0">
                      <p className="truncate font-medium">{f.title}</p>
                      <p className="text-xs text-muted-foreground">{formatInstantDateTime(f.dueAt, tz, df)}</p>
                    </div>
                    <StatusBadge status={f.status} />
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
        <div className="space-y-6">
          <Card>
            <CardContent className="space-y-4">
              <div>
                <p className="text-sm text-muted-foreground">Amount</p>
                <Money minor={p.amountMinor} currency={p.currency} className="text-2xl font-semibold" />
              </div>
              <dl className="grid grid-cols-2 gap-3 text-sm">
                <div>
                  <dt className="text-muted-foreground">Created</dt>
                  <dd className="font-medium">{formatInstantDate(p.createdAt, tz, df)}</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Expires</dt>
                  <dd className="font-medium">
                    {formatIsoDate(p.expiresOn, df)}
                    {p.expiresOn ? <span className="block text-xs font-normal text-muted-foreground">{relativeDay(p.expiresOn, today)}</span> : null}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Follow up</dt>
                  <dd className="font-medium">{formatIsoDate(p.followUpOn, df)}</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Currency</dt>
                  <dd className="font-medium">{p.currency}</dd>
                </div>
              </dl>
              <div className="border-t pt-4">
                <p className="mb-2 text-sm font-medium">Change status</p>
                <StatusChanger action={setProposalStatus} id={p.id} value={p.status} options={PROPOSAL_STATUSES.map((s) => ({ value: s, label: label(s) }))} />
              </div>
            </CardContent>
          </Card>
          <div className="grid gap-2">
            {p.status === "ACCEPTED" ? (
              <Button asChild>
                <Link href={`/invoices/new?clientId=${p.client.id}&fromProposal=${p.id}`}>
                  <ReceiptText /> Create invoice from proposal
                </Link>
              </Button>
            ) : null}
            <Button asChild variant="secondary">
              <Link href={`/follow-ups/templates?proposalId=${p.id}`}>
                <BellPlus /> Write a follow-up message
              </Link>
            </Button>
          </div>
        </div>
      </div>
    </>
  );
}
