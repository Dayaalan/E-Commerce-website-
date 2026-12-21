import { defineConfig, devices } from "@playwright/test";

/**
 * End-to-end tests. They run against a production build:
 *   pnpm build && pnpm test:e2e
 * Storefront tests work with or without Supabase keys (demo catalog).
 * Checkout and admin tests need the local Supabase stack (`pnpm exec supabase start`)
 * and `.env.local` pointing at it; they skip themselves otherwise.
 */
const port = Number(process.env.E2E_PORT ?? 3000);
const baseURL = process.env.E2E_BASE_URL ?? `http://127.0.0.1:${port}`;

export default defineConfig({
  testDir: "e2e",
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: process.env.CI ? "github" : "list",
  use: { baseURL, trace: "off", screenshot: "only-on-failure" },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "mobile", use: { ...devices["Pixel 7"] }, testMatch: /storefront|a11y/ },
  ],
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : { command: `pnpm start -H 127.0.0.1 -p ${port}`, url: baseURL, reuseExistingServer: true, timeout: 120_000 },
});
