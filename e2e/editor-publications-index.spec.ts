import { expect, test, type Locator } from "@playwright/test";

const captures = process.env.CAPTURE_DIR;

async function recordTextContrast(
  failures: string[],
  locator: Locator,
  label: string,
  requireImmediateColor: boolean,
): Promise<void> {
  const { ratio, foreground, background, transitionDuration } = await locator.evaluate((element) => {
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
    const foreground = getComputedStyle(element).color;
    let ancestor: Element | null = element;
    let background = "rgb(255, 255, 255)";
    while (ancestor) {
      const candidate = getComputedStyle(ancestor).backgroundColor;
      if (parseColor(candidate)[3] > 0) {
        background = candidate;
        break;
      }
      ancestor = ancestor.parentElement;
    }
    const foregroundLuminance = luminance(parseColor(foreground));
    const backgroundLuminance = luminance(parseColor(background));
    return {
      ratio:
        (Math.max(foregroundLuminance, backgroundLuminance) + 0.05) /
        (Math.min(foregroundLuminance, backgroundLuminance) + 0.05),
      foreground,
      background,
      transitionDuration: getComputedStyle(element).transitionDuration,
    };
  });
  if (requireImmediateColor && transitionDuration !== "0s") {
    failures.push(`${label}: transition-duration ${transitionDuration}`);
  }
  if (ratio < 4.5) failures.push(`${label}: ${foreground} on ${background} has ${ratio.toFixed(2)}:1 contrast`);
}

for (const langRoute of ["es/publicaciones", "en/posts"]) {
  test(`${langRoute} keeps the editor shell and renders linked publication cards`, async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.goto(`/${langRoute}/`);

    const index = page.locator("[data-editor-publications-index]");
    await expect(index).toBeVisible();
    await expect(page.locator(".shell__buffer")).toBeVisible();
    const helpButton = page.locator(".cv__shortcut-help");
    await expect(helpButton).toBeEnabled();
    await helpButton.click();
    await expect(page.locator(".cv__shortcut-dialog")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(index.locator("h1")).toHaveCount(1);
    await expect(index.locator(".editor-publications-index__grid")).toHaveCSS("display", "grid");
    expect(
      await index
        .locator(".editor-publications-index__grid")
        .evaluate((grid) => getComputedStyle(grid).gridTemplateColumns.split(" ").length),
    ).toBe(2);
    const cards = index.locator("[data-publication-card]");
    await expect(cards).toHaveCount(12);
    for (const card of await cards.all()) {
      const semanticOrder = await card.locator("a").evaluate((link) => {
        const selectors = [
          ".editor-publication-card__image",
          ".editor-publication-card__title",
          ".editor-publication-card__date",
          ".editor-publication-card__excerpt",
          ".editor-publication-card__footer",
        ];
        const elements = selectors.map((selector) => link.querySelector(selector));
        return {
          present: elements.every(Boolean),
          ordered: elements.every(
            (element, index) =>
              index === 0 ||
              Boolean(
                element && elements[index - 1]?.compareDocumentPosition(element) & Node.DOCUMENT_POSITION_FOLLOWING,
              ),
          ),
        };
      });
      expect(semanticOrder).toEqual({ present: true, ordered: true });
      await expect(card.locator("time")).toHaveCount(1);
      await expect(card.locator("footer [data-publication-kind]")).toHaveCount(1);
      await expect(card.locator("a")).toHaveCount(1);
      await expect(card.locator("time")).toHaveAttribute("datetime", /^\d{4}-\d{2}-\d{2}T/);
    }
    await expect(cards.locator("[data-publication-kind]")).toHaveCount(12);
    const kinds = await cards.locator("[data-publication-kind]").allTextContents();
    expect(kinds.join(" ")).not.toMatch(/[{}]/);
    expect(
      await cards.locator("img").evaluateAll((images) =>
        images.every((image) => {
          const img = image as HTMLImageElement;
          return img.complete && img.naturalWidth > 0 && img.naturalHeight > 0;
        }),
      ),
    ).toBe(true);
    await expect(cards.first().locator("a")).toHaveAttribute("href", /\//);
    await expect(cards.first().locator("time")).toHaveAttribute("datetime", /^\d{4}-\d{2}-\d{2}T/);
    await expect(cards.first().locator("img")).toHaveJSProperty("complete", true);
    await expect(cards.first().locator("img")).not.toHaveJSProperty("naturalWidth", 0);
    expect(await page.locator("html").evaluate((html) => html.scrollWidth)).toBeLessThanOrEqual(1440);
    expect(errors).toEqual([]);

    if (captures)
      await page.screenshot({ path: `${captures}/${langRoute.replace("/", "-")}-1440-dark.png`, fullPage: true });
    await page.locator("#theme-toggle").click();
    await page.waitForFunction(() => document.getAnimations().every((animation) => animation.playState !== "running"));
    if (captures)
      await page.screenshot({ path: `${captures}/${langRoute.replace("/", "-")}-1440-light.png`, fullPage: true });
    await page.setViewportSize({ width: 320, height: 844 });
    expect(
      await index
        .locator(".editor-publications-index__grid")
        .evaluate((grid) => getComputedStyle(grid).gridTemplateColumns.split(" ").length),
    ).toBe(1);
    expect(await page.locator("html").evaluate((html) => html.scrollWidth)).toBeLessThanOrEqual(320);
    if (captures)
      await page.screenshot({ path: `${captures}/${langRoute.replace("/", "-")}-320-light.png`, fullPage: true });
    await page.locator("#theme-toggle").click();
    await page.waitForFunction(() => document.getAnimations().every((animation) => animation.playState !== "running"));
    if (captures)
      await page.screenshot({ path: `${captures}/${langRoute.replace("/", "-")}-320-dark.png`, fullPage: true });
  });
}

for (const [langRoute, pagePath] of [
  ["es/publicaciones", "pagina/11"],
  ["en/posts", "page/11"],
]) {
  test(`${langRoute} mixed page 11 cards follow image-title-date-excerpt-metadata order at 320 and 1440`, async ({
    page,
  }) => {
    await page.addInitScript(() => localStorage.setItem("theme", "dark"));
    for (const width of [320, 1440]) {
      await page.setViewportSize({ width, height: 1000 });
      await page.goto(`/${langRoute}/${pagePath}/`);
      const cards = page.locator("[data-publication-card]");
      if (langRoute === "es/publicaciones") await expect(cards).toHaveCount(12);
      else await expect(cards).not.toHaveCount(0);
      for (const card of await cards.all()) {
        const result = await card.locator("a").evaluate((link) => {
          const selectors = [
            ".editor-publication-card__image",
            ".editor-publication-card__title",
            ".editor-publication-card__date",
            ".editor-publication-card__excerpt",
            ".editor-publication-card__footer",
          ];
          const elements = selectors.map((selector) => link.querySelector(selector));
          const rects = elements.map((element) => element?.getBoundingClientRect());
          return {
            count: link.querySelectorAll("time").length,
            ordered: elements.every((element, index) =>
              Boolean(
                element &&
                (index === 0 ||
                  elements[index - 1]?.compareDocumentPosition(element) & Node.DOCUMENT_POSITION_FOLLOWING),
              ),
            ),
            visibleOrder: rects.every((rect, index) =>
              Boolean(rect && (index === 0 || rect.top >= (rects[index - 1]?.bottom ?? 0) - 1)),
            ),
            aligned: rects.slice(1).every((rect) => Math.abs((rect?.left ?? 0) - (rects[1]?.left ?? 0)) < 1),
          };
        });
        expect(result.count).toBe(1);
        expect(result.ordered).toBe(true);
        expect(result.visibleOrder).toBe(true);
        expect(result.aligned).toBe(true);
        await expect(card.locator("a")).toHaveCount(1);
      }
      expect(await page.locator("html").evaluate((html) => html.scrollWidth)).toBeLessThanOrEqual(width);
      if (captures) {
        const label = `${langRoute.replace("/", "-")}-11-${width}`;
        await page.screenshot({ path: `${captures}/${label}-dark.png`, fullPage: true });
        await page.locator("#theme-toggle").click();
        await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
        await page.screenshot({ path: `${captures}/${label}-light.png`, fullPage: true });
        await page.locator("#theme-toggle").click();
        await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
      }
    }
  });

  test(`${langRoute} breadcrumbs remain readable through immediate theme changes at desktop and mobile widths`, async ({
    page,
  }) => {
    await page.addInitScript(() => localStorage.setItem("theme", "dark"));
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.goto(`/${langRoute}/${pagePath}/`);
    const contrastFailures: string[] = [];
    const breadcrumb = page.locator(".editor-publications-index__breadcrumbs a").first();
    const cardLink = page.locator(".editor-publication-card__link").first();
    const pagerLink = page.locator(".paginator__button--prev").first();
    const checkChrome = async (width: number, theme: "dark" | "light"): Promise<void> => {
      await recordTextContrast(contrastFailures, breadcrumb, `${langRoute} ${width}px ${theme} breadcrumb`, true);
      await recordTextContrast(contrastFailures, cardLink, `${langRoute} ${width}px ${theme} card link`, true);
      await recordTextContrast(contrastFailures, pagerLink, `${langRoute} ${width}px ${theme} pager link`, true);
    };

    await checkChrome(1440, "dark");
    if (captures) await page.screenshot({ path: `${captures}/${langRoute.replace("/", "-")}-11-1440-dark.png` });

    await page.locator("#theme-toggle").click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    await checkChrome(1440, "light");
    if (captures) await page.screenshot({ path: `${captures}/${langRoute.replace("/", "-")}-11-1440-light.png` });

    await page.setViewportSize({ width: 320, height: 844 });
    await checkChrome(320, "light");
    if (captures) await page.screenshot({ path: `${captures}/${langRoute.replace("/", "-")}-11-320-light.png` });

    await page.locator("#theme-toggle").click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await checkChrome(320, "dark");
    if (captures) await page.screenshot({ path: `${captures}/${langRoute.replace("/", "-")}-11-320-dark.png` });
    expect(contrastFailures).toEqual([]);
  });
}

test("short publication cards fill the shared row and remain clickable through their bottom edge", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto("/es/publicaciones/");

  const shortCard = page.locator("[data-publication-card]").filter({ hasText: "Express sin magia" });
  const longCard = page.locator("[data-publication-card]").filter({ hasText: "HTTP desde cero" });
  await expect(shortCard).toHaveCount(1);
  await expect(longCard).toHaveCount(1);
  const geometry = await shortCard.evaluate((card) => {
    const article = card.querySelector("article")!;
    const link = card.querySelector("a")!;
    const rect = (element: Element) => {
      const { top, right, bottom, left, width, height } = element.getBoundingClientRect();
      return { top, right, bottom, left, width, height };
    };
    return { card: rect(card), article: rect(article), link: rect(link) };
  });
  expect(geometry.article.height).toBeCloseTo(geometry.card.height - 2, 0);
  expect(geometry.link.height).toBeCloseTo(geometry.article.height, 0);

  const shortLink = shortCard.locator("a");
  const longLink = longCard.locator("a");
  const href = await shortLink.getAttribute("href");
  await shortCard.scrollIntoViewIfNeeded();
  const metrics = await shortCard.evaluate((card) => {
    const link = card.querySelector("a")!;
    const rect = link.getBoundingClientRect();
    const x = rect.left + rect.width / 2;
    const y = rect.bottom - 3;
    return { x, y, href: (document.elementFromPoint(x, y)?.closest("a") as HTMLAnchorElement | null)?.href };
  });
  expect(metrics.href).toBe(new URL(href!, page.url()).href);
  await page.mouse.move(metrics.x, metrics.y);
  await expect(shortLink).toHaveCSS("background-color", "rgba(239, 187, 53, 0.15)");
  await expect(longLink).not.toHaveCSS("background-color", "rgba(239, 187, 53, 0.15)");
  if (captures) await page.screenshot({ path: `${captures}/express-short-hover-desktop.png`, fullPage: true });

  await longLink.hover();
  await expect(longLink).toHaveCSS("background-color", "rgba(239, 187, 53, 0.15)");
  await expect(shortLink).not.toHaveCSS("background-color", "rgba(239, 187, 53, 0.15)");
  if (captures) await page.screenshot({ path: `${captures}/http-long-hover-desktop.png`, fullPage: true });

  const desktopHeight = geometry.card.height;
  await page.setViewportSize({ width: 320, height: 844 });
  const mobile = await shortCard.boundingBox();
  expect(mobile).not.toBeNull();
  expect(await page.locator("html").evaluate((html) => html.scrollWidth)).toBeLessThanOrEqual(320);
  await page.mouse.move(0, 0);
  expect((await shortCard.boundingBox())?.height).toBeCloseTo(mobile!.height, 0);
  if (captures) await page.screenshot({ path: `${captures}/express-mobile-dark.png`, fullPage: true });
  await page.locator("#theme-toggle").click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  expect((await shortCard.boundingBox())?.height).toBeCloseTo(mobile!.height, 0);
  expect(await page.locator("html").evaluate((html) => html.scrollWidth)).toBeLessThanOrEqual(320);
  if (captures) await page.screenshot({ path: `${captures}/express-mobile-light.png`, fullPage: true });
  expect(desktopHeight).toBeGreaterThan(0);
});

test("modified card clicks keep the native new-tab destination", async ({ page }) => {
  await page.goto("/es/publicaciones/");
  const originalUrl = page.url();
  const firstLink = page.locator("[data-publication-card] a").first();
  const href = await firstLink.getAttribute("href");
  const popupPromise = page.context().waitForEvent("page");
  await firstLink.click({ modifiers: ["Control"] });
  const popup = await popupPromise;
  await popup.waitForLoadState();
  expect(new URL(popup.url()).pathname.replace(/\/$/, "")).toBe(href?.replace(/\/$/, ""));
  expect(page.url()).toBe(originalUrl);
});

test("Spanish page 11 is mixed, chronological and paginates with native links", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 844 });
  await page.goto("/es/publicaciones/pagina/11/");
  const cards = page.locator("[data-publication-card]");
  await expect(cards).toHaveCount(12);
  const images = cards.locator("img");
  await images.evaluateAll((nodes) => nodes.forEach((node) => ((node as HTMLImageElement).loading = "eager")));
  await expect
    .poll(() =>
      images.evaluateAll((nodes) =>
        nodes.every((node) => {
          const image = node as HTMLImageElement;
          return image.complete && image.naturalWidth > 0 && image.naturalHeight > 0;
        }),
      ),
    )
    .toBe(true);
  const dates = await cards.locator("time").evaluateAll((times) => times.map((time) => time.getAttribute("datetime")));
  expect(dates).toEqual([...dates].sort((a, b) => Date.parse(b ?? "") - Date.parse(a ?? "")));
  const types = await cards.locator("[data-publication-kind]").allTextContents();
  expect(new Set(types).size).toBeGreaterThan(1);
  expect(types.join(" ")).not.toMatch(/[{}]/);
  const image = cards.first().locator("img");
  await expect(image).toHaveJSProperty("complete", true);
  const imageMetrics = await image.evaluate((img: HTMLImageElement) => ({
    naturalRatio: img.naturalWidth / img.naturalHeight,
    renderedRatio: img.getBoundingClientRect().width / img.getBoundingClientRect().height,
  }));
  expect(imageMetrics.naturalRatio).toBeGreaterThan(0);
  expect(Math.abs(imageMetrics.renderedRatio - imageMetrics.naturalRatio)).toBeLessThan(0.03);
  await expect(image).toHaveCSS("object-fit", "contain");
  expect(await page.locator("html").evaluate((html) => html.scrollWidth)).toBeLessThanOrEqual(320);
  if (captures) await page.screenshot({ path: `${captures}/es-page-11-320-dark.png`, fullPage: true });
  await page.locator("#theme-toggle").click();
  await page.waitForFunction(() => document.getAnimations().every((animation) => animation.playState !== "running"));
  if (captures) await page.screenshot({ path: `${captures}/es-page-11-320-light.png`, fullPage: true });
  const next = page.locator(".paginator__button--next");
  await expect(next).toHaveAttribute("href", "/es/publicaciones/pagina/12/");
  await next.focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/es\/publicaciones\/pagina\/12\/?$/);
  await expect(page.locator("[data-publication-card]")).toHaveCount(12);
  await page.setViewportSize({ width: 1440, height: 1000 });
  if (captures) await page.screenshot({ path: `${captures}/es-page-11-1440-light.png`, fullPage: true });
  await page.locator("#theme-toggle").click();
  await page.waitForFunction(() => document.getAnimations().every((animation) => animation.playState !== "running"));
  if (captures) await page.screenshot({ path: `${captures}/es-page-11-1440-dark.png`, fullPage: true });
});

test("English page 11 uses the English pager and retains real card content", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 844 });
  await page.goto("/en/posts/page/11/");
  const cards = page.locator("[data-publication-card]");
  const count = await cards.count();
  expect(count).toBeGreaterThan(0);
  expect(count).toBeLessThanOrEqual(12);
  const images = cards.locator("img");
  await images.evaluateAll((nodes) => nodes.forEach((node) => ((node as HTMLImageElement).loading = "eager")));
  await expect
    .poll(() =>
      images.evaluateAll((nodes) =>
        nodes.every((node) => {
          const image = node as HTMLImageElement;
          return image.complete && image.naturalWidth > 0 && image.naturalHeight > 0;
        }),
      ),
    )
    .toBe(true);
  await expect(page.locator(".paginator__button--prev")).toHaveAttribute("href", "/en/posts/page/10/");
  await expect(page.locator(".paginator__button--next")).toHaveCount(0);
  expect(await page.locator("html").evaluate((html) => html.scrollWidth)).toBeLessThanOrEqual(320);
  if (captures) await page.screenshot({ path: `${captures}/en-page-11-320-dark.png`, fullPage: true });
  await page.locator("#theme-toggle").click();
  await page.waitForFunction(() => document.getAnimations().every((animation) => animation.playState !== "running"));
  if (captures) await page.screenshot({ path: `${captures}/en-page-11-320-light.png`, fullPage: true });
  await page.setViewportSize({ width: 1440, height: 1000 });
  if (captures) await page.screenshot({ path: `${captures}/en-page-11-1440-light.png`, fullPage: true });
  await page.locator("#theme-toggle").click();
  await page.waitForFunction(() => document.getAnimations().every((animation) => animation.playState !== "running"));
  if (captures) await page.screenshot({ path: `${captures}/en-page-11-1440-dark.png`, fullPage: true });
});

test("last Spanish page has real bounds and no next link", async ({ page }) => {
  await page.goto("/es/publicaciones/");
  const lastHref = await page.locator(".paginator__button--last").getAttribute("href");
  expect(lastHref).toBeTruthy();
  await page.goto(lastHref!);
  const cardCount = await page.locator("[data-publication-card]").count();
  expect(cardCount).toBeGreaterThan(0);
  expect(cardCount).toBeLessThanOrEqual(12);
  await expect(page.locator(".paginator__button--next")).toHaveCount(0);
});

test("card links activate with Enter, Back restores the index route, and the index works without JavaScript", async ({
  page,
  browser,
}) => {
  await page.goto("/es/publicaciones/");
  const firstLink = page.locator("[data-publication-card] a").first();
  const destination = await firstLink.getAttribute("href");
  await firstLink.focus();
  const buffer = page.locator(".shell__buffer");
  await buffer.evaluate((element) => {
    element.scrollTop = 360;
  });
  const beforeNavigation = await buffer.evaluate((element) => element.scrollTop);
  expect(beforeNavigation).toBeGreaterThan(0);
  await page.keyboard.press("Enter");
  await page.waitForURL((url) => url.pathname.replace(/\/$/, "") === destination);
  await page.goBack();
  await expect(page).toHaveURL(/\/es\/publicaciones\/$/);
  await expect.poll(() => buffer.evaluate((element) => element.scrollTop)).toBe(beforeNavigation);

  const context = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 320, height: 844 } });
  const noScriptPage = await context.newPage();
  await noScriptPage.goto("/es/publicaciones/");
  await expect(noScriptPage.locator("[data-publication-card] a").first()).toHaveAttribute("href", /\/(es|en)\//);
  expect(await noScriptPage.locator("html").evaluate((html) => html.scrollWidth)).toBeLessThanOrEqual(320);
  await context.close();
});

for (const [route, pager] of [
  ["es/publicaciones", "pagina/2"],
  ["en/posts", "page/2"],
]) {
  test(`${route} page links use its localized route segment`, async ({ page }) => {
    await page.goto(`/${route}/`);
    await expect(page.locator(".paginator__button--next")).toHaveAttribute("href", `/${route}/${pager}/`);
  });
}
