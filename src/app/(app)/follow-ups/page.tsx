import Link from "next/link";
import { Suspense } from "react";
import { BellRing, MessageSquareText, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState, PageHeader } from "@/components/page";
import { ListToolbar } from "@/components/list-toolbar";
import { StatusBadge } from "@/components/status-badge";
import { Flash } from "@/components/flash";
import { requireUser } from "@/lib/server/auth";
import { followUpBuckets, type FollowUpWithLinks } from "@/lib/server/queries/followups";
import { strParam } from "@/lib/server/queries/common";
import { FOLLOWUP_CATEGORIES, FOLLOWUP_PRIORITIES, label } from "@/lib/constants";
import { formatInstantDate, isoDateInZone, relativeDay, timeInZone, todayInZone } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { FollowUpActions } from "./item-actions";

export const metadata = { title: "Follow-ups" };

export default async function FollowUpsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const user = await requireUser();
  const sp = await searchParams;
  const q = strParam(sp.q);
  const priority = strParam(sp.priority);
  const category = strParam(sp.category);
  const buckets = await followUpBuckets(user, {
    q,
    priority: (FOLLOWUP_PRIORITIES as readonly string[]).includes(priority) ? priority : undefined,
    category: (FOLLOWUP_CATEGORIES as readonly string[]).includes(category) ? category : undefined,
  });
  const { timeZone: tz, dateFormat: df } = user.settings;
  const today = todayInZone(tz);
  const nothing = buckets.overdue.length + buckets.today.length + buckets.upcoming.length + buckets.completed.length === 0;

  return (
    <>
      <Suspense>
        <Flash />
      </Suspense>
      <PageHeader
        title="Follow-ups"
        description="Reminders to chase proposals, payments and conversations. Shown in-app — ClientChase doesn't send emails or messages for you."
        actions={
          <>
            <Button asChild variant="outline">
              <Link href="/follow-ups/templates">
                <MessageSquareText /> Message templates
              </Link>
            </Button>
            <Button asChild>
              <Link href="/follow-ups/new">
                <Plus /> New follow-up
              </Link>
            </Button>
          </>
        }
      />

      <div className="mb-6 grid grid-cols-3 gap-3">
        <Counter label="Overdue" value={buckets.overdue.length} tone="danger" />
        <Counter label="Due today" value={buckets.today.length} tone="warning" />
        <Counter label="Upcoming" value={buckets.upcoming.length} tone="primary" />
      </div>

      <Card className="mb-6 overflow-hidden">
        <ListToolbar
          q={q}
          searchPlaceholder="Search follow-ups"
          filters={[
            { name: "category", label: "Category", value: category, options: [{ value: "", label: "All categories" }, ...FOLLOWUP_CATEGORIES.map((c) => ({ value: c, label: label(c) }))] },
            { name: "priority", label: "Priority", value: priority, options: [{ value: "", label: "Any priority" }, ...FOLLOWUP_PRIORITIES.map((c) => ({ value: c, label: label(c) }))] },
          ]}
        />
        {nothing ? (
          <EmptyState
            icon={BellRing}
            title={q || priority || category ? "No matching follow-ups" : "No follow-ups yet"}
            description="Schedule reminders so you never forget to chase a proposal, an unpaid invoice or a quiet client."
            action={
              <Button asChild>
                <Link href="/follow-ups/new">
                  <Plus /> New follow-up
                </Link>
              </Button>
            }
          />
        ) : null}
      </Card>

      {!nothing ? (
        <div className="space-y-6">
          <Bucket title="Overdue" tone="danger" items={buckets.overdue} tz={tz} df={df} today={today} empty="Nothing overdue. Nice work." />
          <Bucket title="Today" tone="warning" items={buckets.today} tz={tz} df={df} today={today} empty="Nothing due today." />
          <Bucket title="Upcoming" tone="primary" items={buckets.upcoming} tz={tz} df={df} today={today} empty="No upcoming follow-ups." />
          {buckets.completed.length > 0 ? (
            <Bucket title="Recently completed" tone="muted" items={buckets.completed} tz={tz} df={df} today={today} empty="" />
          ) : null}
        </div>
      ) : null}
    </>
  );
}

function Counter({ label: l, value, tone }: { label: string; value: number; tone: "danger" | "warning" | "primary" }) {
  const cls = { danger: "text-destructive", warning: "text-amber-600 dark:text-warning", primary: "text-primary" }[tone];
  return (
    <div className="rounded-xl border bg-card p-4 shadow-xs">
      <p className="text-xs font-medium text-muted-foreground sm:text-sm">{l}</p>
      <p className={cn("mt-1 text-2xl font-semibold tabular-nums", value > 0 ? cls : "")}>{value}</p>
    </div>
  );
}

function Bucket({
  title,
  tone,
  items,
  tz,
  df,
  today,
  empty,
}: {
  title: string;
  tone: "danger" | "warning" | "primary" | "muted";
  items: FollowUpWithLinks[];
  tz: string;
  df: string;
  today: string;
  empty: string;
}) {
  const dot = { danger: "bg-destructive", warning: "bg-warning", primary: "bg-primary", muted: "bg-muted-foreground" }[tone];
  return (
    <section aria-label={title}>
      <h2 className="mb-2 flex items-center gap-2 text-sm font-semibold">
        <span className={cn("size-2 rounded-full", dot)} /> {title}
        <span className="font-normal text-muted-foreground">{items.length}</span>
      </h2>
      <Card className="overflow-hidden">
        {items.length === 0 ? (
          <p className="px-5 py-5 text-sm text-muted-foreground">{empty}</p>
        ) : (
          <ul className="divide-y">
            {items.map((f) => {
              const date = isoDateInZone(f.dueAt, tz);
              const time = timeInZone(f.dueAt, tz);
              const completed = f.status === "COMPLETED";
              return (
                <li key={f.id} className="flex items-start gap-3 px-4 py-3 sm:px-5">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className={cn("font-medium break-words", completed && "text-muted-foreground line-through")}>{f.title}</p>
                      {f.status === "SNOOZED" ? <StatusBadge status="SNOOZED" /> : null}
                      {!completed ? <StatusBadge status={f.priority} /> : null}
                    </div>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {label(f.category)} · {formatInstantDate(f.dueAt, tz, df)} at {time}
                      {!completed ? ` (${relativeDay(date, today)})` : ""}
                    </p>
                    <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs">
                      {f.client ? (
                        <Link href={`/clients/${f.client.id}`} className="text-primary hover:underline">
                          {f.client.name}
                        </Link>
                      ) : null}
                      {f.proposal ? (
                        <Link href={`/proposals/${f.proposal.id}`} className="text-primary hover:underline">
                          Proposal: {f.proposal.title}
                        </Link>
                      ) : null}
                      {f.invoice ? (
                        <Link href={`/invoices/${f.invoice.id}`} className="text-primary hover:underline">
                          Invoice {f.invoice.number}
                        </Link>
                      ) : null}
                      {!completed && (f.invoice || f.proposal || f.client) ? (
                        <Link
                          href={`/follow-ups/templates?${f.invoice ? `invoiceId=${f.invoice.id}` : f.proposal ? `proposalId=${f.proposal.id}` : `clientId=${f.client?.id}`}`}
                          className="text-muted-foreground hover:text-foreground hover:underline"
                        >
                          Write message
                        </Link>
                      ) : null}
                    </div>
                    {f.description ? <p className="mt-1 text-sm whitespace-pre-line text-muted-foreground">{f.description}</p> : null}
                  </div>
                  <FollowUpActions id={f.id} completed={completed} dueDate={date} dueTime={time} />
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </section>
  );
}
