import { Badge } from "@/components/ui/badge";
import { label } from "@/lib/constants";

type Tone = "neutral" | "primary" | "success" | "warning" | "danger" | "muted";

const TONES: Record<string, Tone> = {
  // clients
  LEAD: "primary",
  ACTIVE: "success",
  INACTIVE: "muted",
  ARCHIVED: "muted",
  // proposals
  DRAFT: "muted",
  SENT: "primary",
  VIEWED: "warning",
  ACCEPTED: "success",
  REJECTED: "danger",
  EXPIRED: "muted",
  // invoices
  PARTIALLY_PAID: "warning",
  PAID: "success",
  OVERDUE: "danger",
  CANCELLED: "muted",
  // follow-ups
  PENDING: "primary",
  COMPLETED: "success",
  SNOOZED: "warning",
  LOW: "muted",
  MEDIUM: "warning",
  HIGH: "danger",
};

export function StatusBadge({ status, className }: { status: string; className?: string }) {
  return (
    <Badge tone={TONES[status] ?? "neutral"} className={className}>
      {label(status)}
    </Badge>
  );
}
