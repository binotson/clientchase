import { defineConfig, devices } from "@playwright/test";

/**
 * End-to-end tests run the real app against the Firebase Auth Emulator and a separate test PostgreSQL database (E2E_DATABASE_URL).
 * See README → Testing. Prerequisites:
 *   1. npm run emulators            (Auth emulator on 127.0.0.1:9099)
 *   2. npm run build:e2e && npm run start:e2e   (or let `webServer` below start it)
 */
const PORT = Number(process.env.E2E_PORT ?? 3100);

export default defineConfig({
  testDir: "tests/e2e",
  timeout: 120_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [["list"]],
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    // Use the locally installed Chrome instead of downloading a browser.
    channel: process.env.E2E_BROWSER_CHANNEL ?? "chrome",
  },
  projects: [{ name: "desktop", use: { ...devices["Desktop Chrome"], channel: process.env.E2E_BROWSER_CHANNEL ?? "chrome" } }],
  webServer: process.env.E2E_NO_SERVER
    ? undefined
    : {
        command: "npm run start:e2e",
        url: `http://localhost:${PORT}`,
        reuseExistingServer: true,
        timeout: 180_000,
      },
});
