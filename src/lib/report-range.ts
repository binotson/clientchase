import { addDaysIso, addMonthsIso, endOfMonthIso, isValidIsoDate, startOfMonthIso } from "./dates";

export const RANGE_PRESETS = [
  { value: "this_month", label: "This month" },
  { value: "last_month", label: "Last month" },
  { value: "last_3_months", label: "Last 3 months" },
  { value: "last_6_months", label: "Last 6 months" },
  { value: "this_year", label: "This year" },
  { value: "custom", label: "Custom range" },
] as const;

export type RangePreset = (typeof RANGE_PRESETS)[number]["value"];

/**
 * Resolve a report range to inclusive YYYY-MM-DD bounds, relative to `today` in the user's zone.
 * "Last N months" includes the current month (e.g. last 3 months in March = Jan 1 – today).
 */
export function resolveRange(preset: string, today: string, from?: string, to?: string): { preset: RangePreset; from: string; to: string } {
  switch (preset) {
    case "last_month": {
      const start = addMonthsIso(startOfMonthIso(today), -1);
      return { preset, from: start, to: endOfMonthIso(start) };
    }
    case "last_3_months":
      return { preset, from: addMonthsIso(startOfMonthIso(today), -2), to: today };
    case "last_6_months":
      return { preset, from: addMonthsIso(startOfMonthIso(today), -5), to: today };
    case "this_year":
      return { preset, from: `${today.slice(0, 4)}-01-01`, to: today };
    case "custom": {
      if (from && to && isValidIsoDate(from) && isValidIsoDate(to)) {
        const [a, b] = from <= to ? [from, to] : [to, from];
        // cap custom ranges at ~5 years to keep charts readable
        const minFrom = addDaysIso(b, -366 * 5);
        return { preset, from: a < minFrom ? minFrom : a, to: b };
      }
      return { preset: "this_month", from: startOfMonthIso(today), to: today };
    }
    default:
      return { preset: "this_month", from: startOfMonthIso(today), to: today };
  }
}

/** List of YYYY-MM month keys covering [from, to]. */
export function monthsBetween(from: string, to: string): string[] {
  const out: string[] = [];
  let cur = startOfMonthIso(from);
  const end = startOfMonthIso(to);
  while (cur <= end && out.length < 120) {
    out.push(cur.slice(0, 7));
    cur = addMonthsIso(cur, 1);
  }
  return out;
}
