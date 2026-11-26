export const CLIENT_STATUSES = ["LEAD", "ACTIVE", "INACTIVE", "ARCHIVED"] as const;
export type ClientStatus = (typeof CLIENT_STATUSES)[number];

export const PROPOSAL_STATUSES = ["DRAFT", "SENT", "VIEWED", "ACCEPTED", "REJECTED", "EXPIRED"] as const;
export type ProposalStatus = (typeof PROPOSAL_STATUSES)[number];
/** Proposals still in play (counted as "active proposal value"). */
export const OPEN_PROPOSAL_STATUSES: ProposalStatus[] = ["DRAFT", "SENT", "VIEWED"];

/** Lifecycle status stored in the DB. */
export const INVOICE_STORED_STATUSES = ["DRAFT", "SENT", "CANCELLED"] as const;
export type InvoiceStoredStatus = (typeof INVOICE_STORED_STATUSES)[number];
/** Status shown to users – derived from stored status, balance and due date. */
export const INVOICE_STATUSES = ["DRAFT", "SENT", "PARTIALLY_PAID", "PAID", "OVERDUE", "CANCELLED"] as const;
export type InvoiceStatus = (typeof INVOICE_STATUSES)[number];

export const PAYMENT_METHODS = ["BANK_TRANSFER", "CASH", "CARD", "MOBILE_MONEY", "CHEQUE", "PAYPAL", "OTHER"] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const FOLLOWUP_CATEGORIES = ["PROPOSAL", "INVOICE", "CLIENT", "GENERAL"] as const;
export type FollowUpCategory = (typeof FOLLOWUP_CATEGORIES)[number];
export const FOLLOWUP_PRIORITIES = ["LOW", "MEDIUM", "HIGH"] as const;
export type FollowUpPriority = (typeof FOLLOWUP_PRIORITIES)[number];
export const FOLLOWUP_STATUSES = ["PENDING", "COMPLETED", "SNOOZED"] as const;
export type FollowUpStatus = (typeof FOLLOWUP_STATUSES)[number];

export const LABELS: Record<string, string> = {
  LEAD: "Lead",
  ACTIVE: "Active",
  INACTIVE: "Inactive",
  ARCHIVED: "Archived",
  DRAFT: "Draft",
  SENT: "Sent",
  VIEWED: "Viewed",
  ACCEPTED: "Accepted",
  REJECTED: "Rejected",
  EXPIRED: "Expired",
  PARTIALLY_PAID: "Partially paid",
  PAID: "Paid",
  OVERDUE: "Overdue",
  CANCELLED: "Cancelled",
  BANK_TRANSFER: "Bank transfer",
  CASH: "Cash",
  CARD: "Card",
  MOBILE_MONEY: "Mobile money",
  CHEQUE: "Cheque",
  PAYPAL: "PayPal",
  OTHER: "Other",
  PROPOSAL: "Proposal follow-up",
  INVOICE: "Invoice payment",
  CLIENT: "Client communication",
  GENERAL: "General reminder",
  LOW: "Low",
  MEDIUM: "Medium",
  HIGH: "High",
  PENDING: "Pending",
  COMPLETED: "Completed",
  SNOOZED: "Snoozed",
};

export const label = (v: string) => LABELS[v] ?? v;

export const PAGE_SIZE = 20;

export const COUNTRIES = [
  "Nigeria",
  "United States",
  "United Kingdom",
  "Canada",
  "Ghana",
  "Kenya",
  "South Africa",
  "Germany",
  "France",
  "Netherlands",
  "Ireland",
  "United Arab Emirates",
  "India",
  "Australia",
  "Other",
];
