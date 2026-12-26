import { expect, test, type Locator } from "./fixtures";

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
  test(`${langRoute} keeps the editor shell and renders linked publication rows`, async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.goto(`/${langRoute}/`);

    const index = page.locator("[data-editor-publications-index]");
    await expect(index).toBeVisible();
    await expect(page.locator(".editor-shell__buffer")).toBeVisible();
    const helpButton = page.locator(".editor-statusline__shortcut-help");
    await expect(helpButton).toBeEnabled();
    await helpButton.click();
    await expect(page.locator(".editor-statusline__shortcut-dialog")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(index.locator("h1")).toHaveCount(1);
    await expect(index.locator(".editor-publications-index__list")).toBeVisible();
    const rows = index.locator("[data-publication-row]");
    await expect(rows).toHaveCount(12);
    // No cover art in the feed, and one link per row named by its title.
    await expect(rows.locator("img")).toHaveCount(0);
    for (const row of await rows.all()) {
      const semanticOrder = await row.evaluate((element) => {
        const selectors = [
          ".publication-row__title",
          ".publication-row__date",
          ".publication-row__excerpt",
          ".publication-row__meta",
        ];
        const elements = selectors.map((selector) => element.querySelector(selector));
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
      await expect(row.locator("time")).toHaveCount(1);
      await expect(row.locator("[data-publication-kind]")).toHaveCount(1);
      await expect(row.locator("a")).toHaveCount(1);
      await expect(row.locator("time")).toHaveAttribute("datetime", /^\d{4}-\d{2}-\d{2}$/);
      const title = await row.locator(".publication-row__title").innerText();
      await expect(row.locator("a")).toHaveAccessibleName(title.trim());
    }
    await expect(rows.locator("[data-publication-kind]")).toHaveCount(12);
    const kinds = await rows.locator("[data-publication-kind]").allTextContents();
    expect(kinds.join(" ")).not.toMatch(/[{}]/);
    await expect(rows.first().locator("a")).toHaveAttribute("href", /\//);
    await expect(rows.first().locator("time")).toHaveAttribute("datetime", /^\d{4}-\d{2}-\d{2}$/);
    // Equivalent rows align exactly: titles, excerpts and meta share
    // one left edge, dates share one right edge, and only the latest
    // row is current, with the accent rail and no fill.
    const geometry = await rows.evaluateAll((elements) =>
      elements.map((element) => {
        const rect = (selector: string) => element.querySelector(selector)!.getBoundingClientRect();
        const style = getComputedStyle(element);
        return {
          titleX: rect(".publication-row__title").x,
          excerptX: rect(".publication-row__excerpt").x,
          metaX: rect(".publication-row__meta").x,
          dateRight: rect(".publication-row__date").right,
          height: element.getBoundingClientRect().height,
          current: element.classList.contains("publication-row--current"),
          background: style.backgroundColor,
          shadow: style.boxShadow,
          dateColor: getComputedStyle(element.querySelector("time")!).color,
          metaColor: getComputedStyle(element.querySelector(".publication-row__meta")!).color,
          titleDecoration: getComputedStyle(element.querySelector(".publication-row__title-link")!).textDecorationLine,
        };
      }),
    );
    for (const row of geometry) {
      expect(row.titleX).toBeCloseTo(geometry[0].titleX, 0);
      expect(row.excerptX).toBeCloseTo(row.titleX, 0);
      expect(row.metaX).toBeCloseTo(row.titleX, 0);
      expect(row.dateRight).toBeCloseTo(geometry[0].dateRight, 0);
      expect(row.height).toBeGreaterThanOrEqual(44);
      expect(row.background).toBe("rgba(0, 0, 0, 0)");
      expect(row.titleDecoration).toBe("none");
      // The kind context is muted, on the same colour as a resting date.
      expect(row.metaColor).toBe(geometry[1].dateColor);
    }
    expect(geometry.filter((row) => row.current)).toHaveLength(1);
    expect(geometry[0].current).toBe(true);
    expect(geometry[0].shadow).toContain("inset");
    expect(geometry[1].shadow).toBe("none");
    expect(geometry[0].dateColor).not.toBe(geometry[1].dateColor);
    expect(await page.locator("html").evaluate((html) => html.scrollWidth)).toBeLessThanOrEqual(1440);
    expect(errors).toEqual([]);

    if (captures)
      await page.screenshot({ path: `${captures}/${langRoute.replace("/", "-")}-1440-dark.png`, fullPage: true });
    await page.locator("#theme-toggle").click();
    await page.waitForFunction(() => document.getAnimations().every((animation) => animation.playState !== "running"));
    if (captures)
      await page.screenshot({ path: `${captures}/${langRoute.replace("/", "-")}-1440-light.png`, fullPage: true });
    await page.setViewportSize({ width: 320, height: 844 });
    // On mobile the date drops under the title, on the same left edge.
    const mobileRow = await rows.first().evaluate((element) => {
      const title = element.querySelector(".publication-row__title")!.getBoundingClientRect();
      const date = element.querySelector(".publication-row__date")!.getBoundingClientRect();
      return { titleX: title.x, dateX: date.x, dateBelowTitle: date.top >= title.bottom - 1 };
    });
    expect(mobileRow.dateX).toBeCloseTo(mobileRow.titleX, 0);
    expect(mobileRow.dateBelowTitle).toBe(true);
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
  test(`${langRoute} mixed page 11 rows follow title-date-excerpt-metadata order at 320 and 1440`, async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem("theme", "dark"));
    for (const width of [320, 1440]) {
      await page.setViewportSize({ width, height: 1000 });
      await page.goto(`/${langRoute}/${pagePath}/`);
      const rows = page.locator("[data-publication-row]");
      if (langRoute === "es/publicaciones") await expect(rows).toHaveCount(12);
      else await expect(rows).not.toHaveCount(0);
      // Page 11 is not the latest page: no row is current here.
      await expect(page.locator(".publication-row--current")).toHaveCount(0);
      for (const row of await rows.all()) {
        const result = await row.evaluate((element) => {
          const selectors = [
            ".publication-row__title",
            ".publication-row__date",
            ".publication-row__excerpt",
            ".publication-row__meta",
          ];
          const elements = selectors.map((selector) => element.querySelector(selector));
          const rects = elements.map((element) => element?.getBoundingClientRect());
          return {
            count: element.querySelectorAll("time").length,
            images: element.querySelectorAll("img").length,
            ordered: elements.every((element, index) =>
              Boolean(
                element &&
                (index === 0 ||
                  elements[index - 1]?.compareDocumentPosition(element) & Node.DOCUMENT_POSITION_FOLLOWING),
              ),
            ),
            // Excerpt and meta stack under the header in that order.
            stacked: Boolean(
              rects[2] && rects[3] && rects[3].top >= rects[2].bottom - 1 && rects[2].top >= (rects[0]?.top ?? 0),
            ),
            aligned: [rects[0], rects[2], rects[3]].every(
              (rect) => Math.abs((rect?.left ?? 0) - (rects[0]?.left ?? 0)) < 1,
            ),
          };
        });
        expect(result.count).toBe(1);
        expect(result.images).toBe(0);
        expect(result.ordered).toBe(true);
        expect(result.stacked).toBe(true);
        expect(result.aligned).toBe(true);
        await expect(row.locator("a")).toHaveCount(1);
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
    const breadcrumb = page.locator(".breadcrumbs a").first();
    const rowLink = page.locator(".publication-row__title-link").first();
    const pagerLink = page.locator(".paginator__button--prev").first();
    const checkChrome = async (width: number, theme: "dark" | "light"): Promise<void> => {
      await recordTextContrast(contrastFailures, breadcrumb, `${langRoute} ${width}px ${theme} breadcrumb`, true);
      await recordTextContrast(contrastFailures, rowLink, `${langRoute} ${width}px ${theme} row link`, true);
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

test("hover is the tint surface and current is the rail, never the same mark", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto("/es/publicaciones/");

  const rows = page.locator("[data-publication-row]");
  const current = rows.first();
  const second = rows.nth(1);
  await expect(current).toHaveClass(/publication-row--current/);
  // At rest the current row has the rail and accent date, no fill;
  // the second row has neither mark.
  const resting = await page.evaluate(() => {
    const [first, next] = [...document.querySelectorAll("[data-publication-row]")];
    const read = (row: Element) => ({
      background: getComputedStyle(row).backgroundColor,
      shadow: getComputedStyle(row).boxShadow,
      dateColor: getComputedStyle(row.querySelector("time")!).color,
      titleColor: getComputedStyle(row.querySelector(".publication-row__title-link")!).color,
      titleDecoration: getComputedStyle(row.querySelector(".publication-row__title-link")!).textDecorationLine,
    });
    return { first: read(first), next: read(next) };
  });
  expect(resting.first.background).toBe("rgba(0, 0, 0, 0)");
  expect(resting.first.shadow).toContain("inset");
  expect(resting.next.background).toBe("rgba(0, 0, 0, 0)");
  expect(resting.next.shadow).toBe("none");
  expect(resting.first.dateColor).not.toBe(resting.next.dateColor);
  expect(resting.first.titleDecoration).toBe("none");

  // Hovering the second row through its excerpt tints only that row
  // and underlines its title in the accent; the current row keeps
  // its rail and stays untinted, so the two states cannot merge.
  const secondExcerpt = await second.locator(".publication-row__excerpt").boundingBox();
  await page.mouse.move(secondExcerpt!.x + secondExcerpt!.width / 2, secondExcerpt!.y + secondExcerpt!.height / 2);
  await expect(second).toHaveCSS("background-color", "rgba(239, 187, 53, 0.15)");
  await expect(current).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  const hoveredTitle = await second.locator(".publication-row__title-link").evaluate((link) => {
    const style = getComputedStyle(link);
    return { color: style.color, decoration: style.textDecorationLine };
  });
  expect(hoveredTitle.decoration).toBe("underline");
  expect(hoveredTitle.color).toBe(resting.first.dateColor);
  if (captures) await page.screenshot({ path: `${captures}/publications-hover-second-desktop.png` });

  // The whole row answers through its bottom edge, meta included.
  const href = await second.locator("a").getAttribute("href");
  const metrics = await second.evaluate((row) => {
    const rect = row.getBoundingClientRect();
    const x = rect.left + rect.width / 2;
    const y = rect.bottom - 3;
    return { x, y, href: (document.elementFromPoint(x, y)?.closest("a") as HTMLAnchorElement | null)?.href };
  });
  expect(metrics.href).toBe(new URL(href!, page.url()).href);

  // Hovering the current row adds the surface to the rail: both
  // marks at once, still distinguishable from a plain hover.
  const currentExcerpt = await current.locator(".publication-row__excerpt").boundingBox();
  await page.mouse.move(currentExcerpt!.x + currentExcerpt!.width / 2, currentExcerpt!.y + currentExcerpt!.height / 2);
  await expect(current).toHaveCSS("background-color", "rgba(239, 187, 53, 0.15)");
  const currentHovered = await current.evaluate((row) => getComputedStyle(row).boxShadow);
  expect(currentHovered).toContain("inset");
  await expect(second).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");

  const desktopHeight = (await second.boundingBox())!.height;
  await page.setViewportSize({ width: 320, height: 844 });
  const mobile = await second.boundingBox();
  expect(mobile).not.toBeNull();
  expect(await page.locator("html").evaluate((html) => html.scrollWidth)).toBeLessThanOrEqual(320);
  await page.mouse.move(0, 0);
  expect((await second.boundingBox())?.height).toBeCloseTo(mobile!.height, 0);
  if (captures) await page.screenshot({ path: `${captures}/publications-row-mobile-dark.png`, fullPage: true });
  await page.locator("#theme-toggle").click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  expect((await second.boundingBox())?.height).toBeCloseTo(mobile!.height, 0);
  expect(await page.locator("html").evaluate((html) => html.scrollWidth)).toBeLessThanOrEqual(320);
  if (captures) await page.screenshot({ path: `${captures}/publications-row-mobile-light.png`, fullPage: true });
  expect(desktopHeight).toBeGreaterThanOrEqual(44);
});

test("modified row clicks keep the native new-tab destination", async ({ page }) => {
  await page.goto("/es/publicaciones/");
  const originalUrl = page.url();
  const firstLink = page.locator("[data-publication-row] a").first();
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
  const rows = page.locator("[data-publication-row]");
  await expect(rows).toHaveCount(12);
  await expect(rows.locator("img")).toHaveCount(0);
  const dates = await rows.locator("time").evaluateAll((times) => times.map((time) => time.getAttribute("datetime")));
  expect(dates).toEqual([...dates].sort((a, b) => Date.parse(b ?? "") - Date.parse(a ?? "")));
  const types = await rows.locator("[data-publication-kind]").allTextContents();
  expect(new Set(types).size).toBeGreaterThan(1);
  expect(types.join(" ")).not.toMatch(/[{}]/);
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
  await expect(page.locator("[data-publication-row]")).toHaveCount(12);
  await page.setViewportSize({ width: 1440, height: 1000 });
  if (captures) await page.screenshot({ path: `${captures}/es-page-11-1440-light.png`, fullPage: true });
  await page.locator("#theme-toggle").click();
  await page.waitForFunction(() => document.getAnimations().every((animation) => animation.playState !== "running"));
  if (captures) await page.screenshot({ path: `${captures}/es-page-11-1440-dark.png`, fullPage: true });
});

test("English page 11 uses the English pager and retains real row content", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 844 });
  await page.goto("/en/posts/page/11/");
  const rows = page.locator("[data-publication-row]");
  const count = await rows.count();
  expect(count).toBeGreaterThan(0);
  expect(count).toBeLessThanOrEqual(12);
  await expect(rows.locator("img")).toHaveCount(0);
  await expect(page.locator(".paginator__button--prev")).toHaveAttribute("href", "/en/posts/page/10/");
  await expect(page.locator("a.paginator__button--next")).toHaveCount(0);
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
  const rowCount = await page.locator("[data-publication-row]").count();
  expect(rowCount).toBeGreaterThan(0);
  expect(rowCount).toBeLessThanOrEqual(12);
  await expect(page.locator("a.paginator__button--next")).toHaveCount(0);
});

test("row links activate with Enter, Back restores the index route, and the index works without JavaScript", async ({
  page,
  browser,
}) => {
  await page.goto("/es/publicaciones/");
  const firstLink = page.locator("[data-publication-row] a").first();
  const destination = await firstLink.getAttribute("href");
  await firstLink.focus();
  const buffer = page.locator(".editor-shell__buffer");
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
  await expect(noScriptPage.locator("[data-publication-row] a").first()).toHaveAttribute("href", /\/(es|en)\//);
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
