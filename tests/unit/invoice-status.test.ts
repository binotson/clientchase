import { describe, expect, it } from "vitest";
import { deriveInvoiceStatus } from "@/lib/invoice-status";
import { formatInvoiceNumber, nextNumberAfter } from "@/lib/invoice-number";

const base = { status: "SENT", amountPaidMinor: 0, balanceMinor: 10000, dueDate: "2026-05-10", today: "2026-05-01" };

describe("deriveInvoiceStatus", () => {
  it("is SENT when issued, unpaid and not yet due", () => {
    expect(deriveInvoiceStatus(base)).toBe("SENT");
  });
  it("is not overdue on the due date itself", () => {
    expect(deriveInvoiceStatus({ ...base, today: "2026-05-10" })).toBe("SENT");
  });
  it("is OVERDUE the day after the due date when a balance remains", () => {
    expect(deriveInvoiceStatus({ ...base, today: "2026-05-11" })).toBe("OVERDUE");
  });
  it("is PARTIALLY_PAID when part is paid and not yet due", () => {
    expect(deriveInvoiceStatus({ ...base, amountPaidMinor: 4000, balanceMinor: 6000 })).toBe("PARTIALLY_PAID");
  });
  it("is OVERDUE when partially paid but past due", () => {
    expect(deriveInvoiceStatus({ ...base, amountPaidMinor: 4000, balanceMinor: 6000, today: "2026-06-01" })).toBe("OVERDUE");
  });
  it("is PAID only when the balance reaches zero", () => {
    expect(deriveInvoiceStatus({ ...base, amountPaidMinor: 9999, balanceMinor: 1 })).toBe("PARTIALLY_PAID");
    expect(deriveInvoiceStatus({ ...base, amountPaidMinor: 10000, balanceMinor: 0, today: "2026-07-01" })).toBe("PAID");
  });
  it("respects DRAFT and CANCELLED lifecycle states", () => {
    expect(deriveInvoiceStatus({ ...base, status: "DRAFT", today: "2027-01-01" })).toBe("DRAFT");
    expect(deriveInvoiceStatus({ ...base, status: "CANCELLED", today: "2027-01-01" })).toBe("CANCELLED");
  });
});

describe("invoice numbering", () => {
  it("formats and advances sequences", () => {
    expect(formatInvoiceNumber("INV-", 7)).toBe("INV-0007");
    expect(nextNumberAfter("INV-0007", "INV-")).toBe(8);
    expect(nextNumberAfter("INV-12345", "INV-")).toBe(12346);
  });
  it("ignores custom numbers", () => {
    expect(nextNumberAfter("2026/ACME/1", "INV-")).toBeNull();
    expect(nextNumberAfter("INV-12A", "INV-")).toBeNull();
  });
});
