/**
 * Time-zone aware date helpers built on Intl (no extra dependencies).
 *
 * Conventions:
 *  - Business dates (invoice due date, proposal expiry, payment date) are "YYYY-MM-DD" strings
 *    interpreted in the user's saved time zone.
 *  - Follow-up due times are stored as UTC instants and displayed in the user's time zone.
 */

export const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function isValidTimeZone(tz: string): boolean {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

export function isValidIsoDate(s: string): boolean {
  if (!ISO_DATE_RE.test(s)) return false;
  const [y, m, d] = s.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

type Parts = { year: number; month: number; day: number; hour: number; minute: number; second: number };

function partsInZone(instant: Date, timeZone: string): Parts {
  const fmt = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
  const out: Record<string, number> = {};
  for (const p of fmt.formatToParts(instant)) {
    if (p.type !== "literal") out[p.type] = Number(p.value);
  }
  return {
    year: out.year,
    month: out.month,
    day: out.day,
    hour: out.hour === 24 ? 0 : out.hour,
    minute: out.minute,
    second: out.second,
  };
}

const pad = (n: number) => String(n).padStart(2, "0");

/** "YYYY-MM-DD" for the given instant as seen in `timeZone`. */
export function isoDateInZone(instant: Date, timeZone: string): string {
  const p = partsInZone(instant, timeZone);
  return `${p.year}-${pad(p.month)}-${pad(p.day)}`;
}

/** "HH:mm" for the given instant in `timeZone`. */
export function timeInZone(instant: Date, timeZone: string): string {
  const p = partsInZone(instant, timeZone);
  return `${pad(p.hour)}:${pad(p.minute)}`;
}

export function todayInZone(timeZone: string, now: Date = new Date()): string {
  return isoDateInZone(now, timeZone);
}

/** Offset (ms) of `timeZone` from UTC at `instant`. */
function zoneOffsetMs(instant: Date, timeZone: string): number {
  const p = partsInZone(instant, timeZone);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  return asUtc - Math.floor(instant.getTime() / 1000) * 1000;
}

/**
 * Convert a wall-clock date/time in `timeZone` into a UTC instant.
 * Handles DST by re-checking the offset at the candidate instant.
 */
export function zonedWallTimeToUtc(isoDate: string, time: string, timeZone: string): Date {
  const [y, m, d] = isoDate.split("-").map(Number);
  const [hh, mm] = time.split(":").map(Number);
  const wallAsUtc = Date.UTC(y, m - 1, d, hh, mm, 0);
  let guess = wallAsUtc - zoneOffsetMs(new Date(wallAsUtc), timeZone);
  const offset2 = zoneOffsetMs(new Date(guess), timeZone);
  guess = wallAsUtc - offset2;
  return new Date(guess);
}

/** Add days to a YYYY-MM-DD string. */
export function addDaysIso(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return `${dt.getUTCFullYear()}-${pad(dt.getUTCMonth() + 1)}-${pad(dt.getUTCDate())}`;
}

/** Whole-day difference b - a for YYYY-MM-DD strings. */
export function diffDaysIso(a: string, b: string): number {
  const [y1, m1, d1] = a.split("-").map(Number);
  const [y2, m2, d2] = b.split("-").map(Number);
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86_400_000);
}

export function startOfMonthIso(isoDate: string): string {
  return `${isoDate.slice(0, 7)}-01`;
}

export function addMonthsIso(isoDate: string, months: number): string {
  const [y, m] = isoDate.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1 + months, 1));
  return `${dt.getUTCFullYear()}-${pad(dt.getUTCMonth() + 1)}-01`;
}

export function endOfMonthIso(isoDate: string): string {
  return addDaysIso(addMonthsIso(isoDate, 1), -1);
}

export const DATE_FORMATS = ["MMM d, yyyy", "dd/MM/yyyy", "MM/dd/yyyy", "yyyy-MM-dd"] as const;
export type DateFormat = (typeof DATE_FORMATS)[number];

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** Format a YYYY-MM-DD string according to the user's date format preference. */
export function formatIsoDate(isoDate: string | null | undefined, format: string = "MMM d, yyyy"): string {
  if (!isoDate || !isValidIsoDate(isoDate)) return "—";
  const [y, m, d] = isoDate.split("-");
  switch (format) {
    case "dd/MM/yyyy":
      return `${d}/${m}/${y}`;
    case "MM/dd/yyyy":
      return `${m}/${d}/${y}`;
    case "yyyy-MM-dd":
      return isoDate;
    default:
      return `${MONTHS[Number(m) - 1]} ${Number(d)}, ${y}`;
  }
}

/** Format a UTC instant as date (in user's zone and format). */
export function formatInstantDate(instant: Date, timeZone: string, format: string): string {
  return formatIsoDate(isoDateInZone(instant, timeZone), format);
}

export function formatInstantDateTime(instant: Date, timeZone: string, format: string): string {
  return `${formatInstantDate(instant, timeZone, format)}, ${timeInZone(instant, timeZone)}`;
}

/** Relative description of a date versus today, e.g. "in 3 days", "2 days ago", "today". */
export function relativeDay(isoDate: string, today: string): string {
  const diff = diffDaysIso(today, isoDate);
  if (diff === 0) return "today";
  if (diff === 1) return "tomorrow";
  if (diff === -1) return "yesterday";
  return diff > 0 ? `in ${diff} days` : `${-diff} days ago`;
}

export const COMMON_TIME_ZONES = [
  "Africa/Lagos",
  "UTC",
  "Europe/London",
  "Europe/Berlin",
  "America/New_York",
  "America/Chicago",
  "America/Denver",
  "America/Los_Angeles",
  "Africa/Accra",
  "Africa/Nairobi",
  "Africa/Johannesburg",
  "Asia/Dubai",
  "Asia/Kolkata",
  "Asia/Singapore",
  "Australia/Sydney",
];

export function allTimeZones(): string[] {
  const intl = Intl as unknown as { supportedValuesOf?: (k: string) => string[] };
  const list = intl.supportedValuesOf ? intl.supportedValuesOf("timeZone") : COMMON_TIME_ZONES;
  return Array.from(new Set(["UTC", ...list]));
}
