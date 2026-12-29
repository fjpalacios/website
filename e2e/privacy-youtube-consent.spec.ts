import { test, expect } from "./fixtures";

const ARTICLE = "/es/libros/instrumental-de-james-rhodes/";
const YOUTUBE_HOSTS = /^(?:.+\.)?(?:youtube(?:-nocookie)?\.com|ytimg\.com|googlevideo\.com|ggpht\.com)$/i;
const TRANSPARENT_PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a0ioAAAAASUVORK5CYII=",
  "base64",
);

async function recordYouTubeRequests(page: import("@playwright/test").Page): Promise<string[]> {
  const requests: string[] = [];
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (YOUTUBE_HOSTS.test(url.hostname)) requests.push(url.href);
  });
  await page.route("**/*", async (route) => {
    const url = new URL(route.request().url());
    if (url.pathname.startsWith("/pagefind/")) {
      await route.fulfill({ status: 404, body: "" });
      return;
    }
    if (YOUTUBE_HOSTS.test(url.hostname)) {
      if (/\.(png|jpe?g|webp)(\?|$)/i.test(url.href)) {
        await route.fulfill({ status: 200, body: TRANSPARENT_PNG, contentType: "image/png" });
      } else {
        await route.fulfill({ status: 200, body: "<!doctype html><title>mock</title>", contentType: "text/html" });
      }
      return;
    }
    if (url.protocol === "http:" || url.protocol === "https:") {
      const host = url.hostname;
      if (host !== "localhost" && host !== "127.0.0.1" && host !== "[::1]") {
        await route.fulfill({ status: 200, body: "", contentType: "text/plain" });
        return;
      }
    }
    await route.continue();
  });
  return requests;
}

async function allowVideos(page: import("@playwright/test").Page): Promise<void> {
  await page.goto("/en/");
  await page.getByRole("button", { name: "Configure" }).click();
  await page.locator("[data-consent-videos]").check();
  await page.getByRole("button", { name: "Save choices" }).click();
}

const expectNoThumbnailSource = async (locator: import("@playwright/test").Locator): Promise<void> => {
  await expect(locator).toHaveAttribute("hidden", "");
  await expect(locator).not.toHaveAttribute("src", /.+/);
};

test.describe("YouTube embeds respect remembered Video consent", () => {
  test("keeps the real embed local until opt-in, then loads a thumbnail and player only on explicit play", async ({
    page,
  }, testInfo) => {
    const requests = await recordYouTubeRequests(page);
    await page.goto(ARTICLE);
    const embed = page.locator(".youtube-embed");
    await expect(embed).toHaveCount(1);
    await expectNoThumbnailSource(embed.locator("img"));
    await expect(embed.locator("iframe")).toHaveCount(0);
    const fallbackLink = embed.getByRole("link", { name: /youtube/i });
    await expect(fallbackLink).toBeVisible();
    await expect(embed.locator(".youtube-embed__placeholder")).toBeVisible();
    await expect(embed.locator(".youtube-embed__play")).toBeHidden();
    await fallbackLink.focus();
    await expect(fallbackLink).toBeFocused();
    expect(await fallbackLink.evaluate((link) => link.getBoundingClientRect().height)).toBeGreaterThanOrEqual(44);
    await expect(page.locator("[data-consent-videos]")).not.toBeChecked();
    expect(requests).toEqual([]);
    await page.screenshot({ path: testInfo.outputPath("youtube-local-placeholder.png") });

    await page.getByRole("button", { name: "Configurar" }).click();
    await page.locator("[data-consent-videos]").check();
    await page.getByRole("button", { name: "Guardar preferencias" }).click();
    await expect(embed.locator("img")).toHaveAttribute("src", /i\.ytimg\.com\/vi\/pZ82pECqiUg/);
    await expect(embed.locator(".youtube-embed__placeholder")).toBeHidden();
    await expect(embed.locator(".youtube-embed__play")).toBeVisible();
    await embed.scrollIntoViewIfNeeded();
    await embed.locator("img").evaluate((image: HTMLImageElement) => (image.loading = "eager"));
    await expect(embed.locator("iframe")).toHaveCount(0);
    expect(requests.some((url) => new URL(url).hostname === "i.ytimg.com")).toBe(true);
    expect(requests.some((url) => new URL(url).hostname === "www.youtube.com")).toBe(false);

    const playButton = embed.getByRole("button", { name: /play/i });
    await playButton.focus();
    await playButton.press("Enter");
    await expect(embed.locator("iframe")).toHaveAttribute("src", /youtube\.com\/embed\/pZ82pECqiUg/);
    await expect(embed.locator("iframe")).toHaveAttribute(
      "title",
      "La Chacona de Bach y Busoni interpretada por James Rhodes",
    );
    await expect(embed.locator("iframe")).toHaveCount(1);
    await expect(embed.locator(".youtube-embed__play")).toBeHidden();
    await expect(embed.locator("img")).toBeHidden();
    await expect(embed.locator(".youtube-embed__placeholder")).toBeHidden();
    const iframe = embed.locator("iframe");
    const playerRequests = requests.filter((url) => new URL(url).hostname === "www.youtube.com").length;

    const settingsPage = await page.context().newPage();
    await settingsPage.goto("/en/privacy/");
    await settingsPage.getByRole("button", { name: "Privacy choices" }).click();
    await settingsPage.locator("[data-consent-analytics]").check();
    await settingsPage.getByRole("button", { name: "Save choices" }).click();
    await expect(iframe).toHaveCount(1);
    await expect(iframe).toHaveAttribute("title", "La Chacona de Bach y Busoni interpretada por James Rhodes");
    await expect(embed.locator(".youtube-embed__play")).toBeHidden();
    await expect(embed.locator("img")).toBeHidden();
    await expect(embed.locator(".youtube-embed__placeholder")).toBeHidden();
    expect(requests.filter((url) => new URL(url).hostname === "www.youtube.com")).toHaveLength(playerRequests);
    await settingsPage.close();
    await page.reload();
    await expect(page.locator(".youtube-embed img")).toHaveAttribute("src", /i\.ytimg\.com\/vi\/pZ82pECqiUg/);
  });

  test("analytics-only, reload and route changes do not request video until opt-in", async ({ page }) => {
    const requests = await recordYouTubeRequests(page);
    await page.goto("/en/");
    await page.getByRole("button", { name: "Configure" }).click();
    await page.locator("[data-consent-analytics]").check();
    await page.getByRole("button", { name: "Save choices" }).click();
    await page.goto(ARTICLE);
    await expectNoThumbnailSource(page.locator(".youtube-embed img"));
    await page.reload();
    await page.goto("/en/");
    await page.goto(ARTICLE);
    await expectNoThumbnailSource(page.locator(".youtube-embed img"));
    expect(requests).toEqual([]);
  });

  test("both categories may load the thumbnail after affirmative consent", async ({ page }) => {
    const requests = await recordYouTubeRequests(page);
    await page.goto("/en/");
    await page.getByRole("button", { name: "Accept all" }).click();
    await page.goto(ARTICLE);
    const thumbnail = page.locator(".youtube-embed img");
    await expect(thumbnail).toHaveAttribute("src", /i\.ytimg\.com\/vi\/pZ82pECqiUg/);
    await thumbnail.evaluate((image: HTMLImageElement) => (image.loading = "eager"));
    await expect.poll(() => requests.length).toBeGreaterThan(0);
    expect(requests.every((url) => new URL(url).hostname === "i.ytimg.com")).toBe(true);
    await expect(page.locator(".youtube-embed iframe")).toHaveCount(0);
  });

  test("deny leaves the actual embed local", async ({ page }) => {
    const requests = await recordYouTubeRequests(page);
    await page.goto("/en/");
    await page.getByRole("button", { name: "Reject all" }).click();
    await page.goto(ARTICLE);
    await expectNoThumbnailSource(page.locator(".youtube-embed img"));
    await expect(page.locator(".youtube-embed iframe")).toHaveCount(0);
    expect(requests).toEqual([]);
  });

  test("withdrawal immediately removes player and thumbnail and stays blocked on reload", async ({ page }) => {
    const requests = await recordYouTubeRequests(page);
    await allowVideos(page);
    await page.goto(ARTICLE);
    const embed = page.locator(".youtube-embed");
    await expect(embed.locator("img")).toBeVisible();
    await embed.getByRole("button", { name: /play/i }).click();
    await expect(embed.locator("iframe")).toBeVisible();

    const revoker = await page.context().newPage();
    await revoker.goto("/en/privacy/");
    await revoker.getByRole("button", { name: "Privacy choices" }).click();
    await revoker.locator("[data-consent-videos]").uncheck();
    await revoker.getByRole("button", { name: "Save choices" }).click();
    await expect(embed.locator("iframe")).toHaveCount(0);
    await expectNoThumbnailSource(embed.locator("img"));
    const countAfterWithdraw = requests.length;
    await page.reload();
    await expectNoThumbnailSource(page.locator(".youtube-embed img"));
    expect(requests.length).toBe(countAfterWithdraw);
    await revoker.close();
  });

  test("no-JavaScript markup exposes only the explicit link and makes no YouTube request", async ({ browser }) => {
    const context = await browser.newContext({ javaScriptEnabled: false });
    const page = await context.newPage();
    const requests = await recordYouTubeRequests(page);
    await page.goto(ARTICLE);
    const embed = page.locator(".youtube-embed");
    await expectNoThumbnailSource(embed.locator("img"));
    await expect(embed.locator("iframe")).toHaveCount(0);
    await expect(embed.getByRole("link", { name: /youtube/i })).toBeVisible();
    expect(requests).toEqual([]);
    await context.close();
  });
});
