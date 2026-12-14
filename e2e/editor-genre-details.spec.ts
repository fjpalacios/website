import { expect, test } from "./fixtures";

const captures = process.env.CAPTURE_DIR;

test.describe("Genre editor details", () => {
  test("renders the single-book detail with the Publisher shell and a shared book row", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/es/generos/autoayuda/");
    const detail = page.locator("[data-editor-genre-detail]");

    await expect(detail.locator("h1")).toHaveText("Autoayuda");
    await expect(detail.locator("nav[aria-label]")).toContainText("Inicio");
    await expect(detail.locator("nav [aria-current='page']")).toHaveText("Autoayuda");
    await expect(detail.locator("[data-book-row]")).toHaveCount(1);
    await expect(detail.locator(".editor-books-index__title")).toHaveText("Ponte en forma en 9 semanas y media");
    await expect(detail.locator(".editor-books-index__author")).toHaveText("Juan Rallo");
    await expect(detail.locator(".editor-books-index__cover")).toBeVisible();
    await expect(detail.locator("time")).toHaveAttribute("datetime", /^2013-/);
    await expect(detail.locator(".editor-books-index__row-link").first()).toHaveAttribute(
      "href",
      "/es/libros/ponte-en-forma-en-9-semanas-y-media-de-juan-rallo",
    );
    await expect(detail.locator(".editor-books-index")).not.toHaveAttribute("data-pagefind-ignore");
    await expect(detail.locator(".editor-books-index__rows")).toHaveAttribute("data-pagefind-ignore", "all");
    await expect(page.locator(".language-switcher")).toBeDisabled();
    await expect(detail.locator("[data-pagefind-meta='title']")).toHaveText("Género: Autoayuda");
    await expect(detail.locator(".paginator")).toHaveCount(0);
    await expect(page).toHaveTitle(/Género: Autoayuda/);
    await expect(page.locator("link[rel='canonical']")).toHaveAttribute("href", "https://fjp.es/es/generos/autoayuda/");
    await expect(detail).not.toContainText("Ordenadas por fecha");
  });

  test("matches the shared Publisher row for a real book present in both taxonomies", async ({ page }) => {
    for (const width of [320, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto("/es/generos/terror/");
      const genreRow = page.locator("[data-editor-genre-detail] [data-book-row]").filter({
        has: page.locator("a[href='/es/libros/pronto-sera-de-noche-de-jesus-canadas']"),
      });
      await expect(genreRow).toHaveCount(1);
      const genreStyle = await genreRow.evaluate((row) => {
        const selectors = [
          "",
          " .editor-books-index__row-link",
          " .editor-books-index__cover",
          " .editor-books-index__title",
          " .editor-books-index__author",
          " .editor-books-index__date",
        ];
        return selectors.map((suffix) => {
          const element = suffix ? row.querySelector(suffix.trim()) : row;
          if (!element) throw new Error(`Missing row element ${suffix}`);
          const style = getComputedStyle(element);
          const rect = element.getBoundingClientRect();
          return {
            style: { display: style.display, gap: style.gap, font: style.font, color: style.color },
            width: rect.width,
            height: rect.height,
          };
        });
      });

      await page.goto("/es/editoriales/valdemar/");
      const publisherRow = page.locator("[data-editor-publisher-detail] [data-book-row]").filter({
        has: page.locator("a[href='/es/libros/pronto-sera-de-noche-de-jesus-canadas']"),
      });
      await expect(publisherRow).toHaveCount(1);
      const publisherStyle = await publisherRow.evaluate((row) => {
        const selectors = [
          "",
          " .editor-books-index__row-link",
          " .editor-books-index__cover",
          " .editor-books-index__title",
          " .editor-books-index__author",
          " .editor-books-index__date",
        ];
        return selectors.map((suffix) => {
          const element = suffix ? row.querySelector(suffix.trim()) : row;
          if (!element) throw new Error(`Missing row element ${suffix}`);
          const style = getComputedStyle(element);
          const rect = element.getBoundingClientRect();
          return {
            style: { display: style.display, gap: style.gap, font: style.font, color: style.color },
            width: rect.width,
            height: rect.height,
          };
        });
      });
      expect(genreStyle.map(({ style, width }) => ({ style, width }))).toEqual(
        publisherStyle.map(({ style, width }) => ({ style, width })),
      );
      for (const [index, genreRow] of genreStyle.entries()) {
        expect(Math.abs(genreRow.height - publisherStyle[index].height)).toBeLessThanOrEqual(1);
      }
    }
  });

  test("matches Publisher pager styles, focus, wrapping, and targets at desktop and mobile widths", async ({
    page,
  }) => {
    for (const width of [320, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      const measurements = [];
      for (const sample of [
        {
          route: "/es/generos/terror/pagina/2/",
          scope: "[data-editor-genre-detail]",
          target: "/es/generos/terror/pagina/3/",
        },
        {
          route: "/es/editoriales/minotauro/",
          scope: "[data-editor-publisher-detail]",
          target: "/es/editoriales/minotauro/pagina/2/",
        },
      ]) {
        await page.goto(sample.route);
        const pager = page.locator(`${sample.scope} nav.paginator`);
        const next = pager.locator("a.paginator__button--next");
        await expect(next).toHaveAttribute("href", sample.target);
        await next.focus();
        await expect(next).toBeFocused();
        const focusedOutlineColor = await next.evaluate((element) => getComputedStyle(element).outlineColor);
        expect(focusedOutlineColor).not.toBe("");
        await next.evaluate(async (element) => {
          await Promise.all(element.getAnimations().map((animation) => animation.finished));
        });
        const values = await pager.evaluate((nav) => {
          const styles = (element: Element) => getComputedStyle(element);
          const controls = nav.querySelector<HTMLElement>(".paginator__controls");
          const pages = nav.querySelector<HTMLElement>(".paginator__pages");
          const link = nav.querySelector<HTMLElement>(".paginator__button--next");
          if (!controls || !pages || !link) throw new Error("Missing pager controls, pages, or next link");
          const navStyle = styles(nav);
          const controlStyle = styles(controls);
          const pageStyle = styles(pages);
          const linkStyle = styles(link);
          return {
            fontSize: navStyle.fontSize,
            color: navStyle.color,
            marginBlockStart: navStyle.marginBlockStart,
            controls: {
              display: controlStyle.display,
              gap: controlStyle.gap,
              flexWrap: controlStyle.flexWrap,
              justifyContent: controlStyle.justifyContent,
            },
            pages: {
              display: pageStyle.display,
              gap: pageStyle.gap,
              flexWrap: pageStyle.flexWrap,
              justifyContent: pageStyle.justifyContent,
            },
            next: {
              display: linkStyle.display,
              fontSize: linkStyle.fontSize,
              color: linkStyle.color,
              backgroundColor: linkStyle.backgroundColor,
              borderColor: linkStyle.borderColor,
              minInlineSize: linkStyle.minInlineSize,
              minBlockSize: linkStyle.minBlockSize,
              paddingInline: linkStyle.paddingInline,
              outlineStyle: linkStyle.outlineStyle,
              outlineColor: linkStyle.outlineColor,
              outlineOffset: linkStyle.outlineOffset,
            },
          };
        });
        measurements.push(values);
        if (captures)
          await page.screenshot({
            path: `${captures}/genre-pager-${width}-${sample.scope.includes("publisher") ? "publisher" : "genre"}.png`,
            fullPage: true,
          });
      }
      expect(measurements[0]).toEqual(measurements[1]);
    }
  });

  test("keeps Genre pagination native and outside the ignored book rows", async ({ page }) => {
    await page.goto("/es/generos/terror/pagina/2/");
    const detail = page.locator("[data-editor-genre-detail]");
    const paginator = detail.locator("nav.paginator");

    await expect(detail.locator("h1")).toHaveText("Terror");
    const firstBookLink = detail.locator("[data-book-row] .editor-books-index__row-link").first();
    await expect(firstBookLink).toBeVisible();
    await expect(paginator).toBeVisible();
    await expect(paginator.locator("[aria-current='page']")).toHaveText("2");
    await expect(paginator.locator("a").filter({ hasText: "Siguiente" })).toHaveAttribute(
      "href",
      "/es/generos/terror/pagina/3/",
    );
    await expect(detail.locator(".editor-books-index")).not.toHaveAttribute("data-pagefind-ignore");
    await expect(detail.locator(".editor-books-index__rows")).toHaveAttribute("data-pagefind-ignore", "all");
    await expect(paginator).not.toHaveAttribute("data-pagefind-ignore");
    await expect(paginator.locator("xpath=ancestor::*[@data-pagefind-ignore='all']")).toHaveCount(0);
    await expect(detail.locator("[data-book-row]").first().locator(".editor-books-index__row-link")).toHaveAttribute(
      "href",
      /^\/es\/libros\//,
    );

    const lastHref = await paginator.locator("a.paginator__button--last").getAttribute("href");
    expect(lastHref).not.toBeNull();
    const lastPageMatch = lastHref?.match(/\/pagina\/(\d+)\/?$/);
    expect(lastPageMatch).not.toBeNull();
    if (!lastHref || !lastPageMatch) throw new Error("Expected the Genre pager to expose its last-page destination");
    const lastPageNumber = lastPageMatch[1];

    await page.goto(lastHref);
    const lastPageDetail = page.locator("[data-editor-genre-detail]");
    await expect(lastPageDetail.locator("h1")).toHaveText("Terror");
    await expect(lastPageDetail.locator("nav.paginator [aria-current='page']")).toHaveText(lastPageNumber);
    await expect(lastPageDetail.locator("nav.paginator a.paginator__button--next")).toHaveCount(0);
  });

  test("keeps Genre detail responsive across themes without browser errors", async ({ page }) => {
    const browserErrors: string[] = [];
    page.on("pageerror", (error) => browserErrors.push(error.message));
    page.on("console", (message) => {
      if (message.type() === "error") browserErrors.push(message.text());
    });

    for (const width of [320, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto("/es/generos/autoayuda/");
      await expect(page.locator("[data-editor-genre-detail] h1")).toHaveText("Autoayuda");
      const themeToggle = page.locator("#theme-toggle");

      for (const theme of ["dark", "light"] as const) {
        const root = page.locator("html");
        if ((await root.getAttribute("data-theme")) !== theme) await themeToggle.click();
        await expect(root).toHaveAttribute("data-theme", theme);
        expect(await root.evaluate((element) => element.scrollWidth)).toBeLessThanOrEqual(width);
        if (captures)
          await page.screenshot({ path: `${captures}/genre-autoayuda-${width}-${theme}.png`, fullPage: true });
      }
    }

    expect(browserErrors).toEqual([]);
  });

  test("does not fabricate English Genre detail routes while the English directory is empty", async ({ page }) => {
    await page.goto("/en/genres/");
    const directory = page.locator("[data-editor-taxonomy-index='genres']");
    const englishLinks = directory.locator(".taxonomy-item__name");
    if ((await englishLinks.count()) > 0) test.skip(true, "English Genre details are now available");
    await expect(directory.locator("[data-editor-taxonomy-empty='genres']")).toBeVisible();

    const response = await page.goto("/en/genres/autoayuda/");
    expect(response?.status()).toBe(404);
    await page.goto("/es/generos/autoayuda/");
    await expect(page.locator(".language-switcher")).toBeDisabled();
  });
});
