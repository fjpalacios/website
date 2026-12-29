import { type Page, expect, test } from "./fixtures";
import { openSearch } from "./helpers/page-helpers";

/**
 * The main webServer is `astro preview`, which ignores public/_headers,
 * so the suite would never see the Content-Security-Policy the site
 * ships with. These specs run against the second webServer
 * (scripts/serve-dist.ts), which serves dist/ with the production
 * _headers applied, and treat any CSP violation in the console as a
 * failure: the policy is enforced there, exactly as in production.
 */
const HEADERS_ORIGIN = "http://127.0.0.1:4324";

const CSP_CONSOLE_PATTERN = /content security policy|refused to/i;

function trackCspViolations(page: Page): string[] {
  const violations: string[] = [];
  page.on("console", (message) => {
    if (CSP_CONSOLE_PATTERN.test(message.text())) violations.push(message.text());
  });
  page.on("pageerror", (error) => {
    if (CSP_CONSOLE_PATTERN.test(error.message)) violations.push(error.message);
  });
  return violations;
}

async function seedConsent(page: Page, options: { analytics?: boolean; videos?: boolean } = {}): Promise<void> {
  await page.addInitScript(
    (seed: { analytics: boolean; videos: boolean }) => {
      localStorage.setItem("theme", "dark");
      localStorage.setItem(
        "fjp-consent",
        JSON.stringify({
          version: 1,
          analytics: seed.analytics,
          videos: seed.videos,
          expiresAt: Date.now() + 24 * 60 * 60 * 1000,
        }),
      );
    },
    { analytics: options.analytics ?? false, videos: options.videos ?? false },
  );
}

test.describe("security headers (served with the production _headers)", () => {
  test("serves the enforced CSP with a hash allowlist, not unsafe-inline", async ({ page }) => {
    const response = await page.goto(`${HEADERS_ORIGIN}/es/`);
    const headers = response?.headers() ?? {};
    const policy = headers["content-security-policy"];
    expect(policy, "the enforced header is served").toBeTruthy();
    expect(headers["content-security-policy-report-only"]).toBeUndefined();
    const scriptSrc = policy?.split(";").find((directive) => directive.trim().startsWith("script-src")) ?? "";
    expect(scriptSrc).not.toContain("'unsafe-inline'");
    expect(scriptSrc).toContain("'sha256-");
    // Pagefind compiles WebAssembly; without this the search dies under the policy.
    expect(scriptSrc).toContain("'wasm-unsafe-eval'");
    expect(scriptSrc).toContain("https://cloud.umami.is");
  });

  test("the pre-paint script runs and router navigation stays clean", async ({ page }) => {
    const violations = trackCspViolations(page);
    await seedConsent(page);
    await page.goto(`${HEADERS_ORIGIN}/es/`);
    // The inline pre-paint script is allowlisted by hash: it must have run.
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");

    await page.locator('aside[data-shell-rail] a[data-buffer-section="authors"]').click();
    await expect(page).toHaveURL(/\/es\/autores\/?$/);
    await page.locator('a[href="/es/autores/james-rhodes"]').first().click();
    await expect(page).toHaveURL(/james-rhodes\/?$/);
    await page.locator('a[href="/es/libros/instrumental-de-james-rhodes"]').first().click();
    await expect(page).toHaveURL(/instrumental-de-james-rhodes\/?$/);
    expect(violations).toEqual([]);
  });

  test("a tutorial's code blocks initialise under the policy", async ({ page }) => {
    const violations = trackCspViolations(page);
    await seedConsent(page);
    await page.goto(`${HEADERS_ORIGIN}/es/tutoriales/async-await-en-practica/`);
    await expect(page.locator(".code-copy-button").first()).toBeAttached();
    const i18nReady = await page.evaluate(
      () => typeof (window as unknown as { __CODE_BLOCK_I18N__?: unknown }).__CODE_BLOCK_I18N__ === "object",
    );
    expect(i18nReady).toBe(true);
    expect(violations).toEqual([]);
  });

  test("search returns Pagefind results under the policy", async ({ page }) => {
    const violations = trackCspViolations(page);
    await seedConsent(page);
    await page.goto(`${HEADERS_ORIGIN}/es/`);
    await openSearch(page);
    await page.locator(".pagefind-ui__search-input").fill("javascript");
    await expect(page.locator(".pagefind-ui__result").first()).toBeVisible({ timeout: 10000 });
    expect(violations).toEqual([]);
  });

  test("the YouTube iframe loads after consent under the policy", async ({ page }) => {
    const violations = trackCspViolations(page);
    await seedConsent(page, { videos: true });
    await page.goto(`${HEADERS_ORIGIN}/es/libros/instrumental-de-james-rhodes/`);
    const play = page.locator(".youtube-embed__play").first();
    await expect(play).toBeVisible();
    await play.click();
    const iframe = page.locator(".youtube-embed__iframe").first();
    await expect(iframe).toBeAttached();
    await expect(iframe).toHaveAttribute("src", /^https:\/\/www\.youtube\.com\/embed\//);
    expect(violations).toEqual([]);
  });

  test("Umami loads after analytics consent under the policy", async ({ page }) => {
    const violations = trackCspViolations(page);
    await page.route("https://cloud.umami.is/**", (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/javascript",
        body: "window.umami={track(){}};",
      }),
    );
    await page.goto(`${HEADERS_ORIGIN}/es/privacidad/`);
    const configure = page.getByRole("button", { name: "Configurar" });
    if (await configure.isVisible()) await configure.click();
    else await page.locator("[data-consent-toggle]").click();
    await page.locator("[data-consent-analytics]").check();
    await page.getByRole("button", { name: "Guardar preferencias" }).click();
    await expect
      .poll(() => page.evaluate(() => typeof (window as unknown as { umami?: unknown }).umami === "object"))
      .toBe(true);
    expect(violations).toEqual([]);
  });
});
