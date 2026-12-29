import { expect, test } from "./fixtures";

const captures = process.env.CAPTURE_DIR;

test.describe("Series editor", () => {
  test("renders the localized Spanish directory with real grouped links", async ({ page }) => {
    for (const width of [320, 1440]) {
      await page.setViewportSize({ width, height: 1000 });
      await page.goto("/es/series/");
      const directory = page.locator("[data-editor-taxonomy-index='series']");
      await expect(page.locator('.editor-shell[data-editor-route="series"]')).toBeVisible();
      await expect(directory.locator("h1")).toHaveText("# Series");
      await expect(directory.locator("header p")).toHaveText("Series con reseñas de libros publicadas.");
      await expect(directory.locator(".taxonomy-list-grouped .taxonomy-list-grouped__section").first()).toBeVisible();
      const links = directory.locator(".taxonomy-row__name");
      await expect(links).not.toHaveCount(0);
      const names = await links.allTextContents();
      expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b, "es")));
      const firstHref = await links.first().getAttribute("href");
      expect(firstHref).toMatch(/^\/es\/series\/[a-z0-9-]+$/);
      await expect(directory.locator(".editor-taxonomy-directory__directory")).toHaveAttribute(
        "data-pagefind-ignore",
        "all",
      );
      const activeSeriesFile = page.locator(".editor-shell__rail a[href='/es/series'][aria-current='page']");
      if (width === 1440) await expect(activeSeriesFile).toBeVisible();
      else await expect(activeSeriesFile).toBeAttached();
      await expect(
        page.locator('details[data-editor-mobile-explorer] a[href="/es/series"][aria-current="page"]'),
      ).toBeAttached();
      await expect(page.locator('.editor-toolbar__tabs a[href*="series"][aria-current="page"]')).toHaveCount(1);
      await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", "https://fjp.es/es/series/");
      await expect(page.locator('link[rel="alternate"][hreflang="en"]')).toHaveAttribute(
        "href",
        "https://fjp.es/en/series/",
      );
      expect(await page.locator("html").evaluate((html) => html.scrollWidth)).toBeLessThanOrEqual(width);
      await page.mouse.move(0, 0);
      const firstLink = links.first();
      let firstLinkFocused = false;
      for (let index = 0; index < 64 && !firstLinkFocused; index += 1) {
        await page.keyboard.press("Tab");
        firstLinkFocused = await firstLink.evaluate((link) => document.activeElement === link);
      }
      expect(firstLinkFocused).toBe(true);
      await expect(directory.locator(".taxonomy-row").first()).toHaveCSS("outline-style", "solid");
      const firstCell = await directory.locator(".taxonomy-row").first().boundingBox();
      expect(firstCell?.height).toBeGreaterThanOrEqual(44);
      for (const theme of ["dark", "light"] as const) {
        const root = page.locator("html");
        if ((await root.getAttribute("data-theme")) !== theme) await page.locator("#theme-toggle").click();
        await expect(root).toHaveAttribute("data-theme", theme);
        if (captures)
          await page.screenshot({ path: `${captures}/series-index-es-${width}-${theme}.png`, fullPage: true });
      }
    }
  });

  test("keeps English index truthful and localized when no English series exist", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 844 });
    await page.goto("/en/series/");
    const directory = page.locator("[data-editor-taxonomy-index='series']");
    await expect(page.locator('.editor-shell[data-editor-route="series"]')).toBeVisible();
    await expect(directory.locator("h1")).toHaveText("# Series");
    const links = directory.locator(".taxonomy-row__name");
    if ((await links.count()) === 0) {
      await expect(directory.locator("header p")).toHaveCount(0);
      await expect(directory.locator("[data-editor-taxonomy-empty='series'] p")).toHaveText(
        "No series available at the moment.",
      );
    } else {
      await expect(directory.locator("header p")).toHaveText("Series with published book reviews.");
      await expect(links.first()).toHaveAttribute("href", /^\/en\/series\//);
    }
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", "https://fjp.es/en/series/");
    await expect(page.locator('link[rel="alternate"][hreflang="es"]')).toHaveAttribute(
      "href",
      "https://fjp.es/es/series/",
    );
    await expect(page.locator(".language-switcher")).toHaveAttribute("href", "/es/series");
    expect(await page.locator("html").evaluate((html) => html.scrollWidth)).toBeLessThanOrEqual(320);
    for (const theme of ["dark", "light"] as const) {
      const root = page.locator("html");
      if ((await root.getAttribute("data-theme")) !== theme) await page.locator("#theme-toggle").click();
      await expect(root).toHaveAttribute("data-theme", theme);
      if (captures) await page.screenshot({ path: `${captures}/series-index-en-320-${theme}.png`, fullPage: true });
    }
  });

  test("renders a Series detail using the shared shell and real book rows", async ({ page }) => {
    for (const width of [320, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto("/es/series/fjallbacka/");
      const detail = page.locator("[data-editor-series-detail]");
      await expect(page.locator('.editor-shell[data-editor-route="series"]')).toBeVisible();
      await expect(detail.locator("h1")).toHaveText("# Fjällbacka");
      const breadcrumbParts = detail.locator("nav[aria-label] a, nav[aria-label] span");
      await expect(breadcrumbParts).toHaveText(["Inicio", "/", "Series", "/", "Fjällbacka"]);
      await expect(detail.locator("nav [aria-current='page']")).toHaveText("Fjällbacka");
      await expect(detail.locator("[data-book-row]")).not.toHaveCount(0);
      await expect(detail.locator("[data-book-row] .book-index-row__cover").first()).toBeVisible();
      await expect(detail.locator("[data-book-row] .book-index-row__title").first()).not.toBeEmpty();
      await expect(detail.locator("[data-book-row] .book-index-row__author").first()).toBeVisible();
      await expect(detail.locator("[data-book-row] time").first()).toHaveAttribute("datetime", /^\d{4}-\d{2}-\d{2}T/);
      await expect(detail.locator("[data-book-row] .book-index-row__link").first()).toHaveAttribute(
        "href",
        /^\/es\/libros\//,
      );
      await expect(detail.locator("[data-book-row] .book-index-row__series-order").first()).toHaveAttribute(
        "data-series-order",
        /^\d+$/,
      );
      await expect(detail.locator("[data-pagefind-meta='title']")).toHaveText("Series: Fjällbacka");
      await expect(page).toHaveTitle(/Series: Fjällbacka/);
      await expect(detail.locator(".editor-taxonomy-books__rows")).toHaveAttribute("data-pagefind-ignore", "all");
      await expect(detail.locator(".editor-taxonomy-books")).not.toHaveAttribute("data-pagefind-ignore");
      await expect(detail.locator(".paginator")).toHaveCount(0);
      await expect(page.locator("link[rel='canonical']")).toHaveAttribute(
        "href",
        "https://fjp.es/es/series/fjallbacka/",
      );
      await expect(page.locator(".language-switcher")).toBeDisabled();
      expect(await page.locator("html").evaluate((html) => html.scrollWidth)).toBeLessThanOrEqual(width);
      for (const theme of ["light", "dark"] as const) {
        const root = page.locator("html");
        if ((await root.getAttribute("data-theme")) !== theme) await page.locator("#theme-toggle").click();
        await expect(root).toHaveAttribute("data-theme", theme);
        if (captures)
          await page.screenshot({ path: `${captures}/series-detail-${width}-${theme}.png`, fullPage: true });
      }
    }

    for (const width of [320, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto("/es/series/cancion-de-hielo-y-fuego/");
      const juegoDeTronos = page.locator("[data-book-row]").filter({ hasText: "Juego de tronos" });
      await expect(juegoDeTronos.locator(".book-index-row__title")).toHaveText("Juego de tronos");
      await expect(juegoDeTronos.locator(".book-index-row__author")).toHaveText("George R. R. Martin");
      for (const theme of ["light", "dark"] as const) {
        const root = page.locator("html");
        if ((await root.getAttribute("data-theme")) !== theme) await page.locator("#theme-toggle").click();
        await expect(root).toHaveAttribute("data-theme", theme);
        if (captures)
          await page.screenshot({ path: `${captures}/series-juego-de-tronos-${width}-${theme}.png`, fullPage: true });
      }
    }
  });
});
