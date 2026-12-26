import { expect, test, type Locator } from "./fixtures";
import { readJsonLdSchemas } from "./helpers/json-ld";

const captures = process.env.CAPTURE_DIR;

async function getTextContrast(locator: Locator): Promise<number> {
  return locator.evaluate((element) => {
    const channels = (color: string): number[] => {
      const values = color.match(/[\d.]+/g)?.map(Number);
      if (!values || values.length < 3) throw new Error(`Could not parse computed color ${color}`);
      return values.length === 3 ? [...values, 1] : values;
    };
    const luminance = (color: number[]): number => {
      const [red, green, blue] = color.slice(0, 3).map((value) => {
        const normalized = value / 255;
        return normalized <= 0.04045 ? normalized / 12.92 : ((normalized + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
    };
    const layers: number[][] = [];
    let ancestor: Element | null = element;
    while (ancestor) {
      const layer = channels(getComputedStyle(ancestor).backgroundColor);
      if (layer[3] > 0) layers.push(layer);
      if (layer[3] === 1) break;
      ancestor = ancestor.parentElement;
    }
    if (!layers.length || layers[layers.length - 1][3] !== 1)
      throw new Error("Could not find an opaque text background");
    const background = layers.reverse().reduce((under, layer) => {
      const alpha = layer[3];
      return [
        layer[0] * alpha + under[0] * (1 - alpha),
        layer[1] * alpha + under[1] * (1 - alpha),
        layer[2] * alpha + under[2] * (1 - alpha),
        1,
      ];
    });
    const foregroundLuminance = luminance(channels(getComputedStyle(element).color));
    const backgroundLuminance = luminance(background);
    return (
      (Math.max(foregroundLuminance, backgroundLuminance) + 0.05) /
      (Math.min(foregroundLuminance, backgroundLuminance) + 0.05)
    );
  });
}

test.describe("Challenges editor", () => {
  test("renders the Spanish grouped directory without changing availability or links", async ({ page }) => {
    for (const width of [320, 1440]) {
      await page.setViewportSize({ width, height: 1000 });
      await page.goto("/es/retos/");
      const directory = page.locator("[data-editor-taxonomy-index='challenges']");
      await expect(page.locator('.editor-shell[data-editor-route="challenges"]')).toBeVisible();
      await expect(directory.locator("h1")).toHaveText("# Retos");
      await expect(directory.locator("header p")).toHaveText("Retos con reseñas de libros publicadas.");
      await expect(directory.locator(".taxonomy-list-grouped .taxonomy-list-grouped__section").first()).toBeVisible();
      const links = directory.locator(".taxonomy-row__name");
      await expect(links).not.toHaveCount(0);
      expect(await links.allTextContents()).toEqual(
        [...(await links.allTextContents())].sort((a, b) => a.localeCompare(b, "es")),
      );
      await expect(directory.locator(".editor-taxonomy-directory__directory")).toHaveAttribute(
        "data-pagefind-ignore",
        "all",
      );
      const firstLink = links.first();
      await page.mouse.move(0, 0);
      let firstLinkFocused = false;
      for (let index = 0; index < 64 && !firstLinkFocused; index += 1) {
        await page.keyboard.press("Tab");
        firstLinkFocused = await firstLink.evaluate((link) => document.activeElement === link);
      }
      expect(firstLinkFocused).toBe(true);
      await expect(directory.locator(".taxonomy-row").first()).toHaveCSS("outline-style", "solid");
      const firstCell = await directory.locator(".taxonomy-row").first().boundingBox();
      expect(firstCell?.height).toBeGreaterThanOrEqual(44);
      const railLink = page.locator('.editor-shell__rail a[href="/es/retos"][aria-current="page"]');
      if (width === 1440) await expect(railLink).toBeVisible();
      else await expect(railLink).toBeAttached();
      await expect(
        page.locator('details[data-editor-mobile-explorer] a[href="/es/retos"][aria-current="page"]'),
      ).toBeAttached();
      await expect(
        page.locator(".editor-toolbar__tabs a[href*='retos'], .editor-toolbar__tabs a[href*='challenges']"),
      ).toHaveCount(0);
      await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", "https://fjp.es/es/retos/");
      await expect(page.locator('link[rel="alternate"][hreflang="en"]')).toHaveAttribute(
        "href",
        "https://fjp.es/en/challenges/",
      );
      expect(await page.locator("html").evaluate((html) => html.scrollWidth)).toBeLessThanOrEqual(width);
      for (const theme of ["dark", "light"] as const) {
        const root = page.locator("html");
        if ((await root.getAttribute("data-theme")) !== theme) await page.locator("#theme-toggle").click();
        await expect(root).toHaveAttribute("data-theme", theme);
        expect(await getTextContrast(firstLink)).toBeGreaterThanOrEqual(4.5);
        if (captures)
          await page.screenshot({ path: `${captures}/challenges-index-es-${width}-${theme}.png`, fullPage: true });
      }
    }
  });

  test("renders an honest English empty state and localized language switch", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 844 });
    await page.goto("/en/challenges/");
    const directory = page.locator("[data-editor-taxonomy-index='challenges']");
    await expect(page.locator('.editor-shell[data-editor-route="challenges"]')).toBeVisible();
    await expect(directory.locator("h1")).toHaveText("# Challenges");
    await expect(directory.locator("header p")).toHaveCount(0);
    await expect(directory.locator("[data-editor-taxonomy-empty='challenges'] p")).toHaveText(
      "No challenges available at the moment.",
    );
    await expect(directory.locator(".taxonomy-row")).toHaveCount(0);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", "https://fjp.es/en/challenges/");
    await expect(page.locator('link[rel="alternate"][hreflang="es"]')).toHaveAttribute(
      "href",
      "https://fjp.es/es/retos/",
    );
    await expect(page.locator(".language-switcher")).toHaveAttribute("href", "/es/retos");
    expect(await page.locator("html").evaluate((html) => html.scrollWidth)).toBeLessThanOrEqual(320);
    if (captures) await page.screenshot({ path: `${captures}/challenges-index-en-320-dark.png`, fullPage: true });
  });

  test("preserves real ordered book rows, SEO, Pagefind boundaries and native deep pagination", async ({ page }) => {
    for (const path of ["/es/retos/reto-lectura-2016/pagina/2/", "/es/retos/clasicos/pagina/5/"]) {
      for (const width of [320, 1440]) {
        await page.setViewportSize({ width, height: 1000 });
        await page.goto(path);
        const detail = page.locator("[data-editor-challenges-detail]");
        await expect(page.locator('.editor-shell[data-editor-route="challenges"]')).toBeVisible();
        await expect(detail.locator("h1")).toBeVisible();
        await expect(detail.locator("h1")).not.toContainText("Reto:");
        await expect(detail.locator("[data-pagefind-meta='title']")).toBeAttached();
        await expect(page).toHaveTitle(/Reto: .+/);
        await expect(page.locator("main[data-pagefind-body]")).toHaveCount(1);
        await expect(detail.locator("nav.breadcrumbs")).toHaveAttribute("data-pagefind-ignore", "");
        const rows = detail.locator("[data-book-row]");
        await expect(rows).not.toHaveCount(0);
        await expect(rows.first().locator(".book-index-row__cover")).toBeVisible();
        await expect(rows.first().locator(".book-index-row__title")).not.toBeEmpty();
        await expect(rows.first().locator(".book-index-row__author")).not.toBeEmpty();
        await expect(rows.first().locator("time")).toHaveAttribute("datetime", /^\d{4}-\d{2}-\d{2}T/);
        expect(
          await rows
            .first()
            .locator("img")
            .evaluate((image) => (image as HTMLImageElement).naturalWidth > 0),
        ).toBe(true);
        const firstBookLink = rows.first().locator(".book-index-row__link");
        await expect(firstBookLink).toHaveAttribute("href", /^\/es\/libros\//);
        const firstBookLinkBox = await firstBookLink.boundingBox();
        expect(firstBookLinkBox?.height).toBeGreaterThanOrEqual(44);
        await page.mouse.move(0, 0);
        let firstBookLinkFocused = false;
        for (let index = 0; index < 64 && !firstBookLinkFocused; index += 1) {
          await page.keyboard.press("Tab");
          firstBookLinkFocused = await firstBookLink.evaluate((link) => document.activeElement === link);
        }
        expect(firstBookLinkFocused).toBe(true);
        await expect(firstBookLink).toHaveCSS("outline-style", "solid");
        const schemaList = (await readJsonLdSchemas(page)).find((schema) => schema["@type"] === "ItemList") as
          | { itemListElement: Array<{ position: number; item: { name: string; url: string; "@type": string } }> }
          | undefined;
        expect(schemaList?.itemListElement).toBeTruthy();
        const rowHrefs = await rows.evaluateAll((elements) =>
          elements.map((row) => row.querySelector(".book-index-row__link")?.getAttribute("href")),
        );
        expect(schemaList?.itemListElement.map((item) => item.position)).toEqual(
          schemaList?.itemListElement.map((_, index) => index + 1),
        );
        expect(schemaList?.itemListElement.map((item) => new URL(item.item.url).pathname.replace(/\/$/, ""))).toEqual(
          rowHrefs,
        );
        expect(schemaList?.itemListElement.every((item) => item.item["@type"] === "Book" && item.item.name)).toBe(true);
        const schemas = await readJsonLdSchemas(page);
        const webPage = schemas.find((schema) => schema["@type"] === "WebPage");
        expect(schemas.some((schema) => schema["@type"] === "BreadcrumbList")).toBe(true);
        expect(webPage?.name).toBe(await page.title());
        expect(webPage?.description).toBe(await page.locator("meta[name='description']").getAttribute("content"));
        await expect(detail.locator(".book-index-row__series-order")).toHaveCount(0);
        await expect(detail.locator(".editor-taxonomy-books__rows")).toHaveAttribute("data-pagefind-ignore", "all");
        await expect(detail.locator(".editor-taxonomy-books")).not.toHaveAttribute("data-pagefind-ignore");
        await expect(detail.locator(".paginator [aria-current='page']")).toBeVisible();
        await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", `https://fjp.es${path}`);
        await expect(detail.locator(".sr-only").last()).toHaveText(
          await page.locator("meta[name='description']").getAttribute("content"),
        );
        expect(await page.locator("html").evaluate((html) => html.scrollWidth)).toBeLessThanOrEqual(width);
        for (const theme of ["dark", "light"] as const) {
          const root = page.locator("html");
          if ((await root.getAttribute("data-theme")) !== theme) await page.locator("#theme-toggle").click();
          await expect(root).toHaveAttribute("data-theme", theme);
          expect(await getTextContrast(firstBookLink)).toBeGreaterThanOrEqual(4.5);
          if (captures)
            await page.screenshot({
              path: `${captures}/${path.split("/").filter(Boolean).slice(-2).join("-")}-${width}-${theme}.png`,
              fullPage: true,
            });
        }
      }
    }
  });
});
