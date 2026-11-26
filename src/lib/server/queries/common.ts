import "server-only";
import { todayInZone, zonedWallTimeToUtc, addDaysIso } from "@/lib/dates";
import type { SessionUser } from "@/lib/server/auth";

/** Convert a BigInt money column to a JS number (exact for any realistic amount). */
export const n = (v: bigint | number | null | undefined): number => (v === null || v === undefined ? 0 : Number(v));

/** Today's date and the UTC boundaries of "today" in the user's time zone. */
export function dayContext(user: SessionUser) {
  const tz = user.settings.timeZone;
  const today = todayInZone(tz);
  const startOfToday = zonedWallTimeToUtc(today, "00:00", tz);
  const startOfTomorrow = zonedWallTimeToUtc(addDaysIso(today, 1), "00:00", tz);
  const in7Days = zonedWallTimeToUtc(addDaysIso(today, 8), "00:00", tz);
  return { tz, today, startOfToday, startOfTomorrow, in7Days, dateFormat: user.settings.dateFormat };
}

export function pageParam(v: string | string[] | undefined): number {
  const num = Number(Array.isArray(v) ? v[0] : v);
  return Number.isInteger(num) && num > 0 ? Math.min(num, 10_000) : 1;
}

export function strParam(v: string | string[] | undefined): string {
  return (Array.isArray(v) ? v[0] : v)?.trim().slice(0, 100) ?? "";
}
