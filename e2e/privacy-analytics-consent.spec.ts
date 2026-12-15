import { test, expect } from "./fixtures";

const EDITOR_ROUTE = "/es/privacidad/";
const LEGACY_ROUTE = "/es/libros/estadisticas/";
const ANALYTICS_HOSTS = new Set(["cloud.umami.is", "cloudflareinsights.com"]);

async function installUmamiMock(page: import("@playwright/test").Page): Promise<string[]> {
  const requests: string[] = [];
  page.on("request", (request) => {
    if (ANALYTICS_HOSTS.has(new URL(request.url()).hostname)) requests.push(request.url());
  });
  await page.route("https://cloud.umami.is/**", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/javascript",
      body: "window.umami={track(){window.__umamiViews=(window.__umamiViews||0)+1}};",
    }),
  );
  return requests;
}

async function saveAnalytics(page: import("@playwright/test").Page, enabled: boolean): Promise<void> {
  const firstLayer = page.getByRole("button", { name: "Configurar" });
  if (await firstLayer.isVisible()) await firstLayer.click();
  else await page.locator("[data-consent-toggle]").click();
  const choice = page.locator("[data-consent-analytics]");
  if (enabled) await choice.check();
  else await choice.uncheck();
  await page.getByRole("button", { name: "Guardar preferencias" }).click();
}

test.describe("Umami consent gating", () => {
  test("default consent keeps Umami out of initial HTML and browser requests", async ({ page }) => {
    const requests = await installUmamiMock(page);
    for (const route of [EDITOR_ROUTE, LEGACY_ROUTE]) {
      const response = await page.goto(route);
      expect(response?.status()).toBe(200);
      const html = await response!.text();
      expect(html).not.toContain("https://cloud.umami.is/script.js");
      expect(html).not.toContain('rel="preconnect" href="https://cloud.umami.is"');
      expect(html).not.toContain('rel="dns-prefetch" href="https://cloud.umami.is"');
      expect(html).not.toContain('rel="preconnect" href="https://cloudflareinsights.com"');
      expect(html).not.toContain('rel="dns-prefetch" href="https://cloudflareinsights.com"');
    }
    expect(requests).toEqual([]);
  });

  test("rejecting Analytics keeps provider requests disabled", async ({ page }) => {
    const requests = await installUmamiMock(page);
    await page.goto(EDITOR_ROUTE);
    await page.getByRole("button", { name: "Rechazar todo" }).click();
    await page.goto(LEGACY_ROUTE);
    expect(requests).toEqual([]);
  });

  test("explicit Analytics permission loads one inert script and manually tracks the current page", async ({
    page,
  }) => {
    const requests = await installUmamiMock(page);
    await page.goto(EDITOR_ROUTE);
    await saveAnalytics(page, true);
    await expect.poll(() => page.evaluate(() => window.__umamiViews ?? 0)).toBe(1);
    expect(requests.filter((request) => request.endsWith("/script.js"))).toHaveLength(1);
    expect(requests.some((request) => request.includes("/api/send"))).toBe(false);
    await page.locator("[data-consent-toggle]").click();
    await page.locator("[data-consent-videos]").check();
    await page.getByRole("button", { name: "Guardar preferencias" }).click();
    expect(await page.evaluate(() => window.__umamiViews ?? 0)).toBe(1);
    await page.evaluate((href) => {
      const link = document.createElement("a");
      link.href = href;
      link.textContent = "legacy arrival";
      document.body.append(link);
      link.click();
    }, LEGACY_ROUTE);
    await expect(page).toHaveURL(new RegExp(`${LEGACY_ROUTE.replaceAll("/", "\\/")}$`));
    await expect.poll(() => page.evaluate(() => window.__umamiViews ?? 0)).toBe(2);
    expect(requests.filter((request) => request.endsWith("/script.js"))).toHaveLength(1);
    await page.reload();
    await expect.poll(() => page.evaluate(() => window.__umamiViews ?? 0)).toBe(1);
    expect(requests.filter((request) => request.endsWith("/script.js"))).toHaveLength(2);
  });

  test("Video-only choice never loads Umami", async ({ page }) => {
    const requests = await installUmamiMock(page);
    await page.goto(EDITOR_ROUTE);
    await page.getByRole("button", { name: "Configurar" }).click();
    await page.locator("[data-consent-videos]").check();
    await page.getByRole("button", { name: "Guardar preferencias" }).click();
    expect(requests).toEqual([]);
    await expect(page.locator("[data-consent-analytics]")).not.toBeChecked();
  });

  test("no-JavaScript initial HTML has no Umami script or hints", async ({ browser }) => {
    const context = await browser.newContext({ javaScriptEnabled: false });
    const page = await context.newPage();
    const requests = await installUmamiMock(page);
    const response = await page.goto(EDITOR_ROUTE);
    expect(response?.status()).toBe(200);
    const html = await response!.text();
    expect(html).not.toContain("https://cloud.umami.is/script.js");
    expect(html).not.toContain('rel="preconnect" href="https://cloud.umami.is"');
    expect(html).not.toContain('rel="dns-prefetch" href="https://cloud.umami.is"');
    expect(html).not.toContain('rel="preconnect" href="https://cloudflareinsights.com"');
    expect(html).not.toContain('rel="dns-prefetch" href="https://cloudflareinsights.com"');
    expect(requests).toEqual([]);
    await context.close();
  });

  test("revoking Analytics while the script request is delayed prevents its late pageview", async ({ page }) => {
    let releaseScript!: () => void;
    const scriptGate = new Promise<void>((resolve) => (releaseScript = resolve));
    let delayScript = false;
    const requests = await installUmamiMock(page);
    await page.unroute("https://cloud.umami.is/**");
    await page.route("https://cloud.umami.is/script.js", async (route) => {
      if (delayScript) {
        await scriptGate;
        await route.fulfill({
          status: 200,
          contentType: "application/javascript",
          body: "window.umami={track(){window.__umamiViews=(window.__umamiViews||0)+1}};",
        });
        return;
      }
      await route.fulfill({
        status: 200,
        contentType: "application/javascript",
        body: "window.umami={track(){window.__umamiViews=(window.__umamiViews||0)+1}};",
      });
    });
    await page.goto(EDITOR_ROUTE);
    delayScript = true;
    await saveAnalytics(page, true);
    await expect.poll(() => requests.filter((request) => request.endsWith("/script.js")).length).toBeGreaterThan(0);
    await saveAnalytics(page, false);
    releaseScript();
    await page.waitForTimeout(100);
    expect(await page.evaluate(() => window.__umamiViews ?? 0)).toBe(0);
  });
});

declare global {
  interface Window {
    __umamiViews?: number;
  }
}
