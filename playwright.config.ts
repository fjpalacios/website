import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: "html",
  use: {
    baseURL: "http://127.0.0.1:4323",
    trace: "on-first-retry",
  },

  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
      testIgnore: ["**/visual-regression.spec.ts", "**/dev-server-routing.spec.ts"],
      grepInvert: /visual:/,
    },
    {
      name: "visual-regression",
      // A pixel diff is a finding, not flakiness to retry away.
      retries: 0,
      use: { ...devices["Desktop Chrome"] },
      testMatch: ["**/visual-regression.spec.ts", "**/bookshelf.spec.ts"],
      grep: /visual:|visual regression/,
    },
  ],

  webServer: [
    {
      command: "bun x astro preview --host 127.0.0.1 --port 4323",
      url: "http://127.0.0.1:4323",
      reuseExistingServer: false,
    },
    {
      // astro preview ignores public/_headers; the security-headers spec
      // needs the built site served with the production headers applied.
      command: "bun run scripts/serve-dist.ts --port 4324",
      url: "http://127.0.0.1:4324/es/",
      reuseExistingServer: false,
    },
  ],
});
