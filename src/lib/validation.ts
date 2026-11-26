import { z } from "zod";
import {
  CLIENT_STATUSES,
  FOLLOWUP_CATEGORIES,
  FOLLOWUP_PRIORITIES,
  INVOICE_STORED_STATUSES,
  PAYMENT_METHODS,
  PROPOSAL_STATUSES,
} from "./constants";
import { CURRENCIES, parseMoneyToMinor } from "./money";
import { DATE_FORMATS, isValidIsoDate, isValidTimeZone } from "./dates";

const text = (max: number) => z.string().trim().max(max, `Must be at most ${max} characters`);
const required = (max: number, msg = "This field is required") => text(max).min(1, msg);
const optionalId = z
  .string()
  .trim()
  .max(64)
  .transform((v) => (v === "" || v === "none" ? null : v))
  .nullable()
  .optional()
  .transform((v) => v ?? null);

const isoDate = z.string().trim().refine(isValidIsoDate, "Enter a valid date");
const optionalIsoDate = z
  .string()
  .trim()
  .optional()
  .transform((v) => (v ? v : null))
  .refine((v) => v === null || isValidIsoDate(v), "Enter a valid date");

/** Positive money amount, entered as decimal text, output as integer minor units. */
const money = z
  .string()
  .trim()
  .min(1, "Enter an amount")
  .transform((v, ctx) => {
    const minor = parseMoneyToMinor(v);
    if (minor === null) {
      ctx.addIssue({ code: "custom", message: "Enter a valid amount (up to 2 decimal places)" });
      return z.NEVER;
    }
    return minor;
  })
  .refine((v) => v > 0, "Amount must be greater than zero");

const email = z
  .string()
  .trim()
  .max(200)
  .refine((v) => v === "" || z.email().safeParse(v).success, "Enter a valid email address");

export const currencySchema = z.enum(CURRENCIES, { message: "Choose a currency" });

export const onboardingSchema = z.object({
  fullName: required(120, "Enter your full name"),
  businessName: required(160, "Enter your business or freelancer name"),
  country: required(80, "Choose your country"),
  currency: currencySchema,
  timeZone: z.string().refine(isValidTimeZone, "Choose a valid time zone"),
});

export const profileSchema = z.object({
  fullName: required(120, "Enter your full name"),
  businessName: required(160, "Enter your business name"),
  businessAddress: text(500),
  phone: text(40),
  country: text(80),
  paymentInstructions: text(1000),
});

export const preferencesSchema = z.object({
  currency: currencySchema,
  timeZone: z.string().refine(isValidTimeZone, "Choose a valid time zone"),
  dateFormat: z.enum(DATE_FORMATS),
  theme: z.enum(["light", "dark", "system"]),
  invoicePrefix: text(12).regex(/^[A-Za-z0-9\-_/]*$/, "Letters, numbers, - _ / only"),
});

export const clientSchema = z.object({
  name: required(160, "Enter the client's name"),
  company: text(160),
  email,
  phone: text(40),
  country: text(80),
  address: text(500),
  notes: text(5000),
  status: z.enum(CLIENT_STATUSES),
});

export const proposalSchema = z.object({
  title: required(200, "Enter a proposal title"),
  clientId: required(64, "Choose a client"),
  description: text(5000),
  amount: money,
  currency: currencySchema,
  status: z.enum(PROPOSAL_STATUSES),
  expiresOn: optionalIsoDate,
  followUpOn: optionalIsoDate,
  notes: text(5000),
});

export const invoiceSchema = z
  .object({
    number: required(40, "Enter an invoice number").regex(/^[A-Za-z0-9\-_/#.]+$/, "Letters, numbers and - _ / # . only"),
    clientId: required(64, "Choose a client"),
    title: required(200, "Enter an invoice title"),
    description: text(5000),
    amount: money,
    currency: currencySchema,
    status: z.enum(INVOICE_STORED_STATUSES),
    issueDate: isoDate,
    dueDate: isoDate,
    notes: text(5000),
  })
  .refine((v) => v.dueDate >= v.issueDate, { path: ["dueDate"], message: "Due date cannot be before the issue date" });

export const paymentSchema = z.object({
  invoiceId: required(64),
  amount: money,
  paidOn: isoDate,
  method: z.enum(PAYMENT_METHODS),
  reference: text(120),
  notes: text(1000),
});

export const followUpSchema = z.object({
  title: required(200, "Enter a title"),
  description: text(2000),
  category: z.enum(FOLLOWUP_CATEGORIES),
  priority: z.enum(FOLLOWUP_PRIORITIES),
  clientId: optionalId,
  proposalId: optionalId,
  invoiceId: optionalId,
  dueDate: isoDate,
  dueTime: z
    .string()
    .trim()
    .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Enter a valid time")
    .default("09:00"),
});

export const rescheduleSchema = z.object({
  id: required(64),
  dueDate: isoDate,
  dueTime: z.string().trim().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Enter a valid time"),
  snooze: z.enum(["true", "false"]).optional(),
});

export const templateSchema = z.object({
  id: required(64),
  name: required(120, "Enter a template name"),
  subject: text(200),
  body: required(5000, "The message cannot be empty"),
});

export type ActionState = {
  ok: boolean;
  message?: string;
  fieldErrors?: Record<string, string[] | undefined>;
  values?: Record<string, string>;
};

export const initialActionState: ActionState = { ok: false };

export function formToObject(formData: FormData): Record<string, string> {
  const obj: Record<string, string> = {};
  for (const [k, v] of formData.entries()) {
    if (typeof v === "string" && !k.startsWith("$ACTION")) obj[k] = v;
  }
  return obj;
}

export function validationFailure(error: z.ZodError, values: Record<string, string>): ActionState {
  return {
    ok: false,
    message: "Please correct the highlighted fields.",
    fieldErrors: z.flattenError(error).fieldErrors as Record<string, string[] | undefined>,
    values,
  };
}
