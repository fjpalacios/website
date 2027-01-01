// No-regression rule: this suite runs against `astro dev` with NO production
// build. Only specs that pass on a clean checkout belong here — no dist/, no
// public/pagefind/ index, no public/git-changes/ manifest, no built _headers.
// Anything needing a build artifact (Pagefind index, git-changes manifest, CSP
// _headers, static 404.html, .webp asset URLs) runs in the build suite instead
// (playwright.config.ts, chromium project).
import { defineConfig, devices } from "@playwright/test";

const DEV_SERVER_PORT = 4322;
const DEV_SERVER_URL = `http://127.0.0.1:${DEV_SERVER_PORT}`;

export default defineConfig({
  testDir: "./e2e",
  testMatch: ["**/dev-server-routing.spec.ts"],
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: "html",
  use: {
    baseURL: DEV_SERVER_URL,
    trace: "on-first-retry",
  },

  projects: [
    {
      name: "dev-server",
      use: { ...devices["Desktop Chrome"] },
    },
  ],

  webServer: {
    command: `bun x astro dev --host 127.0.0.1 --port ${DEV_SERVER_PORT}`,
    url: DEV_SERVER_URL,
    // Astro 7 daemonizes `astro dev` when it detects an AI-agent environment
    // (am-i-vibing): the CLI exits immediately, Playwright reports "Process
    // from config.webServer exited early", and an orphan server is left on the
    // port, breaking every later run. ASTRO_DEV_BACKGROUND="0" is the
    // documented opt-out (astro/dist/cli/server.js isBackgroundServerProcess):
    // it keeps the server in the foreground under Playwright and, unlike "1",
    // does not register it as a background server process. A no-op in CI and
    // plain terminals, where the detection never fires.
    env: { ASTRO_DEV_BACKGROUND: "0" },
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
