import { describe, expect, it } from "vitest";
import { DEFAULT_TEMPLATES, renderTemplate } from "@/lib/templates";
import { csvCell, toCsv } from "@/lib/csv";
import { monthsBetween, resolveRange } from "@/lib/report-range";
import { safeNext } from "@/lib/safe-redirect";
import { detectImageType } from "@/lib/server/uploads";
import { toWinAnsi } from "@/lib/server/invoice-pdf";
import { clientSchema, invoiceSchema, paymentSchema } from "@/lib/validation";

describe("templates", () => {
  it("fills variables and leaves unknown ones visible", () => {
    expect(renderTemplate("Hi {{client_name}}, {{ amount }} due {{due_date}}", { client_name: "Ada", amount: "₦5,000.00" })).toBe(
      "Hi Ada, ₦5,000.00 due {{due_date}}",
    );
  });
  it("ships all seven required templates", () => {
    expect(DEFAULT_TEMPLATES.map((t) => t.key)).toEqual([
      "proposal_followup_initial",
      "proposal_reminder_friendly",
      "invoice_due",
      "invoice_overdue_first",
      "invoice_overdue_second",
      "invoice_final",
      "client_checkin",
    ]);
  });
});

describe("csv", () => {
  it("escapes quotes, commas and newlines", () => {
    expect(csvCell('He said "hi", then left\n')).toBe('"He said ""hi"", then left\n"');
  });
  it("neutralises spreadsheet formulas", () => {
    expect(csvCell("+1")).toBe("'+1");
    expect(csvCell("@SUM(A1)")).toBe("'@SUM(A1)");
    expect(csvCell("=1+1")).toBe("'=1+1");
  });
  it("adds a BOM and CRLF line endings", () => {
    expect(toCsv(["a", "b"], [[1, "x"]])).toBe("﻿a,b\r\n1,x\r\n");
  });
});

describe("report ranges", () => {
  const today = "2026-03-15";
  it("resolves presets", () => {
    expect(resolveRange("this_month", today)).toMatchObject({ from: "2026-03-01", to: "2026-03-15" });
    expect(resolveRange("last_month", today)).toMatchObject({ from: "2026-02-01", to: "2026-02-28" });
    expect(resolveRange("last_3_months", today)).toMatchObject({ from: "2026-01-01", to: today });
    expect(resolveRange("last_6_months", today)).toMatchObject({ from: "2025-10-01", to: today });
    expect(resolveRange("this_year", today)).toMatchObject({ from: "2026-01-01", to: today });
  });
  it("handles custom ranges, including swapped bounds and bad input", () => {
    expect(resolveRange("custom", today, "2026-02-10", "2026-01-05")).toMatchObject({ from: "2026-01-05", to: "2026-02-10" });
    expect(resolveRange("custom", today, "nope", "2026-01-05")).toMatchObject({ preset: "this_month" });
  });
  it("lists months", () => {
    expect(monthsBetween("2025-11-20", "2026-02-02")).toEqual(["2025-11", "2025-12", "2026-01", "2026-02"]);
  });
});

describe("security helpers", () => {
  it("prevents open redirects", () => {
    expect(safeNext("/invoices")).toBe("/invoices");
    expect(safeNext("//evil.com")).toBe("/overview");
    expect(safeNext("https://evil.com")).toBe("/overview");
    expect(safeNext("/\\evil.com")).toBe("/overview");
  });
  it("detects image types by magic bytes", () => {
    expect(detectImageType(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0]))).toBe("image/png");
    expect(detectImageType(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))).toBe("image/jpeg");
    expect(detectImageType(new TextEncoder().encode("<svg onload=alert(1)>"))).toBeNull();
  });
  it("makes PDF text WinAnsi-safe", () => {
    expect(toWinAnsi("₦5,000 – “thanks” …")).toBe('NGN 5,000 - "thanks" ...');
    expect(toWinAnsi("emoji 🎉")).toBe("emoji ??");
  });
});

describe("validation", () => {
  const validInvoice = {
    number: "INV-0001",
    clientId: "c1",
    title: "Logo",
    description: "",
    amount: "1,500.00",
    currency: "NGN",
    status: "SENT",
    issueDate: "2026-01-01",
    dueDate: "2026-01-15",
    notes: "",
  };
  it("converts invoice amounts to minor units", () => {
    const r = invoiceSchema.safeParse(validInvoice);
    expect(r.success && r.data.amount).toBe(150000);
  });
  it("rejects due dates before issue dates, zero amounts and unsupported currencies", () => {
    expect(invoiceSchema.safeParse({ ...validInvoice, dueDate: "2025-12-31" }).success).toBe(false);
    expect(invoiceSchema.safeParse({ ...validInvoice, amount: "0" }).success).toBe(false);
    expect(invoiceSchema.safeParse({ ...validInvoice, currency: "EUR" }).success).toBe(false);
  });
  it("validates payments and clients", () => {
    const payment = { invoiceId: "i", amount: "10", paidOn: "2026-01-02", method: "CASH", reference: "", notes: "" };
    expect(paymentSchema.safeParse(payment).success).toBe(true);
    expect(paymentSchema.safeParse({ ...payment, amount: "-10" }).success).toBe(false);
    expect(clientSchema.safeParse({ name: "", company: "", email: "x", phone: "", country: "", address: "", notes: "", status: "ACTIVE" }).success).toBe(false);
  });
});
