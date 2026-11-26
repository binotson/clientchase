import Link from "next/link";
import { Suspense } from "react";
import { AlertTriangle, CircleDollarSign, Clock, Plus, ReceiptText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { EmptyState, PageHeader, Pagination, StatCard } from "@/components/page";
import { ListToolbar } from "@/components/list-toolbar";
import { StatusBadge } from "@/components/status-badge";
import { Money, MultiCurrency } from "@/components/money";
import { Flash } from "@/components/flash";
import { requireUser } from "@/lib/server/auth";
import { invoiceSummary, listInvoices } from "@/lib/server/queries/invoices";
import { pageParam, strParam } from "@/lib/server/queries/common";
import { INVOICE_STATUSES, PAGE_SIZE, label } from "@/lib/constants";
import { formatIsoDate } from "@/lib/dates";
import { cn } from "@/lib/utils";

export const metadata = { title: "Invoices" };

export default async function InvoicesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const user = await requireUser();
  const sp = await searchParams;
  const q = strParam(sp.q);
  const status = strParam(sp.status);
  const sort = strParam(sp.sort) || "newest";
  const page = pageParam(sp.page);
  const [{ rows, total }, summary] = await Promise.all([listInvoices(user, { q, status, sort, page }), invoiceSummary(user)]);
  const { currency, dateFormat: df } = user.settings;

  return (
    <>
      <Suspense>
        <Flash />
      </Suspense>
      <PageHeader
        title="Invoices"
        description="Bill clients, record payments and see what's still owed."
        actions={
          <Button asChild>
            <Link href="/invoices/new">
              <Plus /> New invoice
            </Link>
          </Button>
        }
      />
      <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <StatCard label="Outstanding" icon={Clock} tone="warning" value={<MultiCurrency totals={summary.outstanding} primary={currency} />} sub={`${summary.outstandingCount} unpaid invoice(s)`} />
        <StatCard label="Overdue" icon={AlertTriangle} tone="danger" value={<MultiCurrency totals={summary.overdue} primary={currency} />} sub={`${summary.overdueCount} past due date`} />
        <StatCard label="Payments received" icon={CircleDollarSign} tone="success" value={<MultiCurrency totals={summary.paid} primary={currency} />} sub="All recorded payments" />
      </div>
      <Card className="overflow-hidden">
        <ListToolbar
          q={q}
          searchPlaceholder="Search number, title or client"
          filters={[
            {
              name: "status",
              label: "Status",
              value: status,
              options: [{ value: "", label: "All statuses" }, { value: "UNPAID", label: "Unpaid (any)" }, ...INVOICE_STATUSES.map((s) => ({ value: s, label: label(s) }))],
            },
            {
              name: "sort",
              label: "Sort",
              value: sort,
              options: [
                { value: "newest", label: "Newest first" },
                { value: "oldest", label: "Oldest first" },
                { value: "due", label: "Due date" },
                { value: "amount-desc", label: "Highest amount" },
                { value: "balance-desc", label: "Highest balance" },
                { value: "number", label: "Invoice number" },
              ],
            },
          ]}
        />
        {rows.length === 0 ? (
          q || status ? (
            <EmptyState icon={ReceiptText} title="No matching invoices" description="Try a different search or filter." action={<Button asChild variant="outline"><Link href="/invoices">Clear filters</Link></Button>} />
          ) : (
            <EmptyState
              icon={ReceiptText}
              title="No invoices yet"
              description="Create an invoice to track what a client owes. Record payments as they arrive and ClientChase keeps the balance up to date."
              action={
                <Button asChild>
                  <Link href="/invoices/new">
                    <Plus /> New invoice
                  </Link>
                </Button>
              }
            />
          )
        ) : (
          <>
            <ul className="divide-y md:hidden">
              {rows.map((i) => (
                <li key={i.id}>
                  <Link href={`/invoices/${i.id}`} className="flex items-start justify-between gap-3 px-4 py-3 active:bg-muted">
                    <div className="min-w-0">
                      <p className="truncate font-medium">
                        {i.number} · {i.client.name}
                      </p>
                      <p className="truncate text-sm text-muted-foreground">Due {formatIsoDate(i.dueDate, df)}</p>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1 text-sm">
                      <Money minor={i.status === "CANCELLED" ? i.amountMinor : i.balanceMinor > 0 ? i.balanceMinor : i.amountMinor} currency={i.currency} className="font-medium" />
                      <StatusBadge status={i.derivedStatus} />
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
            <div className="hidden md:block">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Invoice</TableHead>
                    <TableHead>Client</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Amount</TableHead>
                    <TableHead className="text-right">Balance</TableHead>
                    <TableHead>Due</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((i) => (
                    <TableRow key={i.id}>
                      <TableCell>
                        <Link href={`/invoices/${i.id}`} className="font-medium hover:text-primary hover:underline">
                          {i.number}
                        </Link>
                        <p className="max-w-56 truncate text-xs text-muted-foreground">{i.title}</p>
                      </TableCell>
                      <TableCell>
                        <Link href={`/clients/${i.client.id}`} className="text-muted-foreground hover:underline">
                          {i.client.name}
                        </Link>
                      </TableCell>
                      <TableCell>
                        <StatusBadge status={i.derivedStatus} />
                      </TableCell>
                      <TableCell className="text-right">
                        <Money minor={i.amountMinor} currency={i.currency} />
                      </TableCell>
                      <TableCell className={cn("text-right font-medium", i.derivedStatus === "OVERDUE" && "text-destructive")}>
                        {i.status === "CANCELLED" ? "—" : <Money minor={i.balanceMinor} currency={i.currency} />}
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-muted-foreground">{formatIsoDate(i.dueDate, df)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            <Pagination page={page} pageSize={PAGE_SIZE} total={total} basePath="/invoices" params={{ q, status, sort }} />
          </>
        )}
      </Card>
    </>
  );
}
