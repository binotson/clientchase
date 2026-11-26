import type { InvoiceStatus } from "./constants";

/**
 * Derive the user-facing invoice status from the stored lifecycle status
 * (DRAFT | SENT | CANCELLED), the outstanding balance and the due date.
 *
 * Invariants maintained by the server actions:
 *  - Recording a payment on a DRAFT invoice moves it to SENT, so DRAFT invoices never have payments.
 *  - Invoices with payments cannot be cancelled.
 *
 * Rules:
 *  - PAID only when the outstanding balance is exactly zero.
 *  - OVERDUE when the due date (in the user's zone) has passed and a balance remains.
 *  - PARTIALLY_PAID when part has been paid, balance remains and it is not yet overdue.
 */
export function deriveInvoiceStatus(input: {
  status: string;
  amountPaidMinor: number;
  balanceMinor: number;
  dueDate: string;
  today: string;
}): InvoiceStatus {
  if (input.status === "CANCELLED") return "CANCELLED";
  if (input.status === "DRAFT") return "DRAFT";
  if (input.balanceMinor <= 0) return "PAID";
  if (input.dueDate < input.today) return "OVERDUE";
  if (input.amountPaidMinor > 0) return "PARTIALLY_PAID";
  return "SENT";
}

/** Prisma `where` fragments matching each derived status (`today` = YYYY-MM-DD in user's zone). */
export function invoiceStatusWhere(status: InvoiceStatus, today: string) {
  switch (status) {
    case "CANCELLED":
      return { status: "CANCELLED" };
    case "DRAFT":
      return { status: "DRAFT" };
    case "PAID":
      return { status: "SENT", balanceMinor: { lte: 0 } };
    case "OVERDUE":
      return { status: "SENT", balanceMinor: { gt: 0 }, dueDate: { lt: today } };
    case "PARTIALLY_PAID":
      return { status: "SENT", balanceMinor: { gt: 0 }, amountPaidMinor: { gt: 0 }, dueDate: { gte: today } };
    case "SENT":
      return { status: "SENT", balanceMinor: { gt: 0 }, amountPaidMinor: 0, dueDate: { gte: today } };
  }
}
