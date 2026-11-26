import { expect, test, type Browser, type BrowserContext, type Page } from "@playwright/test";
import { fieldLabel, clearEmulatorAccounts, completeOnboarding, EMULATOR, expectNoHorizontalOverflow, fill, PROJECT, signIn, signUp, uniqueEmail } from "./helpers";

/**
 * Full user journey against the real app (Auth emulator + PostgreSQL test database).
 * Tests share state and run in order.
 */
test.describe.configure({ mode: "serial" });

const PASSWORD = "CorrectHorse42!";
const NEW_PASSWORD = "BatteryStaple77!";
const userA = { name: "Amaka Obi", email: uniqueEmail("amaka"), password: PASSWORD };
const userB = { name: "Ben Carter", email: uniqueEmail("ben"), password: PASSWORD };

let ctxA: BrowserContext;
let pageA: Page;
const ids: { client?: string; overdueInvoice?: string; futureInvoice?: string; proposal?: string } = {};

async function newContext(browser: Browser) {
  const ctx = await browser.newContext();
  await ctx.grantPermissions(["clipboard-read", "clipboard-write"]);
  return ctx;
}

test.beforeAll(async ({ browser }) => {
  await clearEmulatorAccounts();
  ctxA = await newContext(browser);
  pageA = await ctxA.newPage();
});

test.afterAll(async () => {
  await ctxA?.close();
});

test("unauthenticated visitors are kept out of the app and APIs", async ({ page, request }) => {
  await page.goto("/overview");
  await expect(page).toHaveURL(/\/login\?next=%2Foverview/);
  expect((await request.get("/api/export/clients")).status()).toBe(401);
  expect((await request.get("/api/invoices/anything/pdf")).status()).toBe(401);
  // Session endpoint rejects cross-site requests and garbage tokens.
  const cross = await request.post("/api/auth/session", { headers: { Origin: "https://evil.example" }, data: { idToken: "x".repeat(40) } });
  expect(cross.status()).toBe(403);
  const forged = await request.post("/api/auth/session", { headers: { Origin: "http://localhost:3100" }, data: { idToken: "x".repeat(40) } });
  expect(forged.status()).toBe(401);
  // A forged session cookie is not accepted.
  await page.context().addCookies([{ name: "__session", value: "forged", url: "http://localhost:3100" }]);
  await page.goto("/overview");
  await expect(page).toHaveURL(/\/login/);
});

test("registration and onboarding lead to an empty dashboard", async () => {
  await signUp(pageA, userA);
  await expect(pageA.getByLabel("Full name")).toHaveValue(userA.name);
  await completeOnboarding(pageA, { business: "Obi Studio", currency: "NGN", timeZone: "Africa/Lagos" });
  await expect(pageA.getByRole("heading", { name: /Welcome, Amaka/ })).toBeVisible();
  await expect(pageA.getByText("Add your first client")).toBeVisible();
});

test("client CRUD, search and filter", async () => {
  await pageA.goto("/clients");
  await expect(pageA.getByText("Add your first client")).toBeVisible();
  await pageA.goto("/clients/new");
  await fill(pageA, "Client name", "Chidi Okafor");
  await fill(pageA, "Company", "Okafor Logistics");
  await fill(pageA, "Email", "chidi@okafor.example");
  await fill(pageA, "Phone", "+234 800 000 0000");
  await pageA.getByLabel(fieldLabel("Status")).selectOption("ACTIVE");
  await pageA.getByRole("button", { name: "Add client" }).click();
  await pageA.waitForURL(/\/clients\/(?!new)[a-z0-9]+(\?|$)/);
  ids.client = pageA.url().split("/clients/")[1].split("?")[0];
  await expect(pageA.getByRole("heading", { name: /Chidi Okafor/ })).toBeVisible();

  // Validation error
  await pageA.goto("/clients/new");
  await fill(pageA, "Email", "not-an-email");
  await pageA.getByRole("button", { name: "Add client" }).click();
  await expect(pageA.getByText("Enter the client's name")).toBeVisible();
  await expect(pageA.getByText("Enter a valid email address")).toBeVisible();

  // Second client, then delete it
  await fill(pageA, "Client name", "Temp Client");
  await fill(pageA, "Email", "");
  await pageA.getByRole("button", { name: "Add client" }).click();
  await pageA.waitForURL(/\/clients\/(?!new)[a-z0-9]+/);
  await pageA.getByRole("button", { name: "Delete" }).click();
  await pageA.getByRole("dialog").getByRole("button", { name: "Delete" }).click();
  await pageA.waitForURL(/\/clients(\?|$)/);

  // Edit
  await pageA.goto(`/clients/${ids.client}/edit`);
  await fill(pageA, "Notes", "Prefers WhatsApp.");
  await pageA.getByRole("button", { name: "Save changes" }).click();
  await pageA.waitForURL(new RegExp(`/clients/${ids.client}`));
  await expect(pageA.getByText("Prefers WhatsApp.")).toBeVisible();

  // Search + filter
  await pageA.goto("/clients?q=okafor");
  await expect(pageA.getByRole("link", { name: "Chidi Okafor" }).filter({ visible: true }).first()).toBeVisible();
  await pageA.goto("/clients?q=zzz-nothing");
  await expect(pageA.getByText("No matching clients")).toBeVisible();
  await pageA.goto("/clients?status=LEAD");
  await expect(pageA.getByText("No matching clients")).toBeVisible();
  await expect(pageA.getByText("Temp Client")).toHaveCount(0);
});

test("proposal CRUD and status changes", async () => {
  await pageA.goto(`/proposals/new?clientId=${ids.client}`);
  await fill(pageA, "Proposal title", "Fleet tracking dashboard");
  await fill(pageA, "Amount", "500,000");
  await fill(pageA, "Follow-up date", "2030-01-05");
  await pageA.getByRole("button", { name: "Create proposal" }).click();
  await pageA.waitForURL(/\/proposals\/(?!new)[a-z0-9]+/);
  ids.proposal = pageA.url().split("/proposals/")[1].split("?")[0];
  await expect(pageA.getByText("₦500,000.00").filter({ visible: true }).first()).toBeVisible();

  await pageA.getByLabel(fieldLabel("Status")).selectOption("SENT");
  await pageA.getByRole("button", { name: "Update" }).click();
  await expect(pageA.getByText("Marked as sent.")).toBeVisible();

  await pageA.goto(`/proposals/${ids.proposal}/edit`);
  await fill(pageA, "Amount", "450000.50");
  await pageA.getByRole("button", { name: "Save changes" }).click();
  await pageA.waitForURL(new RegExp(`/proposals/${ids.proposal}`));
  await expect(pageA.getByText("₦450,000.50").filter({ visible: true }).first()).toBeVisible();

  await pageA.goto("/proposals");
  await expect(pageA.getByText("Fleet tracking dashboard").filter({ visible: true }).first()).toBeVisible();
  await pageA.goto("/proposals?status=REJECTED");
  await expect(pageA.getByText("No matching proposals")).toBeVisible();

  // The follow-up date created a reminder
  await pageA.goto("/follow-ups");
  await expect(pageA.getByText("Follow up on proposal: Fleet tracking dashboard")).toBeVisible();

  await pageA.goto(`/proposals/${ids.proposal}`);
  await pageA.getByLabel(fieldLabel("Status")).selectOption("ACCEPTED");
  await pageA.getByRole("button", { name: "Update" }).click();
  await expect(pageA.getByText("Marked as accepted.")).toBeVisible();
});

test("invoices: overdue detection, partial payments, overpayment guard, paid status", async () => {
  await pageA.goto(`/invoices/new?clientId=${ids.client}`);
  await expect(pageA.getByLabel(fieldLabel("Invoice number"))).toHaveValue("INV-0001");
  await fill(pageA, "Invoice title", "Phase 1 build");
  await fill(pageA, "Amount", "150000");
  await fill(pageA, "Issue date", "2026-01-01");
  await fill(pageA, "Due date", "2026-01-15");
  await pageA.getByRole("button", { name: "Create invoice" }).click();
  await pageA.waitForURL(/\/invoices\/(?!new)[a-z0-9]+/);
  ids.overdueInvoice = pageA.url().split("/invoices/")[1].split("?")[0];
  await expect(pageA.getByRole("heading", { name: /INV-0001/ }).getByText("Overdue")).toBeVisible();

  // Partial payment
  await pageA.getByRole("button", { name: "Record payment" }).click();
  const dialog = pageA.getByRole("dialog");
  await dialog.getByLabel("Amount (NGN)").fill("50000");
  await dialog.getByLabel("Payment date").fill("2026-02-01");
  await dialog.getByLabel("Transaction reference").fill("TRX-001");
  await dialog.getByRole("button", { name: "Record payment" }).click();
  await expect(pageA.getByText("Payment of ₦50,000.00 recorded.")).toBeVisible();
  await expect(pageA.getByText("33% paid")).toBeVisible();
  // Still overdue: balance remains past the due date
  await expect(pageA.getByRole("heading", { name: /INV-0001/ }).getByText("Overdue")).toBeVisible();

  // Overpayment is rejected
  await pageA.getByRole("button", { name: "Record payment" }).click();
  await dialog.getByLabel("Amount (NGN)").fill("200000");
  await dialog.getByLabel("Payment date").fill("2026-02-02");
  await dialog.getByRole("button", { name: "Record payment" }).click();
  await expect(dialog.getByText(/exceeds the outstanding balance of ₦100,000.00/)).toBeVisible();

  // Pay the rest
  await dialog.getByLabel("Amount (NGN)").fill("100000");
  await dialog.getByRole("button", { name: "Record payment" }).click();
  await expect(pageA.getByText("Payment of ₦100,000.00 recorded.")).toBeVisible();
  await expect(pageA.getByRole("heading", { name: /INV-0001/ }).getByText("Paid")).toBeVisible();
  await expect(pageA.getByText("100% paid")).toBeVisible();
  await expect(pageA.getByRole("button", { name: "Record payment" })).toHaveCount(0);

  // Second invoice due in the future (outstanding, not overdue)
  await pageA.goto(`/invoices/new?clientId=${ids.client}`);
  await expect(pageA.getByLabel(fieldLabel("Invoice number"))).toHaveValue("INV-0002");
  await fill(pageA, "Invoice title", "Phase 2 build");
  await fill(pageA, "Amount", "80000");
  await fill(pageA, "Issue date", "2026-02-01");
  await fill(pageA, "Due date", "2030-12-31");
  await pageA.getByRole("button", { name: "Create invoice" }).click();
  await pageA.waitForURL(/\/invoices\/(?!new)[a-z0-9]+/);
  ids.futureInvoice = pageA.url().split("/invoices/")[1].split("?")[0];
  await expect(pageA.getByRole("heading", { name: /INV-0002/ }).getByText("Sent")).toBeVisible();

  // Duplicate invoice numbers are rejected
  await pageA.goto(`/invoices/new?clientId=${ids.client}`);
  await fill(pageA, "Invoice number", "INV-0001");
  await fill(pageA, "Invoice title", "Dup");
  await fill(pageA, "Amount", "10");
  await pageA.getByRole("button", { name: "Create invoice" }).click();
  await expect(pageA.getByText("You already have an invoice with this number")).toBeVisible();

  // Can't reduce an amount below what's been paid
  await pageA.goto(`/invoices/${ids.overdueInvoice}/edit`);
  await fill(pageA, "Amount", "1000");
  await pageA.getByRole("button", { name: "Save changes" }).click();
  await expect(pageA.getByText(/can't be less than the ₦150,000.00 already paid/)).toBeVisible();

  // Filters
  await pageA.goto("/invoices?status=PAID");
  await expect(pageA.getByRole("link", { name: "INV-0001" }).filter({ visible: true }).first()).toBeVisible();
  await expect(pageA.getByRole("link", { name: "INV-0002" })).toHaveCount(0);
  await pageA.goto("/invoices?status=OVERDUE");
  await expect(pageA.getByText("No matching invoices")).toBeVisible();
});

test("invoice PDF and CSV exports", async () => {
  const pdf = await pageA.request.get(`/api/invoices/${ids.overdueInvoice}/pdf`);
  expect(pdf.status()).toBe(200);
  expect(pdf.headers()["content-type"]).toContain("application/pdf");
  const body = await pdf.body();
  expect(body.subarray(0, 5).toString()).toBe("%PDF-");
  expect(body.length).toBeGreaterThan(1500);

  const invoicesCsv = await pageA.request.get("/api/export/invoices");
  expect(invoicesCsv.status()).toBe(200);
  const text = await invoicesCsv.text();
  expect(text).toContain("INV-0001");
  expect(text).toContain("150000.00");
  expect(text).toContain("PAID");

  const payments = await (await pageA.request.get("/api/export/payments")).text();
  expect(payments).toContain("TRX-001");
  const clients = await (await pageA.request.get("/api/export/clients")).text();
  expect(clients).toContain("Chidi Okafor");
  const proposals = await (await pageA.request.get("/api/export/proposals")).text();
  expect(proposals).toContain("Fleet tracking dashboard");
});

test("follow-ups: create, complete, snooze", async () => {
  await pageA.goto(`/follow-ups/new?clientId=${ids.client}&invoiceId=${ids.futureInvoice}&category=INVOICE`);
  await expect(pageA.getByLabel(fieldLabel("Title"))).toHaveValue("Chase payment for invoice INV-0002");
  await fill(pageA, "Due date", "2026-01-02");
  await fill(pageA, "Time", "10:30");
  await pageA.getByRole("button", { name: "Schedule follow-up" }).click();
  await pageA.waitForURL(/\/follow-ups(\?|$)/);
  const overdue = pageA.getByRole("region", { name: "Overdue" });
  await expect(overdue.getByText("Chase payment for invoice INV-0002")).toBeVisible();

  // Notification indicator reflects it
  await expect(pageA.getByRole("button", { name: /Notifications \([1-9]/ })).toBeVisible();

  await pageA.goto("/follow-ups/new");
  await fill(pageA, "Title", "Check in with Chidi");
  await pageA.getByRole("button", { name: "Schedule follow-up" }).click();
  await pageA.waitForURL(/\/follow-ups(\?|$)/);
  await expect(pageA.getByRole("region", { name: "Upcoming" }).getByText("Check in with Chidi")).toBeVisible();

  // Complete the overdue one
  const row = overdue.locator("li", { hasText: "Chase payment for invoice INV-0002" });
  await row.getByRole("button", { name: "Mark follow-up done" }).click();
  await expect(pageA.getByText("Marked as done.")).toBeVisible();
  await expect(pageA.getByRole("region", { name: "Recently completed" }).getByText("Chase payment for invoice INV-0002")).toBeVisible();

  // Snooze the upcoming one
  const up = pageA.getByRole("region", { name: "Upcoming" }).locator("li", { hasText: "Check in with Chidi" });
  await up.getByRole("button", { name: "More actions" }).click();
  await pageA.getByRole("menuitem", { name: /Snooze 3 days/ }).click();
  await expect(pageA.getByText("Snoozed for 3 days.")).toBeVisible();
  await expect(pageA.getByRole("region", { name: "Upcoming" }).locator("li", { hasText: "Check in with Chidi" }).getByText("Snoozed")).toBeVisible();
});

test("message templates: preview with record data and copy to clipboard", async () => {
  await pageA.goto(`/follow-ups/templates?invoiceId=${ids.futureInvoice}`);
  const preview = pageA.getByTestId("template-preview");
  await expect(preview).toContainText("Hi Chidi Okafor");
  await expect(preview).toContainText("INV-0002");
  await expect(preview).toContainText("₦80,000.00");
  await expect(preview).toContainText("Obi Studio");

  await pageA.getByRole("button", { name: "Copy message" }).click();
  const clip = await pageA.evaluate(() => navigator.clipboard.readText());
  expect(clip).toContain("Hi Chidi Okafor");
  expect(clip).not.toContain("{{client_name}}");

  // Edit and save a template
  await pageA.getByRole("button", { name: "General client check-in" }).click();
  await pageA.getByLabel("Message").fill("Hello {{client_name}}, quick check-in from {{business_name}}.");
  await pageA.getByRole("button", { name: "Save template" }).click();
  await expect(pageA.getByText("Template saved.")).toBeVisible();
  await pageA.reload();
  await pageA.getByRole("button", { name: "General client check-in" }).click();
  await expect(pageA.getByLabel("Message")).toHaveValue("Hello {{client_name}}, quick check-in from {{business_name}}.");
});

test("dashboard figures come from real records", async () => {
  await pageA.goto("/overview");
  const card = (label: string) => pageA.locator("div.rounded-xl", { has: pageA.getByText(label, { exact: true }) }).first();
  await expect(card("Paid")).toContainText("₦150,000.00");
  await expect(card("Outstanding")).toContainText("₦80,000.00");
  await expect(card("Overdue")).toContainText("₦0.00");
  await expect(card("Total clients")).toContainText("1");
  await expect(card("Active clients")).toContainText("1");
  await expect(card("Active proposals")).toContainText("₦0.00"); // the only proposal was accepted
  await expect(pageA.getByText(/Payment of ₦100,000.00 recorded on INV-0001/)).toBeVisible();

  await pageA.goto("/reports?range=custom&from=2026-01-01&to=2026-12-31");
  await expect(pageA.locator("div.rounded-xl", { has: pageA.getByText("Revenue recorded", { exact: true }) }).first()).toContainText("₦150,000.00");
  await expect(pageA.locator("div.rounded-xl", { has: pageA.getByText("Proposal acceptance", { exact: true }) }).first()).toContainText("100%");
});

test("settings: profile and preferences persist", async () => {
  await pageA.goto("/settings");
  await fill(pageA, "Payment instructions", "Bank: Example Bank\nAccount: 0123456789");
  await pageA.getByRole("button", { name: "Save profile" }).click();
  await expect(pageA.getByText("Profile saved.")).toBeVisible();
  await pageA.goto("/settings?tab=preferences");
  await pageA.getByLabel(fieldLabel("Date format")).selectOption("dd/MM/yyyy");
  await pageA.getByRole("button", { name: "Save preferences" }).click();
  await expect(pageA.getByText("Preferences saved.")).toBeVisible();
  await pageA.goto(`/invoices/${ids.overdueInvoice}`);
  await expect(pageA.getByText("15/01/2026")).toBeVisible();
});

test("capture README screenshots", async () => {
  await pageA.setViewportSize({ width: 1440, height: 900 });
  for (const [path, name] of [
    ["/overview", "overview"],
    [`/invoices/${ids.overdueInvoice}`, "invoice"],
    ["/follow-ups", "follow-ups"],
    ["/reports?range=custom&from=2026-01-01&to=2026-12-31", "reports"],
  ] as const) {
    await pageA.goto(path);
    await pageA.waitForLoadState("networkidle");
    await pageA.screenshot({ path: `docs/screenshots/${name}.png` });
  }
});

test("user data isolation between accounts", async ({ browser }) => {
  const ctxB = await newContext(browser);
  const pageB = await ctxB.newPage();
  await signUp(pageB, userB);
  await completeOnboarding(pageB, { business: "Carter Co", currency: "USD", timeZone: "America/New_York" });

  // B starts with a clean account
  await expect(pageB.getByText("Add your first client")).toBeVisible();
  await pageB.goto("/clients");
  await expect(pageB.getByText("Chidi Okafor")).toHaveCount(0);

  // B cannot open A's records by URL
  for (const path of [`/clients/${ids.client}`, `/invoices/${ids.overdueInvoice}`, `/proposals/${ids.proposal}`, `/invoices/${ids.overdueInvoice}/edit`]) {
    await pageB.goto(path);
    await expect(pageB.getByRole("heading", { name: "Not found" })).toBeVisible();
  }
  expect((await pageB.request.get(`/api/invoices/${ids.overdueInvoice}/pdf`)).status()).toBe(404);
  const csv = await (await pageB.request.get("/api/export/invoices")).text();
  expect(csv).not.toContain("INV-0001");

  // B cannot attach A's client to their own invoice (server-side ownership check)
  await pageB.goto("/clients/new");
  await fill(pageB, "Client name", "Ben's client");
  await pageB.getByRole("button", { name: "Add client" }).click();
  await pageB.waitForURL(/\/clients\/(?!new)[a-z0-9]+/);
  await pageB.goto("/invoices/new");
  await fill(pageB, "Invoice title", "Sneaky");
  await fill(pageB, "Amount", "1");
  // Forge the submission: replace the client picker with a hidden field carrying A's client id.
  await pageB.evaluate((foreignId) => {
    const sel = document.querySelector<HTMLSelectElement>("select[name=clientId]");
    if (!sel?.form) throw new Error("no select");
    sel.name = "ignored";
    const forged = document.createElement("input");
    forged.type = "hidden";
    forged.name = "clientId";
    forged.value = foreignId;
    sel.form.appendChild(forged);
  }, ids.client!);
  await pageB.getByRole("button", { name: "Create invoice" }).click();
  await expect(pageB.getByText("Choose one of your clients")).toBeVisible();
  await pageB.goto("/invoices");
  await expect(pageB.getByText("Sneaky")).toHaveCount(0);

  // A's data is unaffected
  await pageA.goto(`/clients/${ids.client}`);
  await expect(pageA.getByRole("heading", { name: /Chidi Okafor/ })).toBeVisible();
  await ctxB.close();
});

test("mobile layout has no horizontal overflow", async ({ browser }) => {
  const state = await ctxA.storageState();
  const mobile = await browser.newContext({ storageState: state, viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true });
  const page = await mobile.newPage();
  for (const path of [
    "/overview",
    "/clients",
    `/clients/${ids.client}`,
    "/proposals",
    `/proposals/${ids.proposal}`,
    "/invoices",
    `/invoices/${ids.overdueInvoice}`,
    "/follow-ups",
    "/follow-ups/templates",
    "/reports",
    "/settings",
    "/invoices/new",
  ]) {
    await page.goto(path);
    await page.waitForLoadState("networkidle");
    await expectNoHorizontalOverflow(page);
  }
  // Mobile navigation opens and navigates
  await page.goto("/overview");
  await page.getByRole("button", { name: "Open navigation" }).click();
  await page.getByRole("dialog").getByRole("link", { name: "Invoices" }).click();
  await page.waitForURL(/\/invoices/);
  await mobile.close();
});

test("logout, password reset and login with the new password", async () => {
  await pageA.getByRole("button", { name: "Account menu" }).click();
  await pageA.getByRole("menuitem", { name: "Sign out" }).click();
  await pageA.waitForURL(/\/login/);
  await pageA.goto("/invoices");
  await expect(pageA).toHaveURL(/\/login/);

  // Wrong password
  await pageA.getByLabel("Email").fill(userA.email);
  await pageA.getByLabel("Password").fill("wrong-password");
  await pageA.getByRole("button", { name: "Sign in" }).click();
  await expect(pageA.getByText("Incorrect email or password.")).toBeVisible();

  // Request reset
  await pageA.goto("/forgot-password");
  await pageA.getByLabel("Email").fill(userA.email);
  await pageA.getByRole("button", { name: "Send reset link" }).click();
  await expect(pageA.getByText("Check your email")).toBeVisible();

  // Fetch the reset code from the emulator's outbox and complete the flow in our page
  const res = await fetch(`${EMULATOR}/emulator/v1/projects/${PROJECT}/oobCodes`);
  const { oobCodes } = (await res.json()) as { oobCodes: { email: string; oobCode: string; requestType: string }[] };
  const code = oobCodes.filter((c) => c.email === userA.email && c.requestType === "PASSWORD_RESET").at(-1);
  expect(code).toBeTruthy();
  await pageA.goto(`/reset-password?mode=resetPassword&oobCode=${code!.oobCode}`);
  await pageA.getByLabel("New password", { exact: true }).fill(NEW_PASSWORD);
  await pageA.getByLabel("Confirm new password").fill(NEW_PASSWORD);
  await pageA.getByRole("button", { name: "Update password" }).click();
  await pageA.waitForURL(/\/login\?reset=1/);
  await expect(pageA.getByText("Password updated.")).toBeVisible();

  await signIn(pageA, userA.email, NEW_PASSWORD);
  await expect(pageA).toHaveURL(/\/overview/);
  // Data persisted across sessions
  await pageA.goto("/invoices");
  await expect(pageA.getByRole("link", { name: "INV-0001" }).filter({ visible: true }).first()).toBeVisible();
});
