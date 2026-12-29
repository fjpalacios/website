import { expect, test } from "./fixtures";

const captures = process.env.CAPTURE_DIR;

test.describe("Genres editor", () => {
  test("renders the localized Spanish genre index and preserves real directory links", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.goto("/es/generos/");
    const directory = page.locator("[data-editor-taxonomy-index='genres']");
    await expect(directory.locator("h1")).toHaveText("# Géneros");
    await expect(directory.locator("header p")).toHaveText("Géneros con reseñas de libros publicadas.");
    await expect(directory.locator(".taxonomy-row")).not.toHaveCount(0);
    await expect(directory.locator("a[href='/es/generos/terror']")).toBeVisible();
    await expect(directory.locator(".taxonomy-row__count").first()).toHaveText(/\(\d+ libros?\)/);
    await expect(directory.locator(".editor-taxonomy-directory__directory")).toHaveAttribute(
      "data-pagefind-ignore",
      "all",
    );
    await expect(page.locator('.editor-shell[data-editor-route="genres"]')).toBeVisible();
    await expect(page.locator('.editor-shell__rail a[href="/es/generos"][aria-current="page"]')).toBeVisible();
    await expect(
      page.locator('details[data-editor-mobile-explorer] a[href="/es/generos"][aria-current="page"]'),
    ).toBeAttached();
    await expect(directory.locator("button")).toHaveCount(0);
    await expect(page.locator('.editor-toolbar__tabs a[href*="generos"][aria-current="page"]')).toHaveCount(1);
    await expect(page.locator("link[rel='canonical']")).toHaveAttribute("href", "https://fjp.es/es/generos/");
    await expect(page.locator("link[rel='alternate'][hreflang='en']")).toHaveAttribute(
      "href",
      "https://fjp.es/en/genres/",
    );
  });

  test("keeps the existing English index route and honest empty/content state", async ({ page }) => {
    await page.goto("/en/genres/");
    const directory = page.locator("[data-editor-taxonomy-index='genres']");
    await expect(directory.locator("h1")).toHaveText("# Genres");
    const links = directory.locator(".taxonomy-row__name");
    if ((await links.count()) === 0) {
      await expect(directory.locator("[data-editor-taxonomy-empty='genres']")).toBeVisible();
      await expect(directory.locator("[data-editor-taxonomy-empty='genres'] p")).toHaveText(
        "No genres available at the moment.",
      );
      await expect(directory.locator("header p")).toHaveCount(0);
    } else {
      await expect(directory.locator("header p")).toHaveText("Genres with published book reviews.");
      await expect(links.first()).toHaveAttribute("href", /^\/en\/genres\//);
    }
    await expect(page.locator('.editor-shell[data-editor-route="genres"]')).toBeVisible();
    await expect(page.locator('.editor-shell__rail a[href*="/en/genres"]')).toHaveCount(0);
    await expect(page.locator('details[data-editor-mobile-explorer] a[href*="/en/genres"]')).toHaveCount(0);
    await expect(page.locator('.editor-toolbar__tabs a[href*="genres"]')).toHaveCount(0);
    await expect(page.locator("link[rel='canonical']")).toHaveAttribute("href", "https://fjp.es/en/genres/");
    await expect(page.locator("link[rel='alternate'][hreflang='es']")).toHaveAttribute(
      "href",
      "https://fjp.es/es/generos/",
    );
    await expect(page.locator(".language-switcher")).toHaveAttribute("href", "/es/generos");
  });

  test("keeps grouped-directory layout, focus, and viewport geometry aligned with Publishers", async ({ page }) => {
    for (const width of [320, 1440]) {
      await page.setViewportSize({ width, height: 1000 });
      await page.goto("/es/editoriales/");
      const publishers = await page.locator(".editor-taxonomy-directory__directory").evaluate((root) => {
        const style = (selector: string) => {
          const element = root.querySelector(selector);
          if (!element) throw new Error(`Missing ${selector}`);
          const css = getComputedStyle(element);
          return { display: css.display, columns: css.gridTemplateColumns, gap: css.gap, padding: css.padding };
        };
        return {
          list: style(".taxonomy-list-grouped"),
          section: style(".taxonomy-list-grouped__items"),
          link: style(".taxonomy-row__name"),
        };
      });
      await page.goto("/es/generos/");
      const directory = page.locator("[data-editor-taxonomy-index='genres']");
      const genres = await directory.evaluate((root) => {
        const style = (selector: string) => {
          const element = root.querySelector(selector);
          if (!element) throw new Error(`Missing ${selector}`);
          const css = getComputedStyle(element);
          return { display: css.display, columns: css.gridTemplateColumns, gap: css.gap, padding: css.padding };
        };
        return {
          list: style(".taxonomy-list-grouped"),
          section: style(".taxonomy-list-grouped__items"),
          link: style(".taxonomy-row__name"),
        };
      });
      expect(genres).toEqual(publishers);
      expect(await page.locator("html").evaluate((html) => html.scrollWidth)).toBeLessThanOrEqual(width);
      if (captures) await page.screenshot({ path: `${captures}/genres-${width}-dark.png`, fullPage: true });
      await page.locator("#theme-toggle").click();
      if (captures) await page.screenshot({ path: `${captures}/genres-${width}-light.png`, fullPage: true });
      await page.locator("#theme-toggle").click();
      if ((await directory.locator(".taxonomy-row__name").count()) > 0) {
        const firstLink = directory.locator(".taxonomy-row__name").first();
        let firstLinkFocused = false;
        for (let index = 0; index < 64 && !firstLinkFocused; index += 1) {
          await page.keyboard.press("Tab");
          firstLinkFocused = await firstLink.evaluate((link) => document.activeElement === link);
        }
        expect(firstLinkFocused).toBe(true);
        await expect(directory.locator(".taxonomy-row").first()).toHaveCSS("outline-style", "solid");
        const firstCell = await directory.locator(".taxonomy-row").first().boundingBox();
        expect(firstCell?.height).toBeGreaterThanOrEqual(44);
      }
    }
  });
});
