import { expect, test, type Page } from "./fixtures";

const indexPath = "/es/libros/";
const secondPagePath = "/es/libros/pagina/2/";
const lastPagePath = "/es/libros/pagina/12/";

const rowNames = (page: Page) => page.locator("[data-editor-books-index] [data-book-row]");

test.describe("editor books index buffer", () => {
  test("aligns index frame and breadcrumb text with book details across pagination and breakpoints", async ({
    page,
  }) => {
    for (const width of [320, 390, 767, 768, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      for (const index of [indexPath, secondPagePath, lastPagePath]) {
        await page.goto(index);
        await page.evaluate(() => document.fonts.ready);
        const indexGeometry = await page.locator(".editor-books-index").evaluate((article) => {
          const nav = article.querySelector("nav");
          const segments = [...(nav?.children ?? [])].map((node) => {
            const rect = node.getBoundingClientRect();
            return {
              x: rect.x,
              y: rect.y,
              width: rect.width,
              height: rect.height,
              fontSize: getComputedStyle(node).fontSize,
            };
          });
          const rect = article.getBoundingClientRect();
          return { frame: { x: rect.x, y: rect.y, width: rect.width }, segments };
        });
        await page.goto("/es/libros/el-amante-japones-de-isabel-allende/");
        await page.evaluate(() => document.fonts.ready);
        const detailGeometry = await page.locator(".editor-book").evaluate((article) => {
          const nav = article.querySelector("nav");
          const segments = [...(nav?.children ?? [])].slice(0, 3).map((node) => {
            const rect = node.getBoundingClientRect();
            return {
              x: rect.x,
              y: rect.y,
              width: rect.width,
              height: rect.height,
              fontSize: getComputedStyle(node).fontSize,
            };
          });
          const rect = article.getBoundingClientRect();
          return { frame: { x: rect.x, y: rect.y, width: rect.width }, segments };
        });
        expect(indexGeometry.frame, `${width}px ${index}`).toEqual(detailGeometry.frame);
        // The painted ancestors align; on mobile the current title is
        // sr-only in both, so compare the visible segments.
        const visible = (segments: typeof indexGeometry.segments) => segments.filter((segment) => segment.width > 1);
        expect(visible(indexGeometry.segments)[0], `${width}px ${index}`).toEqual(visible(detailGeometry.segments)[0]);
        expect(indexGeometry.segments[0].fontSize).toBe(detailGeometry.segments[0].fontSize);
      }
    }
  });

  test("matches the detail heading scale across viewports and pagination", async ({ page }) => {
    for (const width of [320, 390, 767, 768, 1440, 1920]) {
      await page.setViewportSize({ width, height: 900 });
      for (const path of [indexPath, secondPagePath]) {
        await page.goto(path);
        const indexHeading = await page.locator(".editor-books-index h1").evaluate((heading) => {
          const style = getComputedStyle(heading);
          return { fontSize: style.fontSize, lineHeight: style.lineHeight, fontWeight: style.fontWeight };
        });
        await page.goto("/es/libros/el-amante-japones-de-isabel-allende/");
        const detailHeading = await page.locator(".editor-book__masthead h1").evaluate((heading) => {
          const style = getComputedStyle(heading);
          return { fontSize: style.fontSize, lineHeight: style.lineHeight, fontWeight: style.fontWeight };
        });
        expect(indexHeading, `${width}px ${path}`).toEqual(detailHeading);
      }
    }
  });

  test("uses each book's physical cover on index pages, matching its detail image", async ({ page }) => {
    const cases = [
      [indexPath, "el-amante-japones-de-isabel-allende"],
      [indexPath, "la-princesa-de-hielo-camilla-lackberg"],
      [secondPagePath, "harry-potter-y-el-prisionero-de-azkaban-j-k-rowling"],
    ] as const;
    const assetKey = (url: string): string => {
      const parsed = new URL(url);
      const href = parsed.searchParams.get("href");
      const source = href ? decodeURIComponent(href) : parsed.pathname;
      const filename =
        decodeURIComponent(source)
          .split("/")
          .at(-1)
          ?.replace(/\.[^.]+$/, "") ?? "";
      return filename.replace(/\.[A-Za-z0-9_-]+_[A-Za-z0-9_-]+$/, "");
    };

    for (const [path, slug] of cases) {
      await page.goto(path);
      const rowImage = page.locator(`[data-book-row] a[href*="${slug}"] img`);
      await expect(rowImage).toBeVisible();
      await expect(rowImage).toHaveJSProperty("complete", true);
      const indexAsset = assetKey(await rowImage.evaluate((image) => (image as HTMLImageElement).currentSrc));
      expect(indexAsset).not.toMatch(/book-default|post-default/i);

      await page.goto(`/es/libros/${slug}/`);
      const detailImage = page.locator(".editor-book__cover");
      await expect(detailImage).toBeVisible();
      await expect(detailImage).toHaveJSProperty("complete", true);
      const detailAsset = assetKey(await detailImage.evaluate((image) => (image as HTMLImageElement).currentSrc));
      expect(indexAsset, `${path} ${slug}`).toBe(detailAsset);
    }
  });

  test("removes order and count captions and places localized auxiliary links below the heading", async ({ page }) => {
    for (const [path, language, labels, urls] of [
      [indexPath, "es", ["Ver estantería", "Ver estadísticas"], ["/es/libros/estanteria", "/es/libros/estadisticas"]],
      [
        secondPagePath,
        "es",
        ["Ver estantería", "Ver estadísticas"],
        ["/es/libros/estanteria", "/es/libros/estadisticas"],
      ],
      ["/en/books/", "en", ["View bookshelf", "View statistics"], ["/en/books/shelf", "/en/books/stats"]],
    ] as const) {
      await page.setViewportSize({ width: 320, height: 800 });
      await page.goto(path);
      await expect(page.locator("body")).not.toContainText(
        /Ordenadas por fecha|más recientes primero|reseñas en esta página|reviews on this page/i,
      );
      const heading = page.locator(".editor-books-index h1");
      const links = page.locator("[data-editor-books-aux] a");
      await expect(links).toHaveCount(2);
      await expect(links.nth(0)).toContainText(labels[0]);
      await expect(links.nth(1)).toContainText(labels[1]);
      await expect(links.nth(0)).toHaveAttribute("href", urls[0]);
      await expect(links.nth(1)).toHaveAttribute("href", urls[1]);
      const geometry = await page.evaluate(() => {
        const h1 = document.querySelector(".editor-books-index h1")!.getBoundingClientRect();
        const nav = document.querySelector("[data-editor-books-aux]")!.getBoundingClientRect();
        const sizes = [...document.querySelectorAll("[data-editor-books-aux] a")].map((link) => {
          const rect = link.getBoundingClientRect();
          return { width: rect.width, height: rect.height, x: rect.x, y: rect.y };
        });
        return { heading: { x: h1.x, bottom: h1.bottom }, nav: { x: nav.x, y: nav.y }, sizes };
      });
      expect(geometry.nav.x).toBe(geometry.heading.x);
      // The nav box absorbs the 44px target padding; its text sits below the heading.
      expect(geometry.nav.y + 14).toBeGreaterThanOrEqual(geometry.heading.bottom);
      expect(geometry.sizes.every((size) => size.height >= 44)).toBe(true);
      // Reading order holds whether the pair shares a row or wraps.
      const [first, second] = geometry.sizes;
      expect(second.y > first.y || (second.y === first.y && second.x > first.x)).toBe(true);
    }
  });

  test("initializes shortcuts on cold native index loads without stealing focus", async ({ page }) => {
    for (const path of [indexPath, secondPagePath]) {
      await page.goto(path);
      await expect(page.locator("body")).toBeVisible();
      expect(await page.evaluate(() => document.activeElement?.tagName)).toBe("BODY");
      const help = page.locator(".editor-statusline__shortcut-help");
      const enabledAtLoad = await help.isEnabled();
      const pressedAtLoad = await page.locator(".editor-statusline__shortcuts").getAttribute("aria-pressed");
      await page.keyboard.press("Tab");
      const tabFocus = await page.evaluate(() => (document.activeElement as HTMLElement | null)?.className ?? "");
      const tabDefaultUntouched = await page
        .locator(".editor-shell__skip")
        .evaluate((link) => link === document.activeElement);
      await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());

      await page.keyboard.press("j");
      const afterJ = await page.evaluate(() => ({
        active: (document.activeElement as HTMLElement | null)?.className ?? document.activeElement?.tagName,
        scrollTop: document.querySelector<HTMLElement>("main")?.scrollTop ?? -1,
      }));
      await page.keyboard.press("k");
      const afterK = await page.locator("main").evaluate((main) => (main as HTMLElement).scrollTop);
      await page.keyboard.press("h");
      const explorerFocused = await page
        .locator("[data-shell-rail]")
        .evaluate((rail) => rail === document.activeElement);
      await page.keyboard.press("j");
      const firstExplorerLinkFocused = await page
        .locator("[data-shell-rail] [data-editor-explorer] a")
        .first()
        .evaluate((link) => link === document.activeElement);

      expect(
        {
          enabledAtLoad,
          pressedAtLoad,
          afterJ: afterJ.scrollTop,
          afterJFocus: afterJ.active,
          afterK,
          tabFocus,
          tabDefaultUntouched,
          explorerFocused,
          firstExplorerLinkFocused,
        },
        path,
      ).toEqual({
        enabledAtLoad: true,
        pressedAtLoad: "true",
        afterJ: 64,
        afterJFocus: "editor-shell__buffer",
        afterK: 0,
        tabFocus: "editor-shell__skip",
        tabDefaultUntouched: true,
        explorerFocused: true,
        firstExplorerLinkFocused: true,
      });
    }
  });

  test("does not add an eyebrow above the approved index heading", async ({ page }) => {
    await page.goto(indexPath);
    await expect(page.locator(".editor-books-index__eyebrow")).toHaveCount(0);
    await expect(page.locator("h1")).toHaveText("# Libros");
  });

  test("shows title without a separately repeated matching author while preserving source data", async ({ page }) => {
    await page.goto(indexPath);
    expect(await page.locator(".book-index-row__title").allTextContents()).toEqual([
      "El amante japonés",
      "La princesa de hielo",
      "Los ritos del agua",
      "Kallocaína",
      "Harry Potter y la Orden del Fénix",
      "Frankenstein",
      "Apocalipsis",
      "Todo esto te daré",
      "El misterioso caso de Styles",
      "Harry Potter y el cáliz de fuego",
      "Cuentos de Navidad",
      "El señor de las moscas",
    ]);
    await expect(page.locator(".book-index-row__author").first()).toHaveText("Isabel Allende");
    const itemList = await page
      .locator("script[type='application/ld+json']")
      .evaluateAll((scripts) =>
        scripts
          .map((script) => JSON.parse(script.textContent ?? "{}"))
          .find((schema) => schema["@type"] === "ItemList"),
      );
    expect(itemList?.itemListElement[0].item.name).toBe("El amante japonés, de Isabel Allende");
  });

  test("shows every real record in source order with native full-row book links and real page context", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(indexPath);
    await expect(page.locator(".editor-shell")).toBeVisible();
    await expect(page.locator("main[data-pagefind-body]")).toHaveCount(1);
    await expect(page.locator("h1")).toHaveCount(1);
    await expect(rowNames(page)).toHaveCount(12);
    await expect(rowNames(page).first().locator(":scope > a")).toHaveAttribute(
      "href",
      "/es/libros/el-amante-japones-de-isabel-allende",
    );
    await expect(rowNames(page).first().locator(":scope > a")).toContainText("El amante japonés");
    expect(await page.locator(".book-index-row__title").allTextContents()).toEqual([
      "El amante japonés",
      "La princesa de hielo",
      "Los ritos del agua",
      "Kallocaína",
      "Harry Potter y la Orden del Fénix",
      "Frankenstein",
      "Apocalipsis",
      "Todo esto te daré",
      "El misterioso caso de Styles",
      "Harry Potter y el cáliz de fuego",
      "Cuentos de Navidad",
      "El señor de las moscas",
    ]);
    await expect(page.locator("[data-editor-books-index] > .editor-books-index__list-boundary")).toHaveAttribute(
      "data-pagefind-ignore",
      "",
    );
    // Breadcrumbs, the heading marker and the list boundary are the chrome
    // the index keeps out of search; the two tilde blocks join them because
    // decoration must never enter the index either. The frame pair shows,
    // while the shell pair stays hidden for framed buffers like this one,
    // so the count names five regions and no content hides among them.
    await expect(page.locator("[data-pagefind-body] [data-pagefind-ignore]")).toHaveCount(5);
    await expect(page.locator("[data-buffer-frame] > .buffer-eof[data-pagefind-ignore]")).toBeVisible();
    await expect(page.locator(".editor-shell__buffer > .editor-shell__eof")).toBeHidden();
    await expect(page.locator("[data-editor-books-index] [data-book-row] > a")).toHaveCount(12);
    await expect(page.locator("[data-editor-books-index] [data-book-row] img")).toHaveCount(12);
    expect(
      await page
        .locator("[data-editor-books-index] [data-book-row] img")
        .evaluateAll((images) =>
          images.every((image) => (image as HTMLImageElement).complete && (image as HTMLImageElement).naturalWidth > 0),
        ),
    ).toBe(true);
    await expect(page.locator("[data-editor-books-index] [data-book-row] img").first()).toHaveJSProperty(
      "complete",
      true,
    );
    await expect(page.locator("[data-editor-books-index] .paginator")).toHaveCount(1);
    await expect(page.locator(".editor-shell__buffer .paginator")).toBeVisible();
    await expect(page.locator(".editor-shell__buffer .paginator")).toContainText("Página 1 de 12");
    await expect(page.locator("[data-editor-books-index]")).toContainText("12");
    await expect(page.locator('[data-editor-books-aux] a[href="/es/libros/estanteria"]')).toHaveCount(1);
    await expect(page.locator('[data-editor-books-aux] a[href="/es/libros/estadisticas"]')).toHaveCount(1);

    for (const [path, count, title, pageLabel] of [
      [secondPagePath, 12, "Harry Potter y el prisionero de Azkaban", "Página 2 de 12"],
      [lastPagePath, 11, "El Hobbit", "Página 12 de 12"],
    ] as const) {
      await page.goto(path);
      await expect(rowNames(page)).toHaveCount(count);
      await expect(rowNames(page).first()).toContainText(title);
      await expect(page.locator(".editor-shell__buffer .paginator")).toContainText(pageLabel);
      await expect(page.locator(".editor-statusline__status-file--summary")).toContainText("libros.md");
    }
  });

  test("keeps the English collection genuinely empty and preserves localized routes and controls", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/en/books/");
    await expect(page.locator(".editor-shell")).toBeVisible();
    await expect(page.locator(".editor-shell__buffer .editor-books-index__empty")).toBeVisible();
    await expect(rowNames(page)).toHaveCount(0);
    await expect(page.locator(".editor-shell__buffer .paginator")).toHaveCount(0);
    await expect(page.locator('.editor-toolbar__tabs .editor-toolbar__tab[href*="books"]')).toHaveCount(0);
    await expect(page.locator("link[rel='alternate'][hreflang='es']")).toHaveCount(1);
    await expect(page.locator("link[rel='alternate'][hreflang='en']")).toHaveCount(1);
    await expect(page.locator("[data-editor-books-aux]")).toContainText("View bookshelf");
    await expect(page.locator("[data-editor-books-aux]")).toContainText("View statistics");
    await expect(page.locator('[data-editor-books-aux] a[href="/en/books/shelf"]')).toHaveCount(1);
    await expect(page.locator('[data-editor-books-aux] a[href="/en/books/stats"]')).toHaveCount(1);
  });

  test("uses native localized paginator links and visibly marks hover and keyboard focus", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(indexPath);
    const next = page.locator(".paginator__button--next");
    await expect(next).toHaveAttribute("href", "/es/libros/pagina/2/");
    await next.hover();
    await expect(next).toHaveCSS("background-color", "rgba(239, 187, 53, 0.15)");
    await next.focus();
    await expect(next).toBeFocused();
    await expect(next).toHaveCSS("outline-style", "solid");
    const firstRowLink = page.locator("[data-book-row] > a").first();
    await firstRowLink.hover();
    await expect(firstRowLink).toHaveCSS("background-color", "rgba(239, 187, 53, 0.15)");
    await firstRowLink.focus();
    await expect(firstRowLink).toHaveCSS("outline-style", "solid");

    await page.setViewportSize({ width: 320, height: 800 });
    await page.goto(indexPath);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    for (const link of await page.locator("[data-editor-books-index] [data-book-row] > a").all()) {
      const size = await link.boundingBox();
      expect(size?.height).toBeGreaterThanOrEqual(44);
    }
    await expect(page.locator(".paginator__button--next")).toHaveAttribute("href", "/es/libros/pagina/2/");
  });

  test("restores index scroll on Back from visible review links at desktop and mobile widths", async ({ page }) => {
    await page.addInitScript(() =>
      localStorage.setItem(
        "fjp-consent",
        JSON.stringify({ version: 1, analytics: false, videos: false, expiresAt: Date.now() + 86400000 }),
      ),
    );

    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    const cases = [
      { path: secondPagePath, number: 2 },
      { path: "/es/libros/pagina/11/", number: 11 },
    ] as const;

    for (const width of [1440, 390]) {
      await page.setViewportSize({ width, height: 800 });
      for (const { path, number } of cases) {
        await page.goto(path);
        const freshScroll = await page.evaluate(() => {
          const buffer = document.querySelector<HTMLElement>(".editor-shell__buffer");
          const workspace = document.querySelector<HTMLElement>(".editor-shell__workspace");
          if (buffer && workspace && getComputedStyle(buffer).overflowY === "auto") return buffer.scrollTop;
          if (workspace && getComputedStyle(workspace).overflowY === "auto") return workspace.scrollTop;
          return window.scrollY;
        });
        expect(freshScroll).toBeLessThanOrEqual(1);
        const link = page.locator(".blog__grid > a, [data-book-row] > a").last();
        await expect(link).toHaveAttribute("href", /\/es\/libros\//);
        await link.scrollIntoViewIfNeeded();
        await expect(link).toBeInViewport();
        const before = await page.evaluate(() => ({
          url: location.href,
          windowY: window.scrollY,
          workspaceY: document.querySelector<HTMLElement>(".editor-shell__workspace")?.scrollTop ?? -1,
          bufferY: document.querySelector<HTMLElement>(".editor-shell__buffer")?.scrollTop ?? -1,
          activeY: (() => {
            const buffer = document.querySelector<HTMLElement>(".editor-shell__buffer");
            const workspace = document.querySelector<HTMLElement>(".editor-shell__workspace");
            if (buffer && getComputedStyle(buffer).overflowY === "auto") return buffer.scrollTop;
            if (workspace && getComputedStyle(workspace).overflowY === "auto") return workspace.scrollTop;
            return window.scrollY;
          })(),
        }));
        await link.click();
        await page.locator(".editor-book h1").waitFor();
        const detailUrl = page.url();
        expect(new URL(detailUrl).pathname).toContain("/es/libros/");
        expect(new URL(detailUrl).pathname).not.toBe(new URL(before.url).pathname);
        await page.goBack({ waitUntil: "domcontentloaded" });
        await expect(page.locator("[data-editor-books-index], .blog__grid")).toBeVisible();
        await expect(page.locator(".paginator__page[aria-current='page']")).toHaveText(String(number));
        expect(new URL(page.url()).pathname).toContain(`/pagina/${number}`);
        await page.waitForTimeout(100);
        const after = await page.evaluate(() => ({
          url: location.href,
          windowY: window.scrollY,
          workspaceY: document.querySelector<HTMLElement>(".editor-shell__workspace")?.scrollTop ?? -1,
          bufferY: document.querySelector<HTMLElement>(".editor-shell__buffer")?.scrollTop ?? -1,
          activeY: (() => {
            const buffer = document.querySelector<HTMLElement>(".editor-shell__buffer");
            const workspace = document.querySelector<HTMLElement>(".editor-shell__workspace");
            if (buffer && getComputedStyle(buffer).overflowY === "auto") return buffer.scrollTop;
            if (workspace && getComputedStyle(workspace).overflowY === "auto") return workspace.scrollTop;
            return window.scrollY;
          })(),
        }));
        expect(after.url).toBe(before.url);
        expect(Math.abs(after.activeY - before.activeY)).toBeLessThanOrEqual(1);
      }
    }
    expect(errors).toEqual([]);
  });

  test("native page navigation preserves Back/Forward review routes", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.setViewportSize({ width: 1440, height: 800 });
    await page.goto(indexPath);
    await page.locator(".paginator__page").filter({ hasText: /^2$/ }).click();
    await expect(page).toHaveURL(secondPagePath);
    await expect(rowNames(page).first()).toContainText("Harry Potter y el prisionero de Azkaban");
    await page.locator("[data-book-row] a").first().click();
    await expect(page).toHaveURL(/\/es\/libros\/harry-potter-y-el-prisionero-de-azkaban/);
    await page.goBack();
    await expect(page).toHaveURL(secondPagePath);
    await expect(page.locator(".paginator__page[aria-current='page']")).toHaveText("2");
    await page.goForward();
    await expect(page).toHaveURL(/\/es\/libros\/harry-potter-y-el-prisionero-de-azkaban/);
    await page.goBack();
    await expect(page).toHaveURL(secondPagePath);
    await page.goto("/es/libros/pagina/11/");
    await page.locator("[data-book-row] a").first().click();
    await expect(page.locator(".editor-book h1")).toBeVisible();
    await page.goBack();
    await expect(page).toHaveURL("/es/libros/pagina/11/");
    await expect(page.locator(".paginator__page[aria-current='page']")).toHaveText("11");
    expect(errors).toEqual([]);
  });

  test("supports the server-rendered rows and paginator without JavaScript", async ({ browser }) => {
    const context = await browser.newContext({ javaScriptEnabled: false });
    const page = await context.newPage();
    await page.goto(indexPath);
    await expect(page.locator(".editor-shell")).toBeVisible();
    await expect(rowNames(page)).toHaveCount(12);
    await page.locator(".paginator__page").filter({ hasText: /^2$/ }).click();
    await expect(page).toHaveURL(secondPagePath);
    await expect(rowNames(page)).toHaveCount(12);
    await page.locator("[data-book-row] > a").first().click();
    await expect(page).toHaveURL(/harry-potter-y-el-prisionero-de-azkaban/);
    await expect(page.locator("h1")).toContainText("Harry Potter y el prisionero de Azkaban");
    await context.close();
  });

  test("captures the index and pager at mobile and desktop sizes in both themes without overflow or browser errors", async ({
    page,
  }, testInfo) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));

    for (const width of [320, 390, 1440]) {
      for (const theme of ["dark", "light"] as const) {
        await page.setViewportSize({ width, height: 900 });
        await page.goto(indexPath);
        await page.evaluate((value) => localStorage.setItem("theme", value), theme);
        await page.reload();
        await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
        const widths = await page.evaluate(() => ({
          document: document.documentElement.scrollWidth,
          workspace: document.querySelector(".editor-shell__workspace")?.scrollWidth ?? 0,
          workspaceClient: document.querySelector(".editor-shell__workspace")?.clientWidth ?? 0,
        }));
        expect(widths.document).toBeLessThanOrEqual(width);
        expect(widths.workspace).toBeLessThanOrEqual(widths.workspaceClient);
        await page.locator(".editor-books-index").screenshot({
          path: testInfo.outputPath(`books-index-${width}-${theme}.png`),
        });
        await page.locator(".paginator").screenshot({
          path: testInfo.outputPath(`books-index-pager-${width}-${theme}.png`),
        });
      }
    }

    expect(errors).toEqual([]);
  });

  test("preserves index and pagination metadata, feeds, JSON-LD and a single Pagefind boundary", async ({ page }) => {
    for (const [path, canonical, prev, next, robots, itemList] of [
      [indexPath, "https://fjp.es/es/libros/", null, "https://fjp.es/es/libros/pagina/2/", null, true],
      [
        secondPagePath,
        "https://fjp.es/es/libros/pagina/2/",
        "https://fjp.es/es/libros/",
        "https://fjp.es/es/libros/pagina/3/",
        null,
        false,
      ],
      [
        lastPagePath,
        "https://fjp.es/es/libros/pagina/12/",
        "https://fjp.es/es/libros/pagina/11/",
        null,
        "noindex, follow",
        false,
      ],
      ["/en/books/", "https://fjp.es/en/books/", null, null, null, true],
    ] as const) {
      await page.goto(path);
      await expect(page.locator("link[rel='canonical']")).toHaveAttribute("href", canonical);
      const language = path.startsWith("/en/") ? "en" : "es";
      const finalSegment = path.split("/").filter(Boolean).at(-1);
      const pageNumber = finalSegment && /^\d+$/.test(finalSegment) ? Number(finalSegment) : 1;
      const baseTitle = language === "en" ? "Books" : "Libros";
      const metaTitle = `${pageNumber === 1 ? baseTitle : `${baseTitle} - ${language === "en" ? "Page" : "Página"} ${pageNumber}`} - Francisco Javier Palacios Pérez`;
      const description = `${language === "en" ? "Book reviews" : "Reseñas de libros"}${pageNumber === 1 ? "" : ` - ${language === "en" ? "page" : "página"} ${pageNumber}`}`;
      await expect(page).toHaveTitle(metaTitle);
      await expect(page.locator("meta[name='description']")).toHaveAttribute("content", description);
      await expect(page.locator("meta[property='og:title']")).toHaveAttribute("content", metaTitle);
      await expect(page.locator("meta[property='og:description']")).toHaveAttribute("content", description);
      await expect(page.locator("meta[property='og:url']")).toHaveAttribute("content", canonical);
      await expect(page.locator("meta[property='og:image']")).toHaveAttribute(
        "content",
        "https://fjp.es/images/defaults/post-default.jpg",
      );
      await expect(page.locator("meta[name='twitter:title']")).toHaveAttribute("content", metaTitle);
      await expect(page.locator("meta[name='twitter:description']")).toHaveAttribute("content", description);
      if (prev) await expect(page.locator("link[rel='prev']")).toHaveAttribute("href", prev);
      else await expect(page.locator("link[rel='prev']")).toHaveCount(0);
      if (next) await expect(page.locator("link[rel='next']")).toHaveAttribute("href", next);
      else await expect(page.locator("link[rel='next']")).toHaveCount(0);
      if (robots) await expect(page.locator("meta[name='robots']")).toHaveAttribute("content", robots);
      else await expect(page.locator("meta[name='robots']")).toHaveCount(0);
      expect(await page.locator("link[rel='alternate'][hreflang]").count()).toBe(
        path === indexPath || path === "/en/books/" ? 2 : 0,
      );
      const types = await page.locator("script[type='application/ld+json']").allTextContents();
      expect(types.some((schema) => schema.includes('"@type":"WebPage"'))).toBe(true);
      expect(types.some((schema) => schema.includes('"@type":"WebSite"'))).toBe(true);
      expect(types.some((schema) => schema.includes('"@type":"Person"'))).toBe(true);
      expect(types.some((schema) => schema.includes('"@type":"ItemList"'))).toBe(itemList);
      expect(await page.locator("[data-pagefind-body] [data-pagefind-ignore]").count()).toBe(5);
      const feedPaths = await page
        .locator("link[rel='alternate'][type='application/rss+xml']")
        .evaluateAll((links) => links.map((link) => new URL((link as HTMLLinkElement).href).pathname));
      expect(feedPaths).toContain(`/${language}/rss.xml`);
      expect(feedPaths).toContain(language === "en" ? "/en/tutorials/rss.xml" : "/es/tutoriales/rss.xml");
      if (path === "/en/books/") expect(feedPaths).not.toContain("/en/books/rss.xml");
      else expect(feedPaths).toContain("/es/libros/rss.xml");
    }
  });
});
