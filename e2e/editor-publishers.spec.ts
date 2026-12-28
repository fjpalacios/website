import { expect, test } from "./fixtures";

const captures = process.env.CAPTURE_DIR;

test.describe("Publishers editor", () => {
  test("renders the real Spanish grouped directory with publishers active in the Explorer", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.goto("/es/editoriales/");
    const directory = page.locator("[data-editor-publishers-index]");
    await expect(page.locator('.editor-shell[data-editor-route="publishers"]')).toBeVisible();
    await expect(directory.locator("h1")).toHaveText("# Editoriales");
    await expect(directory.locator("header p")).toHaveText("Editoriales con reseñas de libros publicadas.");
    await expect(directory.locator(".taxonomy-list-grouped .taxonomy-list-grouped__section").first()).toBeVisible();
    await expect(directory.locator(".taxonomy-row")).not.toHaveCount(0);
    await expect(page.locator("main[data-pagefind-body]")).toHaveCount(1);
    await expect(directory.locator(".editor-taxonomy-directory__directory")).toHaveAttribute(
      "data-pagefind-ignore",
      "all",
    );
    const publisherNames = await directory.locator(".taxonomy-row__name").allTextContents();
    expect(publisherNames).toEqual([...publisherNames].sort((a, b) => a.localeCompare(b, "es")));
    for (const count of await directory.locator(".taxonomy-row__count").allTextContents()) {
      expect(count).toMatch(/^\(\d+ libros?\)$/);
    }
    await expect(directory.locator("a[href='/es/editoriales/minotauro']")).toBeVisible();
    await expect(page.locator('.editor-toolbar__tabs a[href*="editoriales"][aria-current="page"]')).toHaveCount(1);
    await expect(page.locator('.editor-shell__rail a[href="/es/editoriales"][aria-current="page"]')).toBeVisible();
    await expect(
      page.locator('details[data-editor-mobile-explorer] a[href="/es/editoriales"][aria-current="page"]'),
    ).toBeAttached();
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", "https://fjp.es/es/editoriales/");
    await expect(page.locator('link[rel="alternate"][hreflang="en"]')).toHaveAttribute(
      "href",
      "https://fjp.es/en/publishers/",
    );
    const firstPublisher = directory.locator(".taxonomy-row__name").first();
    let firstPublisherFocused = false;
    for (let index = 0; index < 64 && !firstPublisherFocused; index += 1) {
      await page.keyboard.press("Tab");
      firstPublisherFocused = await firstPublisher.evaluate((link) => document.activeElement === link);
    }
    expect(firstPublisherFocused).toBe(true);
    await expect(directory.locator(".taxonomy-row").first()).toHaveCSS("outline-style", "solid");
    if (captures) await page.screenshot({ path: `${captures}/publishers-es-1440-dark.png`, fullPage: true });
    await page.locator("#theme-toggle").click();
    if (captures) await page.screenshot({ path: `${captures}/publishers-es-1440-light.png`, fullPage: true });
    await page.locator("#theme-toggle").click();

    await page.setViewportSize({ width: 320, height: 844 });
    expect(await page.locator("html").evaluate((html) => html.scrollWidth)).toBeLessThanOrEqual(320);
    const firstCell = await directory.locator(".taxonomy-row").first().boundingBox();
    expect(firstCell?.height).toBeGreaterThanOrEqual(44);
    if (captures) await page.screenshot({ path: `${captures}/publishers-es-320-dark.png`, fullPage: true });
    await page.locator("#theme-toggle").click();
    if (captures) await page.screenshot({ path: `${captures}/publishers-es-320-light.png`, fullPage: true });
  });

  test("keeps the English directory truthfully empty and localized", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 844 });
    await page.goto("/en/publishers/");
    const directory = page.locator("[data-editor-publishers-index]");
    await expect(page.locator('.editor-shell[data-editor-route="publishers"]')).toBeVisible();
    await expect(directory.locator("h1")).toHaveText("# Publishers");
    await expect(directory.locator("header p")).toHaveCount(0);
    await expect(directory.locator("[data-editor-publishers-empty]")).toBeVisible();
    await expect(directory.locator(".taxonomy-row, a[href*='/en/publishers/']")).toHaveCount(0);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", "https://fjp.es/en/publishers/");
    await expect(page.locator('link[rel="alternate"][hreflang="es"]')).toHaveAttribute(
      "href",
      "https://fjp.es/es/editoriales/",
    );
    await expect(page.locator(".language-switcher")).toHaveAttribute("href", "/es/editoriales");
    expect(await page.locator("html").evaluate((html) => html.scrollWidth)).toBeLessThanOrEqual(320);
  });

  test("preserves grouped directory and Books row styles across responsive views", async ({ page }) => {
    const directoryStyles = async (selector: string) => {
      const directory = page.locator(selector);
      await page.addStyleTag({ content: "*, *::before, *::after { transition: none !important; }" });
      const normal = await directory.evaluate((root) => {
        const style = (element: Element | null) => {
          if (!element) throw new Error("Expected grouped directory element");
          const css = getComputedStyle(element);
          return {
            display: css.display,
            gridTemplateColumns: css.gridTemplateColumns,
            gap: css.gap,
            margin: css.margin,
            padding: css.padding,
            color: css.color,
            fontSize: css.fontSize,
            lineHeight: css.lineHeight,
            minBlockSize: css.minBlockSize,
            borderTopColor: css.borderTopColor,
            borderTopWidth: css.borderTopWidth,
            textDecorationColor: css.textDecorationColor,
            textUnderlineOffset: css.textUnderlineOffset,
          };
        };
        const section = root.querySelector(".taxonomy-list-grouped__section");
        return {
          list: style(root.querySelector(".taxonomy-list-grouped")),
          section: style(section),
          header: style(section?.querySelector(".taxonomy-list-grouped__section-header") ?? null),
          items: style(section?.querySelector(".taxonomy-list-grouped__items") ?? null),
          item: style(root.querySelector(".taxonomy-row")),
          link: style(root.querySelector(".taxonomy-row__name")),
          count: style(root.querySelector(".taxonomy-row__count")),
        };
      });
      const link = directory.locator(".taxonomy-row__name").first();
      await link.hover();
      const hover = await link.evaluate((element) => {
        const css = getComputedStyle(element);
        return { color: css.color, decoration: css.textDecorationLine, decorationColor: css.textDecorationColor };
      });
      await page.mouse.move(0, 0);
      let focused = false;
      for (let index = 0; index < 80 && !focused; index += 1) {
        await page.keyboard.press("Tab");
        focused = await link.evaluate((element) => document.activeElement === element);
      }
      expect(focused).toBe(true);
      const focus = await link.evaluate((element) => {
        const css = getComputedStyle(element);
        return {
          color: css.color,
          outlineStyle: css.outlineStyle,
          outlineWidth: css.outlineWidth,
          outlineColor: css.outlineColor,
          outlineOffset: css.outlineOffset,
        };
      });
      return { normal, hover, focus };
    };
    const rowStyles = async (selector: string) =>
      page
        .locator(selector)
        .first()
        .evaluate((row) => {
          const style = (element: Element | null) => {
            if (!element) throw new Error("Expected Books index row element");
            const css = getComputedStyle(element);
            return {
              display: css.display,
              gridTemplateColumns: css.gridTemplateColumns,
              gap: css.gap,
              margin: css.margin,
              padding: css.padding,
              color: css.color,
              fontSize: css.fontSize,
              lineHeight: css.lineHeight,
              minBlockSize: css.minBlockSize,
              borderTopColor: css.borderTopColor,
              borderTopWidth: css.borderTopWidth,
            };
          };
          const anchor = row.querySelector("a");
          return {
            row: style(row),
            anchor: style(anchor),
            cover: style(anchor?.querySelector("img") ?? null),
          };
        });

    for (const width of [320, 1440]) {
      await page.setViewportSize({ width, height: 1000 });
      await page.goto("/es/autores/");
      const authors = await directoryStyles(".editor-authors-index__directory");
      await page.goto("/es/editoriales/");
      const publishers = await directoryStyles(".editor-taxonomy-directory__directory");
      expect(publishers).toEqual(authors);
      const columnCount = publishers.normal.items.gridTemplateColumns.split(" ").length;
      expect(columnCount).toBe(width === 320 ? 1 : 3);

      await page.goto("/es/editoriales/minotauro/");
      const publisherBookRow = await rowStyles("[data-editor-publisher-detail] [data-book-row]");
      await page.goto("/es/libros/");
      const booksIndexRow = await rowStyles(".editor-books-index__rows [data-book-row]");
      expect(publisherBookRow).toEqual(booksIndexRow);
    }
  });

  test("renders the publisher breadcrumb in the current editorial style", async ({ page }) => {
    for (const width of [320, 1440]) {
      await page.setViewportSize({ width, height: 1000 });
      await page.goto("/es/editoriales/acantilado/");
      const breadcrumb = page.locator("[data-editor-publisher-detail] nav.breadcrumbs");
      await expect(breadcrumb).toHaveAttribute("aria-label", "migas de pan");
      await expect(breadcrumb).toHaveAttribute("data-pagefind-ignore", "");
      await expect(breadcrumb.locator("a")).toHaveCount(2);
      await expect(breadcrumb.locator("a").nth(0)).toHaveAttribute("href", "/es/");
      await expect(breadcrumb.locator("a").nth(0)).toHaveText("Inicio");
      await expect(breadcrumb.locator("a").nth(1)).toHaveAttribute("href", "/es/editoriales");
      await expect(breadcrumb.locator("a").nth(1)).toHaveText("Editoriales");
      await expect(breadcrumb.locator("[aria-current='page']")).toHaveText("Acantilado");
      await expect(breadcrumb.locator("span[aria-hidden='true']")).toHaveText(["/", "/"]);

      const styles = async (selector: string) =>
        page.locator(selector).evaluate((element) => {
          const css = getComputedStyle(element);
          return {
            backgroundColor: css.backgroundColor,
            padding: css.padding,
            color: css.color,
            fontSize: css.fontSize,
            fontFamily: css.fontFamily,
            gap: css.gap,
            margin: css.margin,
          };
        });
      await page.goto("/es/autores/stephen-king/");
      const authorStyles = await styles("[data-editor-author-detail] nav.breadcrumbs");
      await page.goto("/es/editoriales/acantilado/");
      expect(await styles("[data-editor-publisher-detail] nav.breadcrumbs")).toEqual(authorStyles);
      await expect(breadcrumb).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
      await expect(breadcrumb).toHaveCSS("padding", "0px");
      const secondLink = breadcrumb.locator("a").nth(1);
      await secondLink.hover();
      await expect(secondLink).toHaveCSS("text-decoration-line", "underline");
      await expect(secondLink).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
      await secondLink.evaluate((link) => (link as HTMLElement).blur());
      await secondLink.focus();
      await expect(secondLink).toHaveCSS("outline-style", "solid");
      await expect(page.locator("html")).toHaveJSProperty("scrollWidth", width);
      if (captures) await page.screenshot({ path: `${captures}/publisher-acantilado-${width}.png`, fullPage: true });
    }
  });

  test("renders publisher titles with the shared Books index rows and native pagination", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.goto("/es/editoriales/minotauro/");
    const detail = page.locator("[data-editor-publisher-detail]");
    await expect(page.locator('.editor-shell[data-editor-route="publishers"]')).toBeVisible();
    await expect(detail.locator("h1")).toHaveText("# Minotauro");
    await expect(detail.locator("[data-pagefind-meta='title']")).toBeAttached();
    await expect(detail.locator("[data-pagefind-meta='title']")).toHaveText("Editorial: Minotauro");
    await expect(page).toHaveTitle(/Editorial: Minotauro/);
    await expect(page.locator("main[data-pagefind-body]")).toHaveCount(1);
    await expect(detail.locator("[data-pagefind-ignore='all'] [data-book-row]")).not.toHaveCount(0);
    await expect(detail.locator("[data-pagefind-ignore='all'] .paginator")).toBeAttached();
    await expect(detail.locator("nav.breadcrumbs")).toHaveAttribute("data-pagefind-ignore", "");
    await expect(detail.locator(".sr-only").last()).toHaveText(
      await page.locator("meta[name='description']").getAttribute("content"),
    );
    await expect(detail.locator("[data-book-row] .book-index-row__cover").first()).toBeVisible();
    const targetBookHref = "/es/libros/oscuro-de-teo-rodriguez";
    const publisherRow = detail.locator(`[data-book-row] a[href='${targetBookHref}']`);
    await expect(publisherRow.locator(".book-index-row__title")).toHaveText("Oscuro");
    await expect(publisherRow.locator(".book-index-row__author")).toHaveText("Teo Rodríguez");
    await expect(publisherRow).toHaveAttribute("href", targetBookHref);
    await expect(detail.locator("[data-book-row] img").first()).toHaveJSProperty("complete", true);
    expect(
      await detail
        .locator("[data-book-row] img")
        .first()
        .evaluate((image) => (image as HTMLImageElement).naturalWidth > 0),
    ).toBe(true);
    const rowAlignment = await detail.evaluate((article) => {
      const heading = article.querySelector("h1")!.getBoundingClientRect();
      const rows = article.querySelector(".editor-taxonomy-books__rows")!.getBoundingClientRect();
      return { headingX: heading.x, rowsX: rows.x };
    });
    expect(rowAlignment.rowsX).toBe(rowAlignment.headingX);
    await expect(detail.locator("[data-book-row] time").first()).toHaveAttribute("datetime", /^\d{4}-\d{2}-\d{2}T/);
    await expect(detail.locator(".editor-books-index__aux")).toHaveCount(0);
    await expect(detail.locator(".paginator")).toBeVisible();
    await expect(detail.locator(".paginator [aria-current='page']")).toHaveText("1");
    if (captures) await page.screenshot({ path: `${captures}/publisher-minotauro-1440-dark.png`, fullPage: true });
    await page.locator("#theme-toggle").click();
    if (captures) await page.screenshot({ path: `${captures}/publisher-minotauro-1440-light.png`, fullPage: true });
    await page.setViewportSize({ width: 320, height: 844 });
    expect(await page.locator("html").evaluate((html) => html.scrollWidth)).toBeLessThanOrEqual(320);
    await expect(detail.locator("[data-book-row] > a").first()).toHaveCSS("min-height", "68px");
    if (captures) await page.screenshot({ path: `${captures}/publisher-minotauro-320-light.png`, fullPage: true });
    await page.locator("#theme-toggle").click();
    if (captures) await page.screenshot({ path: `${captures}/publisher-minotauro-320-dark.png`, fullPage: true });
    await page.setViewportSize({ width: 1440, height: 1000 });

    await page.goto("/es/libros/");
    let booksRow = page.locator(`.editor-books-index__rows [data-book-row] a[href='${targetBookHref}']`);
    while ((await booksRow.count()) === 0) {
      const nextPage = page.locator(".editor-books-index__rows + .paginator a").filter({ hasText: /Siguiente|Next/ });
      if ((await nextPage.count()) === 0) throw new Error("Expected the Books index to contain the publisher book");
      const nextHref = await nextPage.getAttribute("href");
      if (!nextHref) throw new Error("Expected the Books index next-page link to have an href");
      await page.goto(new URL(nextHref, page.url()).href);
      booksRow = page.locator(`.editor-books-index__rows [data-book-row] a[href='${targetBookHref}']`);
    }
    await expect(booksRow.locator(".book-index-row__title")).toHaveText("Oscuro");
    await expect(booksRow.locator(".book-index-row__author")).toHaveText("Teo Rodríguez");

    await page.goto("/es/editoriales/minotauro/");
    const detailAfterParity = page.locator("[data-editor-publisher-detail]");
    const pager = detailAfterParity.locator(".paginator");
    const next = pager.locator("a").filter({ hasText: /Siguiente|Next/ });
    await expect(next).toBeVisible();
    await next.click();
    await expect(page).toHaveURL(/\/es\/editoriales\/minotauro\/pagina\/2\/?$/);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      "href",
      "https://fjp.es/es/editoriales/minotauro/pagina/2/",
    );
    await expect(detail.locator(".paginator [aria-current='page']")).toHaveText("2");
    await expect(detail.locator("[data-book-row]").first().locator("a")).toHaveAttribute("href", /\/es\/libros\//);
    await expect(page.locator("html").evaluate((html) => html.scrollWidth)).resolves.toBeLessThanOrEqual(1440);

    await page.goto("/es/editoriales/acantilado/");
    const sparseDetail = page.locator("[data-editor-publisher-detail]");
    await expect(sparseDetail.locator("[data-book-row]")).not.toHaveCount(0);
    await expect(sparseDetail.locator(".paginator")).toHaveCount(0);
  });
});
