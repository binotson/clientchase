import { describe, expect, it } from "vitest";
import {
  addDaysIso,
  addMonthsIso,
  diffDaysIso,
  endOfMonthIso,
  formatIsoDate,
  isValidIsoDate,
  isoDateInZone,
  relativeDay,
  timeInZone,
  todayInZone,
  zonedWallTimeToUtc,
} from "@/lib/dates";

describe("time zones", () => {
  it("computes today in the user's zone, not the server's", () => {
    // 23:30 UTC on Jan 31 is already Feb 1 in Lagos (UTC+1) but still Jan 31 in New York.
    const instant = new Date("2026-01-31T23:30:00Z");
    expect(todayInZone("Africa/Lagos", instant)).toBe("2026-02-01");
    expect(todayInZone("America/New_York", instant)).toBe("2026-01-31");
    expect(todayInZone("UTC", instant)).toBe("2026-01-31");
  });
  it("converts wall-clock time in a zone to UTC, including DST", () => {
    expect(zonedWallTimeToUtc("2026-03-10", "09:00", "Africa/Lagos").toISOString()).toBe("2026-03-10T08:00:00.000Z");
    expect(zonedWallTimeToUtc("2026-07-01", "09:00", "America/New_York").toISOString()).toBe("2026-07-01T13:00:00.000Z");
    expect(zonedWallTimeToUtc("2026-01-15", "09:00", "America/New_York").toISOString()).toBe("2026-01-15T14:00:00.000Z");
    expect(zonedWallTimeToUtc("2026-06-01", "00:00", "UTC").toISOString()).toBe("2026-06-01T00:00:00.000Z");
  });
  it("round-trips date and time in a zone", () => {
    const d = zonedWallTimeToUtc("2026-11-01", "17:45", "Asia/Kolkata");
    expect(isoDateInZone(d, "Asia/Kolkata")).toBe("2026-11-01");
    expect(timeInZone(d, "Asia/Kolkata")).toBe("17:45");
  });
});

describe("date arithmetic", () => {
  it("adds days across month and leap boundaries", () => {
    expect(addDaysIso("2028-02-28", 1)).toBe("2028-02-29");
    expect(addDaysIso("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDaysIso("2026-03-01", -1)).toBe("2026-02-28");
  });
  it("computes differences", () => {
    expect(diffDaysIso("2026-01-01", "2026-01-31")).toBe(30);
    expect(diffDaysIso("2026-02-01", "2026-01-31")).toBe(-1);
  });
  it("handles months", () => {
    expect(addMonthsIso("2026-01-15", 1)).toBe("2026-02-01");
    expect(addMonthsIso("2026-01-01", -2)).toBe("2025-11-01");
    expect(endOfMonthIso("2026-02-10")).toBe("2026-02-28");
  });
  it("validates ISO dates", () => {
    expect(isValidIsoDate("2026-02-29")).toBe(false);
    expect(isValidIsoDate("2028-02-29")).toBe(true);
    expect(isValidIsoDate("2026-13-01")).toBe(false);
    expect(isValidIsoDate("26-01-01")).toBe(false);
  });
  it("formats according to the user's preference", () => {
    expect(formatIsoDate("2026-03-05", "MMM d, yyyy")).toBe("Mar 5, 2026");
    expect(formatIsoDate("2026-03-05", "dd/MM/yyyy")).toBe("05/03/2026");
    expect(formatIsoDate("2026-03-05", "MM/dd/yyyy")).toBe("03/05/2026");
    expect(formatIsoDate(null)).toBe("—");
  });
  it("describes relative days", () => {
    expect(relativeDay("2026-05-10", "2026-05-10")).toBe("today");
    expect(relativeDay("2026-05-11", "2026-05-10")).toBe("tomorrow");
    expect(relativeDay("2026-05-07", "2026-05-10")).toBe("3 days ago");
  });
});
