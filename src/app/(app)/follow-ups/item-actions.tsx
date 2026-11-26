"use client";

import Link from "next/link";
import { useActionState, useState, useTransition } from "react";
import { toast } from "sonner";
import { AlarmClock, CalendarClock, Check, MoreHorizontal, Pencil, RotateCcw, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Field, FormMessage, SubmitButton } from "@/components/forms";
import { completeFollowUp, deleteFollowUp, rescheduleFollowUp, snoozeFollowUp } from "@/lib/server/actions/followups";
import { initialActionState, type ActionState } from "@/lib/validation";

async function run(action: (p: ActionState, f: FormData) => Promise<ActionState>, fields: Record<string, string>) {
  const fd = new FormData();
  for (const [k, val] of Object.entries(fields)) fd.set(k, val);
  const res = await action(initialActionState, fd);
  if (res.ok) toast.success(res.message ?? "Done.");
  else toast.error(res.message ?? "Something went wrong.");
}

export function FollowUpActions({ id, completed, dueDate, dueTime }: { id: string; completed: boolean; dueDate: string; dueTime: string }) {
  const [pending, start] = useTransition();
  const [rescheduleOpen, setRescheduleOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  return (
    <div className="flex items-center gap-1">
      <Button
        size="sm"
        variant={completed ? "outline" : "secondary"}
        disabled={pending}
        onClick={() => start(() => run(completeFollowUp, { id }))}
        aria-label={completed ? "Reopen follow-up" : "Mark follow-up done"}
      >
        {completed ? <RotateCcw /> : <Check />}
        <span className="hidden sm:inline">{completed ? "Reopen" : "Done"}</span>
      </Button>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button size="icon" variant="ghost" aria-label="More actions" disabled={pending}>
            <MoreHorizontal />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {!completed ? (
            <>
              {[1, 3, 7].map((d) => (
                <DropdownMenuItem key={d} onSelect={() => start(() => run(snoozeFollowUp, { id, days: String(d) }))}>
                  <AlarmClock /> Snooze {d === 1 ? "until tomorrow" : `${d} days`}
                </DropdownMenuItem>
              ))}
              <DropdownMenuItem onSelect={() => setRescheduleOpen(true)}>
                <CalendarClock /> Reschedule…
              </DropdownMenuItem>
              <DropdownMenuSeparator />
            </>
          ) : null}
          <DropdownMenuItem asChild>
            <Link href={`/follow-ups/${id}/edit`}>
              <Pencil /> Edit
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem className="text-destructive focus:text-destructive" onSelect={() => setConfirmDelete(true)}>
            <Trash2 className="!text-destructive" /> Delete
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <RescheduleDialog id={id} open={rescheduleOpen} onOpenChange={setRescheduleOpen} dueDate={dueDate} dueTime={dueTime} />

      <Dialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete this follow-up?</DialogTitle>
            <DialogDescription>This reminder will be permanently removed.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmDelete(false)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              disabled={pending}
              onClick={() =>
                start(async () => {
                  await run(deleteFollowUp, { id });
                  setConfirmDelete(false);
                })
              }
            >
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function RescheduleDialog({
  id,
  open,
  onOpenChange,
  dueDate,
  dueTime,
}: {
  id: string;
  open: boolean;
  onOpenChange: (o: boolean) => void;
  dueDate: string;
  dueTime: string;
}) {
  const [state, action] = useActionState(async (prev: ActionState, fd: FormData) => {
    const result = await rescheduleFollowUp(prev, fd);
    if (result.ok) {
      toast.success(result.message ?? "Rescheduled.");
      onOpenChange(false);
    }
    return result;
  }, initialActionState);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Reschedule follow-up</DialogTitle>
          <DialogDescription>Pick a new date and time.</DialogDescription>
        </DialogHeader>
        <form action={action} className="grid gap-4 sm:grid-cols-2">
          <input type="hidden" name="id" value={id} />
          <Field label="Date" name="dueDate" state={state}>
            {(p) => <Input {...p} type="date" defaultValue={dueDate} required />}
          </Field>
          <Field label="Time" name="dueTime" state={state}>
            {(p) => <Input {...p} type="time" defaultValue={dueTime} required />}
          </Field>
          <label className="flex items-center gap-2 text-sm sm:col-span-2">
            <input type="checkbox" name="snooze" value="true" className="size-4 accent-[var(--primary)]" /> Mark as snoozed
          </label>
          {!state.ok ? (
            <div className="sm:col-span-2">
              <FormMessage state={state} />
            </div>
          ) : null}
          <DialogFooter className="sm:col-span-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <SubmitButton pendingLabel="Saving…">Save</SubmitButton>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
