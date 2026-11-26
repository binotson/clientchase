/** Default message templates and a tiny, safe {{variable}} renderer (plain text only). */

export const TEMPLATE_VARIABLES = [
  "client_name",
  "invoice_number",
  "invoice_title",
  "amount",
  "balance",
  "due_date",
  "proposal_title",
  "business_name",
  "sender_name",
] as const;
export type TemplateVariable = (typeof TEMPLATE_VARIABLES)[number];

export type DefaultTemplate = { key: string; name: string; subject: string; body: string };

export const DEFAULT_TEMPLATES: DefaultTemplate[] = [
  {
    key: "proposal_followup_initial",
    name: "Initial proposal follow-up",
    subject: "Following up on {{proposal_title}}",
    body: `Hi {{client_name}},

I hope you're doing well. I wanted to follow up on the proposal I sent for "{{proposal_title}}" ({{amount}}).

Please let me know if you have any questions or would like to adjust anything. I'm happy to set up a quick call to walk through the details.

Best regards,
{{sender_name}}
{{business_name}}`,
  },
  {
    key: "proposal_reminder_friendly",
    name: "Friendly proposal reminder",
    subject: "Quick check-in: {{proposal_title}}",
    body: `Hi {{client_name}},

Just a friendly reminder about the proposal for "{{proposal_title}}". I know things get busy, so I wanted to make sure it didn't slip through the cracks.

If the timing isn't right, no problem at all — just let me know and I'll check back later.

Kind regards,
{{sender_name}}
{{business_name}}`,
  },
  {
    key: "invoice_due",
    name: "Invoice due reminder",
    subject: "Invoice {{invoice_number}} due on {{due_date}}",
    body: `Hi {{client_name}},

This is a courtesy reminder that invoice {{invoice_number}} for {{amount}} is due on {{due_date}}.

If you've already arranged payment, thank you — please disregard this message.

Best regards,
{{sender_name}}
{{business_name}}`,
  },
  {
    key: "invoice_overdue_first",
    name: "First overdue invoice reminder",
    subject: "Invoice {{invoice_number}} is now past due",
    body: `Hi {{client_name}},

I hope all is well. Our records show that invoice {{invoice_number}} was due on {{due_date}}, and an outstanding balance of {{balance}} remains.

Could you please let me know when I can expect payment? If there's any issue with the invoice, I'm happy to help resolve it.

Thank you,
{{sender_name}}
{{business_name}}`,
  },
  {
    key: "invoice_overdue_second",
    name: "Second overdue invoice reminder",
    subject: "Second reminder: invoice {{invoice_number}}",
    body: `Hi {{client_name}},

I'm following up on invoice {{invoice_number}}, which was due on {{due_date}}. The outstanding balance is {{balance}}.

I'd appreciate it if you could arrange payment at your earliest convenience, or reply with an expected payment date so I can update my records.

Many thanks,
{{sender_name}}
{{business_name}}`,
  },
  {
    key: "invoice_final",
    name: "Final payment reminder",
    subject: "Final reminder: invoice {{invoice_number}}",
    body: `Hi {{client_name}},

This is a final reminder regarding invoice {{invoice_number}}, due on {{due_date}}, with an outstanding balance of {{balance}}.

I value our working relationship and would like to resolve this promptly. Please arrange payment or contact me within the next 7 days so we can agree on a way forward.

Sincerely,
{{sender_name}}
{{business_name}}`,
  },
  {
    key: "client_checkin",
    name: "General client check-in",
    subject: "Checking in",
    body: `Hi {{client_name}},

I hope you're doing well! I wanted to check in and see how things are going on your end.

If there's anything I can help with — new projects, updates or questions — I'd be glad to hear from you.

Warm regards,
{{sender_name}}
{{business_name}}`,
  },
];

/** Replace {{variable}} placeholders. Unknown or missing variables are left visible so users notice them. */
export function renderTemplate(text: string, vars: Partial<Record<TemplateVariable, string>>): string {
  return text.replace(/\{\{\s*([a-z_]+)\s*\}\}/g, (match, name: string) => {
    const value = vars[name as TemplateVariable];
    return value !== undefined && value !== "" ? value : match;
  });
}
