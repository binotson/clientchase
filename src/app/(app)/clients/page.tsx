import Link from "next/link";
import { Suspense } from "react";
import { Plus, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { EmptyState, PageHeader, Pagination } from "@/components/page";
import { ListToolbar } from "@/components/list-toolbar";
import { StatusBadge } from "@/components/status-badge";
import { MultiCurrency } from "@/components/money";
import { Flash } from "@/components/flash";
import { requireUser } from "@/lib/server/auth";
import { listClients } from "@/lib/server/queries/clients";
import { pageParam, strParam } from "@/lib/server/queries/common";
import { CLIENT_STATUSES, label, PAGE_SIZE } from "@/lib/constants";
import { formatInstantDate } from "@/lib/dates";

export const metadata = { title: "Clients" };

type SP = Promise<Record<string, string | string[] | undefined>>;

export default async function ClientsPage({ searchParams }: { searchParams: SP }) {
  const user = await requireUser();
  const sp = await searchParams;
  const q = strParam(sp.q);
  const status = strParam(sp.status);
  const sort = strParam(sp.sort) || "newest";
  const page = pageParam(sp.page);
  const { rows, total } = await listClients(user, { q, status, sort, page });
  const filtered = Boolean(q || status);

  return (
    <>
      <Suspense>
        <Flash />
      </Suspense>
      <PageHeader
        title="Clients"
        description="Everyone you work with, their status and what they owe."
        actions={
          <Button asChild>
            <Link href="/clients/new">
              <Plus /> Add client
            </Link>
          </Button>
        }
      />
      <Card className="overflow-hidden">
        <ListToolbar
          q={q}
          searchPlaceholder="Search name, company, email or phone"
          filters={[
            {
              name: "status",
              label: "Status",
              value: status,
              options: [
                { value: "", label: "All (excl. archived)" },
                ...CLIENT_STATUSES.map((s) => ({ value: s, label: label(s) })),
                { value: "ALL", label: "Everything" },
              ],
            },
            {
              name: "sort",
              label: "Sort",
              value: sort,
              options: [
                { value: "newest", label: "Newest first" },
                { value: "oldest", label: "Oldest first" },
                { value: "name", label: "Name A–Z" },
                { value: "name-desc", label: "Name Z–A" },
              ],
            },
          ]}
        />
        {rows.length === 0 ? (
          filtered ? (
            <EmptyState icon={Users} title="No matching clients" description="Try a different search or clear the filters." action={<Button asChild variant="outline"><Link href="/clients">Clear filters</Link></Button>} />
          ) : (
            <EmptyState
              icon={Users}
              title="Add your first client"
              description="Clients are the heart of ClientChase. Add one to start sending proposals, tracking invoices and scheduling follow-ups."
              action={
                <Button asChild>
                  <Link href="/clients/new">
                    <Plus /> Add client
                  </Link>
                </Button>
              }
            />
          )
        ) : (
          <>
            {/* Mobile cards */}
            <ul className="divide-y md:hidden">
              {rows.map((c) => (
                <li key={c.id}>
                  <Link href={`/clients/${c.id}`} className="flex items-start justify-between gap-3 px-4 py-3 active:bg-muted">
                    <div className="min-w-0">
                      <p className="truncate font-medium">{c.name}</p>
                      <p className="truncate text-sm text-muted-foreground">{c.company || c.email || "—"}</p>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1 text-sm">
                      <StatusBadge status={c.status} />
                      <MultiCurrency totals={c.outstanding} primary={user.settings.currency} className="items-end" />
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
            {/* Desktop table */}
            <div className="hidden md:block">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Client</TableHead>
                    <TableHead>Contact</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Outstanding</TableHead>
                    <TableHead>Added</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((c) => (
                    <TableRow key={c.id}>
                      <TableCell>
                        <Link href={`/clients/${c.id}`} className="font-medium hover:text-primary hover:underline">
                          {c.name}
                        </Link>
                        {c.company ? <p className="text-xs text-muted-foreground">{c.company}</p> : null}
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        <p className="max-w-56 truncate">{c.email || "—"}</p>
                        {c.phone ? <p className="text-xs">{c.phone}</p> : null}
                      </TableCell>
                      <TableCell>
                        <StatusBadge status={c.status} />
                      </TableCell>
                      <TableCell className="text-right font-medium">
                        <MultiCurrency totals={c.outstanding} primary={user.settings.currency} className="items-end" />
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-muted-foreground">
                        {formatInstantDate(c.createdAt, user.settings.timeZone, user.settings.dateFormat)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            <Pagination page={page} pageSize={PAGE_SIZE} total={total} basePath="/clients" params={{ q, status, sort }} />
          </>
        )}
      </Card>
    </>
  );
}
