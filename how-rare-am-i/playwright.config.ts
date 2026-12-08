import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: 1,
  reporter: [["list"]],
  timeout: 90_000,
  expect: { timeout: 15_000 },
  use: {
    baseURL: process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:3000",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    video: "off",
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "mobile", use: { ...devices["Pixel 7"] } },
  ],
  webServer: process.env.PLAYWRIGHT_BASE_URL
    ? undefined
    : {
        // Production build on purpose: dev-mode compilation distorts navigation
        // timing and produces prerender diagnostics that the journey does not hit.
        command: "npm run build && npm run start",
        // The suite legitimately completes far more sessions per minute than a
        // human would; the limiter stays fully enforced for real traffic.
        env: { RATE_LIMIT_MULTIPLIER: "50" },
        url: "http://localhost:3000",
        reuseExistingServer: true,
        timeout: 300_000,
      },
});
