import { formatMoney } from "@/lib/money";
import { cn } from "@/lib/utils";

export function Money({ minor, currency, className }: { minor: number; currency: string; className?: string }) {
  return <span className={cn("tabular-nums", className)}>{formatMoney(minor, currency)}</span>;
}

/**
 * Shows totals per currency. The user's default currency comes first; others follow on their own line.
 * We never add amounts in different currencies together.
 */
export function MultiCurrency({
  totals,
  primary,
  className,
  subClassName,
}: {
  totals: Partial<Record<string, number>>;
  primary: string;
  className?: string;
  subClassName?: string;
}) {
  const others = Object.entries(totals).filter(([c, v]) => c !== primary && (v ?? 0) !== 0);
  return (
    <span className={cn("inline-flex flex-col", className)}>
      <span className="tabular-nums">{formatMoney(totals[primary] ?? 0, primary)}</span>
      {others.map(([c, v]) => (
        <span key={c} className={cn("text-xs font-normal text-muted-foreground tabular-nums", subClassName)}>
          + {formatMoney(v ?? 0, c)}
        </span>
      ))}
    </span>
  );
}
