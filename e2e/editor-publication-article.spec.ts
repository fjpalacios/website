import { expect, test, type Locator } from "./fixtures";

const captures = process.env.CAPTURE_DIR;

async function recordTextContrast(failures: string[], locator: Locator, label: string): Promise<void> {
  const { ratio, foreground, background } = await locator.evaluate((element) => {
    const parseColor = (value: string): [number, number, number, number] => {
      const channels = value.match(/[\d.]+/g)?.map(Number) ?? [];
      return [channels[0] ?? 0, channels[1] ?? 0, channels[2] ?? 0, channels[3] ?? 1];
    };
    const luminance = (value: [number, number, number, number]): number => {
      const channels = value.slice(0, 3).map((channel) => {
        const normalized = channel / 255;
        return normalized <= 0.04045 ? normalized / 12.92 : ((normalized + 0.055) / 1.055) ** 2.4;
      });
      return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
    };
    const foregroundColor = getComputedStyle(element).color;
    let ancestor: Element | null = element;
    let backgroundColor = "rgb(255, 255, 255)";
    while (ancestor) {
      const candidate = getComputedStyle(ancestor).backgroundColor;
      if (parseColor(candidate)[3] > 0) {
        backgroundColor = candidate;
        break;
      }
      ancestor = ancestor.parentElement;
    }
    const light = luminance(parseColor(foregroundColor));
    const dark = luminance(parseColor(backgroundColor));
    return {
      ratio: (Math.max(light, dark) + 0.05) / (Math.min(light, dark) + 0.05),
      foreground: foregroundColor,
      background: backgroundColor,
    };
  });
  if (ratio < 4.5) failures.push(`${label}: ${foreground} on ${background} has ${ratio.toFixed(2)}:1 contrast`);
}

for (const [route, title, translatedRoute] of [
  [
    "/es/publicaciones/historia-de-la-informatica-1/",
    "Historia de la informática (I)",
    "/en/posts/history-of-computing-1",
  ],
  ["/en/posts/history-of-computing-1/", "History of Computing (I)", "/es/publicaciones/historia-de-la-informatica-1"],
] as const) {
  test(`${route} renders the article in the editor shell and preserves its translation`, async ({ page }) => {
    const errors: string[] = [];
    const contrastFailures: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.goto(route);

    await expect(page.locator(".shell__buffer")).toBeVisible();
    const article = page.locator("[data-editor-publication-article]");
    await expect(article).toBeVisible();
    expect(
      await page.locator(".shell").evaluate((shell) => shell.matches(".shell:has([data-editor-publication-article])")),
    ).toBe(true);
    await expect(article.locator("h1")).toHaveCount(1);
    await expect(article.locator("h1")).toHaveText(title);
    await expect(article.locator("time")).toHaveAttribute("datetime", /^2017-10-18T/);
    await expect(article.locator("img").first()).toHaveJSProperty("complete", true);
    expect(
      await article
        .locator("img")
        .first()
        .evaluate((image: HTMLImageElement) => image.naturalWidth),
    ).toBeGreaterThan(0);
    await expect(article.locator("[data-pagefind-meta='title']")).toHaveText(title);
    await expect(page.locator("[data-pagefind-body]")).toHaveCount(1);
    await expect(article.locator(".editor-publication-masthead__breadcrumbs")).toHaveAttribute(
      "data-pagefind-ignore",
      "",
    );
    await expect(article.locator(".editor-publication-article__categories")).not.toHaveAttribute(
      "data-pagefind-ignore",
    );
    await expect(article.locator(".share")).not.toHaveAttribute("data-pagefind-ignore");
    const languageSwitch = page.locator(".shell__language a");
    await expect(languageSwitch).toHaveAttribute("href", translatedRoute);
    await expect(page.locator("link[rel='canonical']")).toHaveAttribute("href", `https://fjp.es${route}`);
    await expect(page.locator("link[rel='alternate'][hreflang]")).toHaveCount(2);
    await expect(page.locator("link[rel='alternate'][type='application/rss+xml']")).toHaveCount(
      route.startsWith("/en/") ? 2 : 3,
    );
    await expect(page.locator("meta[property='og:image']")).toHaveAttribute("content", /^https:\/\//);
    await expect(page.locator("meta[name='twitter:image']")).toHaveAttribute("content", /^https:\/\//);
    await expect(page.locator("link[rel='preload'][as='image']")).toHaveCount(1);
    const routedSlug = route.split("/").filter(Boolean).at(-1);
    expect(routedSlug).toBeTruthy();
    await expect(page.locator(".cv__statusline")).toContainText(`${routedSlug}.md`);
    await expect(page.locator(".cv__statusline")).not.toContainText("undefined.md");
    const schemas = await page.locator("script[type='application/ld+json']").allTextContents();
    expect(schemas.some((schema) => JSON.parse(schema)["@type"] === "BlogPosting")).toBe(true);
    await expect(article.locator(".editor-publication-article__body h3").first()).toHaveAttribute("id", /.+/);
    await expect(article.locator(".editor-publication-article__body a[href^='https://']").first()).toBeVisible();
    const articleLinks = article.locator(".editor-publication-article__body a[href]");
    const linkStyles = await articleLinks.evaluateAll((links) =>
      links
        .filter((link) => link.textContent?.trim())
        .map((link) => {
          const style = getComputedStyle(link);
          return {
            color: style.color,
            decoration: style.textDecorationLine,
            decorationColor: style.textDecorationColor,
          };
        }),
    );
    expect(linkStyles.length).toBeGreaterThan(0);
    const getExpectedAccent = async () =>
      article.evaluate((element) => {
        const probe = document.createElement("span");
        probe.style.color = "var(--editor-accent)";
        element.append(probe);
        const color = getComputedStyle(probe).color;
        probe.remove();
        return color;
      });
    const expectedAccent = await getExpectedAccent();
    expect(
      linkStyles.every(
        ({ decoration, color, decorationColor }) =>
          decoration.includes("underline") && decorationColor === color && color === expectedAccent,
      ),
    ).toBe(true);
    const categoryLinks = article.locator(".editor-publication-article__categories a[href]");
    const assertCategoryLinksUseAccent = async (accent: string) => {
      const categoryStyles = await categoryLinks.evaluateAll((links) =>
        links.map((link) => {
          const style = getComputedStyle(link);
          return { color: style.color, line: style.textDecorationLine, decoration: style.textDecorationColor };
        }),
      );
      expect(categoryStyles.length).toBeGreaterThan(0);
      expect(
        categoryStyles.every(
          ({ color, line, decoration }) => color === accent && line.includes("underline") && decoration === color,
        ),
      ).toBe(true);
    };
    await assertCategoryLinksUseAccent(expectedAccent);
    expect(await page.locator("html").evaluate((html) => html.scrollWidth)).toBeLessThanOrEqual(1440);
    const banner = article.locator(".editor-publication-masthead__banner");
    const bannerMetrics = await banner.evaluate((image: HTMLImageElement) => ({
      renderedRatio: image.getBoundingClientRect().width / image.getBoundingClientRect().height,
      naturalRatio: image.naturalWidth / image.naturalHeight,
      decoded: image.complete && image.naturalWidth > 0,
      hasResponsiveSources: Boolean(image.srcset),
    }));
    expect(bannerMetrics.decoded).toBe(true);
    await expect(banner).toHaveAttribute("alt", title);
    expect(bannerMetrics.hasResponsiveSources).toBe(true);
    expect(Math.abs(bannerMetrics.renderedRatio - bannerMetrics.naturalRatio)).toBeLessThan(0.03);
    const routeName = route.split("/").filter(Boolean).slice(0, 2).join("-");
    const currentTab = page.locator(".cv__tabs .cv__tab[aria-current='page']");
    const desktopRailLabel = page.locator(".shell__rail .cv__file--named").first();
    const desktopContact = page.locator(".shell__contacts a").first();
    const breadcrumbs = page.locator(".editor-publication-masthead__breadcrumbs a").first();
    for (const chromeLink of [currentTab, desktopRailLabel, desktopContact, breadcrumbs]) {
      await expect(chromeLink).toHaveCSS("transition-property", "none");
    }
    await recordTextContrast(contrastFailures, desktopRailLabel, "desktop explorer filename in dark theme");
    await recordTextContrast(contrastFailures, currentTab, "desktop active tab in dark theme");
    await recordTextContrast(contrastFailures, breadcrumbs, "desktop breadcrumb in dark theme");
    if (captures) await page.screenshot({ path: `${captures}/${routeName}-1440-dark.png`, fullPage: true });
    await page.locator("#theme-toggle").click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    await page.waitForFunction(() => document.getAnimations().every((animation) => animation.playState !== "running"));
    await assertCategoryLinksUseAccent(await getExpectedAccent());
    await recordTextContrast(contrastFailures, desktopRailLabel, "desktop explorer filename in light theme");
    await recordTextContrast(contrastFailures, currentTab, "desktop active tab in light theme");
    await recordTextContrast(contrastFailures, breadcrumbs, "desktop breadcrumb in light theme");
    if (captures) await page.screenshot({ path: `${captures}/${routeName}-1440-light.png`, fullPage: true });
    await page.setViewportSize({ width: 320, height: 844 });
    expect(await page.locator("html").evaluate((html) => html.scrollWidth)).toBeLessThanOrEqual(320);
    const mobileExplorer = page.locator(".shell__mobile-explorer");
    await mobileExplorer.locator("summary").click();
    const mobileRailLabel = mobileExplorer.locator(".cv__file--named").first();
    await recordTextContrast(contrastFailures, mobileRailLabel, "mobile explorer filename in light theme");
    await recordTextContrast(contrastFailures, currentTab, "mobile active tab in light theme");
    await recordTextContrast(contrastFailures, breadcrumbs, "mobile breadcrumb in light theme");
    if (captures) await page.screenshot({ path: `${captures}/${routeName}-320-light.png`, fullPage: true });
    await page.locator("#theme-toggle").click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await recordTextContrast(contrastFailures, mobileRailLabel, "mobile explorer filename in dark theme");
    await recordTextContrast(contrastFailures, currentTab, "mobile active tab in dark theme");
    await recordTextContrast(contrastFailures, breadcrumbs, "mobile breadcrumb in dark theme");
    if (captures) await page.screenshot({ path: `${captures}/${routeName}-320-dark.png`, fullPage: true });
    expect(contrastFailures).toEqual([]);
    expect(errors).toEqual([]);
  });
}

test("article pane scroll survives Back and Forward through toolbar and full-page navigation", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/es/publicaciones/historia-de-la-informatica-1/");
  const buffer = page.locator(".shell__buffer");
  await buffer.evaluate((pane) => {
    pane.scrollTop = 480;
  });
  const articleScroll = await buffer.evaluate((pane) => pane.scrollTop);
  expect(articleScroll).toBeGreaterThan(0);

  const publicationsTab = page.locator('.cv__tabs .cv__tab[href="/es/publicaciones"]');
  await expect(publicationsTab).toBeVisible();
  // The shell links omit the trailing slash while direct visits keep it, and the
  // site runs with Astro's trailingSlash "ignore", so compare the bare pathname.
  const pathname = (): string => new URL(page.url()).pathname.replace(/\/$/, "");
  await publicationsTab.click();
  await expect.poll(pathname).toBe("/es/publicaciones");
  await page.goBack();
  await expect.poll(pathname).toBe("/es/publicaciones/historia-de-la-informatica-1");
  await expect(page.locator("[data-editor-publication-article] h1")).toHaveText("Historia de la informática (I)");
  await expect.poll(() => buffer.evaluate((pane) => pane.scrollTop)).toBe(articleScroll);
  await page.goForward();
  await expect.poll(pathname).toBe("/es/publicaciones");
  await page.goBack();
  await expect.poll(pathname).toBe("/es/publicaciones/historia-de-la-informatica-1");
  await expect.poll(() => buffer.evaluate((pane) => pane.scrollTop)).toBe(articleScroll);

  await page.goto("/es/cv/");
  await expect(page.locator(".cv-page")).toBeVisible();
  await page.goBack();
  await expect.poll(pathname).toBe("/es/publicaciones/historia-de-la-informatica-1");
  await expect(page.locator("[data-editor-publication-article] h1")).toHaveText("Historia de la informática (I)");
  await expect.poll(() => buffer.evaluate((pane) => pane.scrollTop)).toBe(articleScroll);
});

test("an untranslated Spanish post retains the legacy language-switch availability", async ({ page, browser }) => {
  await page.goto("/es/publicaciones/libros-leidos-durante-2012/");
  const switcher = page.locator(".shell__language");
  await expect(switcher).toBeVisible();
  await expect(switcher.locator("button")).toHaveCount(1);
  await expect(switcher.locator("button")).toBeDisabled();
  await expect(page.locator("[data-editor-publication-article] h1")).toHaveCount(1);

  const context = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 320, height: 844 } });
  const noScriptPage = await context.newPage();
  await noScriptPage.goto("/es/publicaciones/historia-de-la-informatica-1/");
  await expect(noScriptPage.locator("[data-editor-publication-article] h1")).toHaveText(
    "Historia de la informática (I)",
  );
  await expect(noScriptPage.locator(".editor-publication-article__body #en-aquellos-tiempos")).toBeVisible();
  expect(await noScriptPage.locator("html").evaluate((html) => html.scrollWidth)).toBeLessThanOrEqual(320);
  await context.close();
});
