import { expect, test } from "./fixtures";

const LEGACY_ROUTE = "/es/libros/estadisticas/";
const ARTICLE_ROUTE = "/es/libros/instrumental-de-james-rhodes/";
const PROVIDER_HOSTS =
  /^(?:cloud\.umami\.is|cloudflareinsights\.com|(?:.+\.)?(?:youtube(?:-nocookie)?\.com|ytimg\.com|googlevideo\.com|ggpht\.com))$/i;
const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a0ioAAAAASUVORK5CYII=",
  "base64",
);

const scriptRequests = (requests: string[]): string[] => requests.filter((url) => url.endsWith("/script.js"));
const collectorRequests = (requests: string[]): string[] => requests.filter((url) => url.includes("/api/send"));
const videoRequests = (requests: string[], host: string): string[] =>
  requests.filter((url) => new URL(url).hostname === host);

async function waitForArticle(page: import("@playwright/test").Page): Promise<void> {
  await expect(page.locator(".youtube-embed")).toBeVisible();
}

test.describe("combined local provider consent", () => {
  test.beforeEach(async ({ page }) => {
    await page.route("**/*", async (route) => {
      const url = new URL(route.request().url());
      if (url.pathname.startsWith("/pagefind/")) {
        await route.fulfill({ status: 404, body: "" });
      } else if (PROVIDER_HOSTS.test(url.hostname)) {
        const image = url.hostname === "i.ytimg.com";
        await route.fulfill({
          status: 200,
          body: image
            ? PNG
            : url.pathname === "/script.js"
              ? 'window.umami={track(){fetch("https://cloud.umami.is/api/send",{method:"POST",body:"{}"})}};'
              : "{}",
          contentType: image
            ? "image/png"
            : url.pathname === "/script.js"
              ? "application/javascript"
              : "application/json",
        });
      } else if (
        (url.protocol === "http:" || url.protocol === "https:") &&
        !["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)
      ) {
        await route.fulfill({ status: 200, body: "", contentType: "text/plain" });
      } else {
        await route.continue();
      }
    });
  });

  test("keyboard grants both, navigates to the legacy route, then withdrawing Analytics preserves Video", async ({
    page,
  }) => {
    const requests: string[] = [];
    page.on("request", (request) => {
      if (PROVIDER_HOSTS.test(new URL(request.url()).hostname)) requests.push(request.url());
    });
    await page.goto("/es/");
    await page.getByRole("button", { name: "Aceptar todo" }).focus();
    await page.keyboard.press("Enter");
    await expect.poll(() => scriptRequests(requests).length).toBe(1);
    await expect.poll(() => collectorRequests(requests).length).toBeGreaterThan(0);
    await expect(page).toHaveURL(/\/es\/$/);
    await page.goto(LEGACY_ROUTE);
    await page.goto(ARTICLE_ROUTE);
    const embed = page.locator(".youtube-embed");
    await expect(embed.locator("img")).toHaveAttribute("src", /i\.ytimg\.com\/vi\/pZ82pECqiUg/);
    await embed.scrollIntoViewIfNeeded();
    await expect.poll(() => videoRequests(requests, "i.ytimg.com").length).toBeGreaterThan(0);
    await embed.getByRole("button", { name: /play/i }).click();
    await expect(embed.locator("iframe")).toHaveCount(1);
    await expect.poll(() => videoRequests(requests, "www.youtube.com").length).toBeGreaterThan(0);

    await page.goto("/es/privacidad/");
    await page.getByRole("button", { name: "Preferencias de privacidad" }).click();
    await page.locator("[data-consent-analytics]").uncheck();
    await page.getByRole("button", { name: "Guardar preferencias" }).click();
    const collectorBeforeDeniedArrival = collectorRequests(requests).length;
    const thumbnailsBeforeDeniedArrival = videoRequests(requests, "i.ytimg.com").length;
    await page.goto(ARTICLE_ROUTE);
    await waitForArticle(page);
    const retainedEmbed = page.locator(".youtube-embed");
    await expect(retainedEmbed.locator("img")).toHaveAttribute("src", /i\.ytimg\.com\/vi\/pZ82pECqiUg/);
    await expect(retainedEmbed.locator("iframe")).toHaveCount(0);
    await retainedEmbed.scrollIntoViewIfNeeded();
    await expect
      .poll(() => videoRequests(requests, "i.ytimg.com").length)
      .toBeGreaterThan(thumbnailsBeforeDeniedArrival);
    await retainedEmbed.getByRole("button", { name: /play/i }).click();
    await expect(retainedEmbed.locator("iframe")).toHaveCount(1);
    await expect.poll(() => videoRequests(requests, "www.youtube.com").length).toBeGreaterThan(0);
    expect(collectorRequests(requests)).toHaveLength(collectorBeforeDeniedArrival);
    const collectorsAfterAnalyticsWithdrawal = collectorRequests(requests).length;
    await page.goto(LEGACY_ROUTE);
    await page.goto(ARTICLE_ROUTE);
    await waitForArticle(page);
    await expect(page.locator(".youtube-embed img")).toHaveAttribute("src", /i\.ytimg\.com\/vi\/pZ82pECqiUg/);
    expect(collectorRequests(requests)).toHaveLength(collectorsAfterAnalyticsWithdrawal);
  });

  test.describe("mobile ClientRouter privacy preferences", () => {
    test.use({ viewport: { width: 375, height: 812 }, hasTouch: true });

    test("touch navigation and keyboard settings keep focus and denied providers intact", async ({ page }) => {
      const requests: string[] = [];
      page.on("request", (request) => {
        if (PROVIDER_HOSTS.test(new URL(request.url()).hostname)) requests.push(request.url());
      });
      await page.goto("/es/");
      await page.getByRole("button", { name: "Rechazar todo" }).tap();
      await expect(page.locator("[data-consent-banner]")).toBeHidden();
      expect(requests).toEqual([]);

      await page.evaluate(() => {
        window.__privacyRouterProof = { token: crypto.randomUUID(), pageLoads: 0 };
        document.addEventListener("astro:page-load", () => {
          if (window.__privacyRouterProof) window.__privacyRouterProof.pageLoads += 1;
        });
      });
      const token = await page.evaluate(() => window.__privacyRouterProof!.token);
      const initialLoads = await page.evaluate(() => window.__privacyRouterProof!.pageLoads);
      const explorer = page.locator("[data-editor-mobile-explorer]");
      await explorer.locator("summary").tap();
      const policyLink = explorer.getByRole("link", { name: "privacidad.md Política de privacidad", exact: true });
      await policyLink.tap();
      await expect(page).toHaveURL(/\/es\/privacidad\/?$/);
      await expect
        .poll(() => page.evaluate(() => window.__privacyRouterProof!.pageLoads))
        .toBeGreaterThan(initialLoads);
      expect(await page.evaluate(() => window.__privacyRouterProof!.token)).toBe(token);

      const disclosure = page.locator("[data-consent-banner]").getByRole("button", {
        name: "Preferencias de privacidad",
      });
      await disclosure.focus();
      await expect(disclosure).toBeFocused();
      await page.keyboard.press("Enter");
      await expect(page.locator("[data-consent-panel]")).toBeVisible();
      const analytics = page.locator("[data-consent-analytics]");
      const videos = page.locator("[data-consent-videos]");
      await expect(analytics).not.toBeChecked();
      await expect(videos).not.toBeChecked();
      await analytics.focus();
      await expect(analytics).toBeFocused();
      await page.keyboard.press("Space");
      await expect(analytics).toBeChecked();
      await page.keyboard.press("Space");
      await expect(analytics).not.toBeChecked();
      await page.getByRole("button", { name: "Guardar preferencias" }).click();
      await expect(disclosure).toBeFocused();
      await expect(page.locator("[data-consent-panel]")).toBeHidden();
      await expect
        .poll(() => page.evaluate(() => JSON.parse(localStorage.getItem("fjp-consent") ?? "{}")))
        .toMatchObject({ analytics: false, videos: false });
      expect(requests).toEqual([]);

      const languageLink = page.locator("a.language-switcher");
      await languageLink.focus();
      await expect(languageLink).toBeFocused();
      await page.keyboard.press("Enter");
      await expect(page).toHaveURL(/\/en\/privacy\/?$/);
      await expect(disclosure).toHaveCount(0);
      const returnedDisclosure = page.locator("[data-consent-banner]").getByRole("button", {
        name: "Privacy choices",
      });
      await returnedDisclosure.focus();
      await expect(returnedDisclosure).toHaveAttribute("aria-expanded", "false");
      await expect(returnedDisclosure).toBeFocused();
      await page.keyboard.press("Enter");
      await expect(returnedDisclosure).toHaveAttribute("aria-expanded", "true");
      await expect(page.locator("[data-consent-panel]")).toBeVisible();
      await expect(page.locator("[data-consent-analytics]")).not.toBeChecked();
      await expect(page.locator("[data-consent-videos]")).not.toBeChecked();
      expect(requests).toEqual([]);
    });
  });

  test("withdrawing Video keeps Analytics, then both withdrawn fail closed on later loads", async ({ page }) => {
    const requests: string[] = [];
    page.on("request", (request) => {
      if (PROVIDER_HOSTS.test(new URL(request.url()).hostname)) requests.push(request.url());
    });
    await page.goto("/es/");
    await page.getByRole("button", { name: "Configurar" }).click();
    await page.locator("[data-consent-analytics]").check();
    await page.locator("[data-consent-videos]").check();
    await page.getByRole("button", { name: "Guardar preferencias" }).click();
    await expect.poll(() => scriptRequests(requests).length).toBe(1);
    await expect.poll(() => collectorRequests(requests).length).toBeGreaterThan(0);
    await page.goto(ARTICLE_ROUTE);
    const embed = page.locator(".youtube-embed");
    await expect(embed.locator("img")).toHaveAttribute("src", /i\.ytimg\.com\/vi\/pZ82pECqiUg/);
    await embed.scrollIntoViewIfNeeded();
    await expect.poll(() => videoRequests(requests, "i.ytimg.com").length).toBeGreaterThan(0);
    await embed.getByRole("button", { name: /play/i }).click();
    await expect(embed.locator("iframe")).toHaveCount(1);
    await expect.poll(() => videoRequests(requests, "www.youtube.com").length).toBeGreaterThan(0);

    await page.goto("/es/privacidad/");
    await page.getByRole("button", { name: "Preferencias de privacidad" }).click();
    await page.locator("[data-consent-videos]").uncheck();
    await page.getByRole("button", { name: "Guardar preferencias" }).click();
    const thumbnailsBeforeVideoDeniedArrival = videoRequests(requests, "i.ytimg.com").length;
    const playersBeforeVideoDeniedArrival = videoRequests(requests, "www.youtube.com").length;
    const collectorsBeforeVideoDeniedArrival = collectorRequests(requests).length;
    await page.goto(ARTICLE_ROUTE);
    await waitForArticle(page);
    await expect(page.locator(".youtube-embed__placeholder")).toBeVisible();
    await expect(page.locator(".youtube-embed iframe")).toHaveCount(0);
    await expect(page.locator(".youtube-embed img")).not.toHaveAttribute("src", /.+/);
    await expect.poll(() => collectorRequests(requests).length).toBeGreaterThan(collectorsBeforeVideoDeniedArrival);
    expect(videoRequests(requests, "i.ytimg.com")).toHaveLength(thumbnailsBeforeVideoDeniedArrival);
    expect(videoRequests(requests, "www.youtube.com")).toHaveLength(playersBeforeVideoDeniedArrival);

    await page.goto("/es/privacidad/");
    await page.getByRole("button", { name: "Preferencias de privacidad" }).click();
    await page.locator("[data-consent-analytics]").uncheck();
    await page.getByRole("button", { name: "Guardar preferencias" }).click();
    const thumbnailsAfterBothWithdrawn = videoRequests(requests, "i.ytimg.com").length;
    const playersAfterBothWithdrawn = videoRequests(requests, "www.youtube.com").length;
    const collectorsAfterBothWithdrawn = collectorRequests(requests).length;
    await page.goto(LEGACY_ROUTE);
    await page.goto(ARTICLE_ROUTE);
    await waitForArticle(page);
    await expect(page.locator(".youtube-embed__placeholder")).toBeVisible();
    await page.reload();
    await waitForArticle(page);
    await expect(page.locator(".youtube-embed__placeholder")).toBeVisible();
    await expect(page.locator(".youtube-embed iframe")).toHaveCount(0);
    await expect(page.locator(".youtube-embed img")).not.toHaveAttribute("src", /.+/);
    expect(videoRequests(requests, "i.ytimg.com")).toHaveLength(thumbnailsAfterBothWithdrawn);
    expect(videoRequests(requests, "www.youtube.com")).toHaveLength(playersAfterBothWithdrawn);
    expect(collectorRequests(requests)).toHaveLength(collectorsAfterBothWithdrawn);
  });
});

declare global {
  interface Window {
    __privacyRouterProof?: { token: string; pageLoads: number };
  }
}
