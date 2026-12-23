import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: "html",
  use: {
    baseURL: "http://localhost:4321",
    trace: "on-first-retry",
  },

  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
      testIgnore: ["**/visual-regression.spec.ts", "**/bookshelf.spec.ts", "**/dev-server-routing.spec.ts"],
    },
    {
      name: "visual-regression",
      // A pixel diff is a finding, not flakiness to retry away.
      retries: 0,
      use: { ...devices["Desktop Chrome"] },
      testMatch: ["**/visual-regression.spec.ts", "**/bookshelf.spec.ts"],
    },
  ],

  webServer: {
    command: "bun run preview",
    url: "http://localhost:4321",
    reuseExistingServer: !process.env.CI,
  },
});
