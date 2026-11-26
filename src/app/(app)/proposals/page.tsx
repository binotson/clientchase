import Link from "next/link";
import { Suspense } from "react";
import { CheckCircle2, FileSignature, Hourglass, Plus, Sigma, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { EmptyState, PageHeader, Pagination, StatCard } from "@/components/page";
import { ListToolbar } from "@/components/list-toolbar";
import { StatusBadge } from "@/components/status-badge";
import { Money, MultiCurrency } from "@/components/money";
import { Flash } from "@/components/flash";
import { requireUser } from "@/lib/server/auth";
import { listProposals, proposalSummary } from "@/lib/server/queries/proposals";
import { pageParam, strParam } from "@/lib/server/queries/common";
import { PAGE_SIZE, PROPOSAL_STATUSES, label } from "@/lib/constants";
import { formatInstantDate, formatIsoDate } from "@/lib/dates";

export const metadata = { title: "Proposals" };

export default async function ProposalsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const user = await requireUser();
  const sp = await searchParams;
  const q = strParam(sp.q);
  const status = strParam(sp.status);
  const sort = strParam(sp.sort) || "newest";
  const page = pageParam(sp.page);
  const [{ rows, total }, summary] = await Promise.all([listProposals(user, { q, status, sort, page }), proposalSummary(user)]);
  const { currency, timeZone: tz, dateFormat: df } = user.settings;

  return (
    <>
      <Suspense>
        <Flash />
      </Suspense>
      <PageHeader
        title="Proposals"
        description="Track every quote from draft to decision."
        actions={
          <Button asChild>
            <Link href="/proposals/new">
              <Plus /> New proposal
            </Link>
          </Button>
        }
      />
      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Total proposal value" icon={Sigma} tone="primary" value={<MultiCurrency totals={summary.total} primary={currency} />} sub={`${summary.counts.total} proposals`} />
        <StatCard label="Pending" icon={Hourglass} tone="warning" value={<MultiCurrency totals={summary.pending} primary={currency} />} sub={`${summary.counts.pending} draft, sent or viewed`} />
        <StatCard label="Accepted" icon={CheckCircle2} tone="success" value={<MultiCurrency totals={summary.accepted} primary={currency} />} sub={`${summary.counts.accepted} accepted`} />
        <StatCard label="Rejected" icon={XCircle} tone="danger" value={<MultiCurrency totals={summary.rejected} primary={currency} />} sub={`${summary.counts.rejected} rejected`} />
      </div>
      <Card className="overflow-hidden">
        <ListToolbar
          q={q}
          searchPlaceholder="Search title or client"
          filters={[
            {
              name: "status",
              label: "Status",
              value: status,
              options: [{ value: "", label: "All statuses" }, { value: "OPEN", label: "Pending (open)" }, ...PROPOSAL_STATUSES.map((s) => ({ value: s, label: label(s) }))],
            },
            {
              name: "sort",
              label: "Sort",
              value: sort,
              options: [
                { value: "newest", label: "Newest first" },
                { value: "oldest", label: "Oldest first" },
                { value: "amount-desc", label: "Highest amount" },
                { value: "amount-asc", label: "Lowest amount" },
                { value: "expiry", label: "Expiry date" },
              ],
            },
          ]}
        />
        {rows.length === 0 ? (
          q || status ? (
            <EmptyState icon={FileSignature} title="No matching proposals" description="Try a different search or filter." action={<Button asChild variant="outline"><Link href="/proposals">Clear filters</Link></Button>} />
          ) : (
            <EmptyState
              icon={FileSignature}
              title="No proposals yet"
              description="Create a proposal to record what you've quoted a client, then track it until it's accepted."
              action={
                <Button asChild>
                  <Link href="/proposals/new">
                    <Plus /> New proposal
                  </Link>
                </Button>
              }
            />
          )
        ) : (
          <>
            <ul className="divide-y md:hidden">
              {rows.map((p) => (
                <li key={p.id}>
                  <Link href={`/proposals/${p.id}`} className="flex items-start justify-between gap-3 px-4 py-3 active:bg-muted">
                    <div className="min-w-0">
                      <p className="truncate font-medium">{p.title}</p>
                      <p className="truncate text-sm text-muted-foreground">{p.client.name}</p>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1 text-sm">
                      <Money minor={p.amountMinor} currency={p.currency} className="font-medium" />
                      <StatusBadge status={p.status} />
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
            <div className="hidden md:block">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Proposal</TableHead>
                    <TableHead>Client</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Amount</TableHead>
                    <TableHead>Created</TableHead>
                    <TableHead>Expires</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((p) => (
                    <TableRow key={p.id}>
                      <TableCell>
                        <Link href={`/proposals/${p.id}`} className="font-medium hover:text-primary hover:underline">
                          {p.title}
                        </Link>
                      </TableCell>
                      <TableCell>
                        <Link href={`/clients/${p.client.id}`} className="text-muted-foreground hover:underline">
                          {p.client.name}
                        </Link>
                      </TableCell>
                      <TableCell>
                        <StatusBadge status={p.status} />
                      </TableCell>
                      <TableCell className="text-right font-medium">
                        <Money minor={p.amountMinor} currency={p.currency} />
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-muted-foreground">{formatInstantDate(p.createdAt, tz, df)}</TableCell>
                      <TableCell className="whitespace-nowrap text-muted-foreground">{formatIsoDate(p.expiresOn, df)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            <Pagination page={page} pageSize={PAGE_SIZE} total={total} basePath="/proposals" params={{ q, status, sort }} />
          </>
        )}
      </Card>
    </>
  );
}
