import { describe, expect, it } from "vitest";
import { addTo, formatMoney, formatMoneyAscii, minorToInput, parseMoneyToMinor, type CurrencyTotals } from "@/lib/money";

describe("parseMoneyToMinor", () => {
  it("parses whole and decimal amounts into integer minor units", () => {
    expect(parseMoneyToMinor("1250")).toBe(125000);
    expect(parseMoneyToMinor("1,250.5")).toBe(125050);
    expect(parseMoneyToMinor("0.01")).toBe(1);
    expect(parseMoneyToMinor(" 99.99 ")).toBe(9999);
  });
  it("avoids floating point error", () => {
    expect(parseMoneyToMinor("0.29")).toBe(29);
    expect(parseMoneyToMinor("19.99")).toBe(1999);
    expect(parseMoneyToMinor("1.005")).toBeNull(); // more than 2 decimals rejected
  });
  it("rejects invalid input", () => {
    for (const bad of ["", "abc", "-5", "1.2.3", "1e5", "Infinity"]) expect(parseMoneyToMinor(bad)).toBeNull();
  });
  it("rejects amounts beyond the safe integer range", () => {
    expect(parseMoneyToMinor("999999999999999999")).toBeNull();
  });
});

describe("formatting", () => {
  it("formats NGN and USD", () => {
    expect(formatMoney(125000050, "NGN")).toBe("₦1,250,000.50");
    expect(formatMoney(199, "USD")).toBe("$1.99");
    expect(formatMoney(-500, "USD")).toBe("-$5.00");
  });
  it("round-trips through the input format", () => {
    expect(minorToInput(125050)).toBe("1250.50");
    expect(minorToInput(5)).toBe("0.05");
    expect(parseMoneyToMinor(minorToInput(123456789))).toBe(123456789);
  });
  it("produces ASCII-safe strings for PDFs", () => {
    expect(formatMoneyAscii(150000, "NGN")).toBe("NGN 1,500.00");
  });
});

describe("currency totals", () => {
  it("never mixes currencies", () => {
    const t: CurrencyTotals = {};
    addTo(t, "NGN", 100);
    addTo(t, "USD", 50);
    addTo(t, "NGN", 25);
    expect(t).toEqual({ NGN: 125, USD: 50 });
  });
});
