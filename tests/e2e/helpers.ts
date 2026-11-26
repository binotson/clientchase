import { expect, type Page } from "@playwright/test";

export const EMULATOR = "http://127.0.0.1:9099";
export const PROJECT = "demo-clientchase";

export function uniqueEmail(tag: string) {
  return `${tag}.${Date.now()}.${Math.floor(Math.random() * 1e6)}@example.com`;
}

/** Wipe all Firebase emulator accounts (test isolation). */
export async function clearEmulatorAccounts() {
  await fetch(`${EMULATOR}/emulator/v1/projects/${PROJECT}/accounts`, { method: "DELETE" });
}

export async function signUp(page: Page, opts: { name: string; email: string; password: string }) {
  await page.goto("/signup");
  await page.getByLabel("Full name").fill(opts.name);
  await page.getByLabel("Email").fill(opts.email);
  await page.getByLabel("Password", { exact: true }).fill(opts.password);
  await page.getByLabel("Confirm password").fill(opts.password);
  await page.getByRole("button", { name: "Create account" }).click();
  await page.waitForURL("**/onboarding", { timeout: 60_000 });
}

export async function completeOnboarding(page: Page, opts: { business: string; currency: "NGN" | "USD"; timeZone: string }) {
  await page.getByLabel("Business or freelancer name").fill(opts.business);
  await page.getByLabel("Country").selectOption("Nigeria");
  await page.getByLabel("Preferred currency").selectOption(opts.currency);
  await page.getByLabel("Time zone").selectOption(opts.timeZone);
  await page.getByRole("button", { name: "Continue to dashboard" }).click();
  await page.waitForURL("**/overview", { timeout: 60_000 });
}

export async function signIn(page: Page, email: string, password: string) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL(/\/(overview|onboarding)/, { timeout: 60_000 });
}

/** Matches a field label exactly, allowing the trailing "*" shown on required fields. */
export function fieldLabel(label: string) {
  const escaped = label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`^${escaped}\\s*\\*?$`);
}

/** Fill a labelled field inside the main form. */
export async function fill(page: Page, label: string, value: string) {
  await page.getByLabel(fieldLabel(label)).fill(value);
}

export async function expectNoHorizontalOverflow(page: Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow, `page ${page.url()} overflows horizontally by ${overflow}px`).toBeLessThanOrEqual(1);
}
