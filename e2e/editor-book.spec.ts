import { expect, test } from "./fixtures";

const bookPath = "/es/libros/el-amante-japones-de-isabel-allende/";

test.describe("Editor book detail", () => {
  test("renders the real book detail in the editor shell without losing its SEO and links", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.goto(bookPath);

    await expect(page.locator(".editor-shell")).toBeVisible();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await expect(page.locator("main[data-pagefind-body]")).toHaveCount(1);
    await expect(page.locator("main[data-pagefind-body] > article.editor-book")).toHaveCount(1);
    await expect(page.locator("h1")).toHaveCount(1);
    await expect(page.locator("h1")).toContainText("El amante japonés");
    await expect(page.locator(".editor-book__masthead h1")).toContainText("El amante japonés");
    await expect(page.locator(".editor-book__masthead")).toHaveClass(/editor-book__masthead/);
    const cover = page.locator(".editor-book__masthead-row img");
    await expect(cover).toBeVisible();
    await expect(cover).toHaveAttribute("loading", "eager");
    await expect(cover).toHaveAttribute("fetchpriority", "high");
    await expect(cover).toHaveAttribute("sizes", "100px");
    const coverSrcset = await cover.getAttribute("srcset");
    expect(coverSrcset).toMatch(/\s100w(?:,|$)/);
    expect(coverSrcset).toMatch(/\s200w(?:,|$)/);
    const openGraphImage = await page.locator('meta[property="og:image"]').getAttribute("content");
    expect(openGraphImage).toMatch(/\.webp$/);
    await expect(page.locator('meta[name="twitter:image"]')).toHaveAttribute("content", openGraphImage!);
    const imagePreload = await page.locator('link[rel="preload"][as="image"]').getAttribute("href");
    expect(new URL(imagePreload ?? "", page.url()).pathname).toBe(new URL(openGraphImage ?? "").pathname);
    await expect(page.locator(".editor-book__masthead")).toContainText("352");
    await expect(page.locator(".editor-book__masthead")).toContainText("2015");
    await expect(page.locator(".editor-book__masthead")).toContainText("B00XKDXZJ2");
    await expect(page.locator(".editor-book__masthead")).toContainText("Plaza & Janés");
    await expect(page.locator(".editor-book__byline")).toHaveCount(0);
    expect(
      await page.locator(".editor-book__masthead").evaluate((masthead) => {
        const title = masthead.querySelector("h1");
        const row = masthead.querySelector(".editor-book__masthead-row");
        return Boolean(title && row && title.getBoundingClientRect().bottom <= row.getBoundingClientRect().top);
      }),
    ).toBe(true);
    await expect(page.locator(".editor-book__author")).toContainText("Isabel Allende");
    await expect(page.locator(".editor-book__author img")).toBeVisible();
    await expect(page.locator(".editor-book__author")).toContainText("escritora chilena");
    const readingOrder = await page.locator(".editor-book__content").evaluate((content) => {
      const children = [...content.children];
      const synopsis = children.findIndex((child) => child.classList.contains("editor-book__synopsis"));
      const author = children.findIndex((child) => child.classList.contains("editor-book__author"));
      const review = children.findIndex((child) => child.classList.contains("editor-book__review"));
      return synopsis < author && author < review;
    });
    expect(readingOrder).toBe(true);
    await expect(page.locator(".editor-book__review")).toBeVisible();
    await expect(page.locator(".editor-book__date time")).toHaveAttribute("datetime", "2017-12-30");
    await expect(page.locator(".editor-book__date")).toContainText("Reseña publicada el 30 de diciembre de 2017");
    const mastheadGeometry = await page.locator(".editor-book__masthead").evaluate((masthead) => {
      const title = masthead.querySelector("h1");
      const cover = masthead.querySelector(".editor-book__cover-unit");
      const date = masthead.querySelector(".editor-book__date");
      const facts = masthead.querySelector(".editor-book__facts");
      if (!title || !cover || !date || !facts) return null;
      const titleRect = title.getBoundingClientRect();
      const coverRect = cover.getBoundingClientRect();
      const dateRect = date.getBoundingClientRect();
      const factsRect = facts.getBoundingClientRect();
      return {
        titleBeforeRow: titleRect.bottom <= Math.min(coverRect.top, dateRect.top),
        coverLeftOfFacts: coverRect.right <= factsRect.left,
        dateInFactsColumn: dateRect.left >= factsRect.left,
        dateNextElementSiblingIsFacts: date.nextElementSibling === facts,
        dateFactsGap: factsRect.top - dateRect.bottom,
        dateSharesRowWithCover: dateRect.top < coverRect.bottom && dateRect.bottom > coverRect.top,
      };
    });
    expect(mastheadGeometry).not.toBeNull();
    expect(mastheadGeometry).toMatchObject({
      titleBeforeRow: true,
      coverLeftOfFacts: true,
      dateInFactsColumn: true,
      dateNextElementSiblingIsFacts: true,
      dateSharesRowWithCover: true,
    });
    expect(mastheadGeometry!.dateFactsGap).toBeCloseTo(8, 0);
    await expect(page.locator(".editor-book__rating [role='img'][aria-label]")).toHaveAttribute("aria-label", /3/);
    await expect(page.locator(".editor-book__rating .rating__icon--filled")).toHaveCount(3);
    await expect(page.locator(".editor-book__rating .rating__icon--empty")).toHaveCount(2);
    await expect(page.locator(".editor-book__metadata")).toBeVisible();
    const detailOrder = await page.locator(".editor-book").evaluate((article) => {
      const review = article.querySelector(".editor-book__review");
      const metadata = article.querySelector(".editor-book__metadata");
      const share = article.querySelector(".share");
      return Boolean(
        review &&
        metadata &&
        share &&
        review.compareDocumentPosition(metadata) & Node.DOCUMENT_POSITION_FOLLOWING &&
        metadata.compareDocumentPosition(share) & Node.DOCUMENT_POSITION_FOLLOWING,
      );
    });
    expect(detailOrder).toBe(true);
    for (const selector of [".editor-book__author", ".editor-book__metadata", ".share"]) {
      expect(await page.locator(selector).evaluate((element) => element.hasAttribute("data-pagefind-ignore"))).toBe(
        true,
      );
    }
    await expect(page.locator(".editor-book__metadata > h2")).toHaveText("Metadatos");
    await expect(page.locator(".editor-book__metadata")).toContainText("Editorial");
    await expect(page.locator(".editor-book__metadata")).toContainText("Plaza & Janés");
    await expect(page.locator(".editor-book__metadata")).toContainText("Categoría");
    await expect(page.locator(".editor-book__metadata")).toContainText("Género");
    for (const row of await page.locator(".editor-book__metadata-row").all()) {
      const links = row.locator("dd a");
      const linkCount = await links.count();
      if (linkCount < 2) continue;
      const separators = row.locator("dd [data-metadata-separator]");
      await expect(separators).toHaveCount(linkCount - 1);
      await expect(separators).toHaveAttribute("aria-hidden", "true");
      await expect(separators).toHaveText("/");
    }
    await expect(page.locator(".editor-book__metadata")).not.toContainText("Detalles del libro");
    await expect(page.locator(".editor-book__metadata")).not.toContainText("352");
    await expect(page.locator(".editor-book__metadata")).not.toContainText("B00XKDXZJ2");
    await expect(
      page.locator(".editor-shell__rail .editor-explorer .editor-explorer__file[aria-current='page']"),
    ).toHaveCount(1);
    await expect(
      page.locator("[data-editor-mobile-explorer] .editor-explorer .editor-explorer__file[aria-current='page']"),
    ).toHaveCount(1);
    await expect(
      page.locator(".editor-shell__rail .editor-explorer .editor-explorer__file[aria-current='page']"),
    ).toContainText("Libros");
    await expect(page.locator(".editor-toolbar__tabs [aria-current]")).toHaveCount(1);
    await expect(page.locator(".editor-toolbar__tab[aria-current='page']")).toContainText("libros.md");
    await expect(page.locator(".editor-toolbar__tab--home")).toHaveAttribute("href", "/es/#home-summary-buffer");
    await expect(page.locator(".editor-toolbar__tab--experience")).toHaveAttribute(
      "href",
      "/es/#home-experience-buffer",
    );
    await expect(page.locator(".editor-statusline__status-file--summary")).toContainText(
      "el-amante-japones-de-isabel-allende.md",
    );
    await expect(page.locator("link[rel='canonical']")).toHaveAttribute("href", /el-amante-japones-de-isabel-allende/);
    await expect(page.locator("link[hreflang]")).toHaveCount(1);
    await expect(page.locator("link[rel='alternate'][hreflang='es']")).toHaveAttribute(
      "href",
      "https://fjp.es/es/libros/el-amante-japones-de-isabel-allende/",
    );
    const languageSwitcher = page.locator(".language-switcher");
    await expect(languageSwitcher).toHaveRole("button");
    await expect(languageSwitcher).toBeDisabled();
    await expect(languageSwitcher).not.toHaveAttribute("href");
    await expect(languageSwitcher).toHaveAttribute("aria-label", /^EN — /);
    await expect(languageSwitcher.locator(".language-switcher__text")).toHaveText("EN");
    await expect(languageSwitcher).toHaveCSS("cursor", "not-allowed");
    const currentUrl = page.url();
    await languageSwitcher.focus();
    await expect(languageSwitcher).not.toBeFocused();
    await languageSwitcher.click({ force: true });
    await expect(page).toHaveURL(currentUrl);
    for (const width of [320, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await expect(languageSwitcher).toBeDisabled();
      await expect(languageSwitcher).toHaveCSS("cursor", "not-allowed");
      const tabFiles = await page
        .locator(".editor-toolbar__tabs .editor-toolbar__tab")
        .evaluateAll((tabs) => tabs.map((tab) => tab.textContent?.trim() ?? ""));
      for (const filename of ["publicaciones.md", "libros.md", "tutoriales.md"]) {
        const explorerHasFile = await page.locator(`.editor-shell__rail [data-visual-filename="${filename}"]`).count();
        expect(tabFiles.includes(filename)).toBe(explorerHasFile > 0);
      }
    }
    const schemas = await page
      .locator("script[type='application/ld+json']")
      .evaluateAll((scripts) => scripts.map((script) => script.textContent ?? ""));
    expect(schemas.some((schema) => schema.includes('"@type":"Book"') && schema.includes("El amante japonés"))).toBe(
      true,
    );
    await expect(page.locator(".share")).toBeVisible();

    const mastheadActions = await page.locator(".editor-book__facts a[rel~='nofollow']").evaluateAll((links) =>
      links.map((link) => ({
        href: link.getAttribute("href"),
        target: link.getAttribute("target"),
        rel: link.getAttribute("rel"),
      })),
    );
    expect(mastheadActions).toEqual([
      {
        href: "https://www.megustaleer.com/libro/el-amante-japones/ES0137705",
        target: "_blank",
        rel: "nofollow",
      },
      { href: "https://www.amazon.es/dp/8466333134/", target: "_blank", rel: "nofollow" },
      { href: "https://www.amazon.es/dp/B00XKDXZJ2/", target: "_blank", rel: "nofollow" },
    ]);

    await page.locator(".editor-toolbar__tab--home").click();
    await expect(page).toHaveURL(/\/es\/#home-summary-buffer$/);
    await expect(page.locator("#home-summary-buffer")).toBeVisible();
    await expect(page.locator(".editor-toolbar__tabs [aria-current]")).toHaveCount(1);
    await expect(page.locator(".editor-toolbar__tab--home")).toHaveAttribute("aria-current", "location");
    await page.locator(".editor-toolbar__tab--experience").click();
    await expect(page).toHaveURL(/\/es\/#home-experience-buffer$/);
    await expect(page.locator("#home-experience-buffer")).toBeVisible();
  });

  test("keeps first spoiler warning and final punctuation in inline flow", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/es/libros/harry-potter-y-la-orden-del-fenix-de-j-k-rowling/");

    const spoiler = page.locator(".editor-book__review .spoiler").first();
    const paragraph = spoiler.locator("xpath=..");
    await expect(paragraph).toHaveJSProperty("tagName", "P");
    const geometry = await paragraph.evaluate((element) => {
      const spoiler = element.querySelector(".spoiler");
      const warning = element.querySelector("strong");
      if (!spoiler || !warning) return null;
      const walker = document.createTreeWalker(spoiler, NodeFilter.SHOW_TEXT);
      const nodes: Text[] = [];
      while (walker.nextNode()) nodes.push(walker.currentNode as Text);
      const lastNode = nodes.at(-1);
      const afterSpoiler = spoiler.nextSibling;
      if (!nodes[0] || !lastNode || afterSpoiler?.nodeType !== Node.TEXT_NODE) return null;
      const rectFor = (node: Node, offset: number) => {
        const range = document.createRange();
        range.setStart(node, offset);
        range.setEnd(node, offset + 1);
        const rect = range.getBoundingClientRect();
        return { top: rect.top, x: rect.x, y: rect.y };
      };
      return {
        warningTop: warning.getBoundingClientRect().top,
        first: rectFor(nodes[0], 0),
        last: rectFor(lastNode, lastNode.length - 1),
        period: rectFor(afterSpoiler, (afterSpoiler.textContent ?? "").lastIndexOf(".")),
      };
    });
    expect(geometry).not.toBeNull();
    expect(Math.abs(geometry!.warningTop - geometry!.first.top)).toBeLessThan(1);
    expect(Math.abs(geometry!.last.top - geometry!.period.top)).toBeLessThan(1);

    await page.setViewportSize({ width: 320, height: 900 });
    const text = await spoiler.innerText();
    expect(text).toMatch(/no estaría quejándome/i);
    await expect(spoiler.locator("p")).toHaveCount(0);
  });

  test("reveals multiline spoiler text on hover and restores masking on mouse leave", async ({ page }, testInfo) => {
    const consoleErrors: string[] = [];
    page.on("console", (message) => {
      if (message.type() === "error") consoleErrors.push(message.text());
    });
    page.on("pageerror", (error) => consoleErrors.push(error.message));
    await page.route("**/pagefind/**", (route) =>
      route.fulfill({ status: 200, body: "", contentType: "application/javascript" }),
    );
    await page.emulateMedia({ reducedMotion: "reduce" });

    for (const theme of ["dark", "light"] as const) {
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.goto("/es/libros/harry-potter-y-la-orden-del-fenix-de-j-k-rowling/");
      await page.evaluate((value) => localStorage.setItem("theme", value), theme);
      await page.reload();

      const spoiler = page.locator(".editor-book__review .spoiler").first();
      const paragraph = spoiler.locator("xpath=..");
      const nestedText = spoiler.locator("strong");
      await paragraph.scrollIntoViewIfNeeded();
      await expect(spoiler).toHaveCSS("color", "rgba(0, 0, 0, 0)");
      await expect(spoiler).not.toHaveCSS("text-shadow", "none");
      await expect(nestedText).toHaveCSS("color", "rgba(0, 0, 0, 0)");
      await expect(nestedText).not.toHaveCSS("text-shadow", "none");
      await paragraph.screenshot({ path: testInfo.outputPath(`multiline-spoiler-${theme}-masked.png`) });
      await page.setViewportSize({ width: 320, height: 900 });
      await paragraph.screenshot({ path: testInfo.outputPath(`multiline-spoiler-${theme}-masked-320.png`) });
      await page.setViewportSize({ width: 1440, height: 900 });
      const fragment = await spoiler.evaluate((element) => {
        const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
        if (!walker.nextNode()) return null;
        const range = document.createRange();
        range.setStart(walker.currentNode, 0);
        range.setEnd(walker.currentNode, 1);
        const rect = range.getBoundingClientRect();
        return { x: rect.x, y: rect.y };
      });
      expect(fragment).not.toBeNull();
      await page.mouse.move(fragment!.x + 5, fragment!.y + 5);
      await expect.poll(() => spoiler.evaluate((element) => getComputedStyle(element).textShadow)).toBe("none");
      await expect
        .poll(() => spoiler.evaluate((element) => getComputedStyle(element).color))
        .not.toBe("rgba(0, 0, 0, 0)");
      await expect
        .poll(() => nestedText.evaluate((element) => getComputedStyle(element).color))
        .not.toBe("rgba(0, 0, 0, 0)");
      await expect.poll(() => nestedText.evaluate((element) => getComputedStyle(element).textShadow)).toBe("none");
      await paragraph.screenshot({ path: testInfo.outputPath(`multiline-spoiler-${theme}-revealed.png`) });
      await page.setViewportSize({ width: 320, height: 900 });
      await spoiler.hover();
      await expect.poll(() => spoiler.evaluate((element) => getComputedStyle(element).textShadow)).toBe("none");
      await paragraph.screenshot({ path: testInfo.outputPath(`multiline-spoiler-${theme}-revealed-320.png`) });
      await page.setViewportSize({ width: 1440, height: 900 });

      await page.mouse.move(10, 10);
      await expect.poll(() => spoiler.evaluate((element) => getComputedStyle(element).textShadow)).not.toBe("none");
      await expect.poll(() => spoiler.evaluate((element) => getComputedStyle(element).color)).toBe("rgba(0, 0, 0, 0)");
      await expect
        .poll(() => nestedText.evaluate((element) => getComputedStyle(element).color))
        .toBe("rgba(0, 0, 0, 0)");
      await expect.poll(() => nestedText.evaluate((element) => getComputedStyle(element).textShadow)).not.toBe("none");
    }

    await page.goto("/es/libros/harry-potter-y-la-orden-del-fenix-de-j-k-rowling/");
    const inlineSpoiler = page
      .locator(".editor-book__review .spoiler")
      .filter({ has: page.locator("strong") })
      .last();
    await inlineSpoiler.scrollIntoViewIfNeeded();
    const inlineStrong = inlineSpoiler.locator("strong");
    await inlineStrong.hover();
    const foreground = await page.locator(".editor-book").evaluate((element) => {
      const probe = document.createElement("span");
      probe.style.color = "var(--editor-foreground)";
      element.append(probe);
      const color = getComputedStyle(probe).color;
      probe.remove();
      return color;
    });
    await expect(inlineSpoiler).toHaveCSS("color", foreground);
    await expect(inlineStrong).toHaveCSS("color", foreground);
    await inlineSpoiler.screenshot({ path: testInfo.outputPath("inline-spoiler-revealed.png") });
    expect(consoleErrors).toEqual([]);
  });

  test("renders Kallocaína synopsis internal links and preserves its text", async ({ page }, testInfo) => {
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.goto("/es/libros/kallocaina-de-karin-boye/");

    const synopsis = page.locator(".editor-book__synopsis");
    await expect(synopsis.locator("em").first()).toHaveText("Kallocaína");
    await expect(synopsis.locator("a")).toHaveCount(2);
    await expect(synopsis.locator('a[href="/es/libros/1984-de-george-orwell"]')).toHaveText("1984, de George Orwell");
    await expect(synopsis.locator('a[href="/es/autores/george-orwell"]')).toHaveText("George Orwell");
    await expect(synopsis).not.toContainText(/\[(?:libro|autor)\b/);
    await synopsis.screenshot({ path: testInfo.outputPath("kallocaina-synopsis.png") });
  });

  test("gives every review link a consistent visible treatment in both themes", async ({ page }, testInfo) => {
    for (const theme of ["light", "dark"] as const) {
      await page.addInitScript((savedTheme) => localStorage.setItem("theme", savedTheme), theme);
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.goto("/es/libros/harry-potter-y-la-orden-del-fenix-de-j-k-rowling/");
      await expect(page.locator("html")).toHaveAttribute("data-theme", theme);

      const synopsisProse = page.locator(".editor-book__synopsis .editor-book__prose");
      await synopsisProse.evaluate((prose) => {
        const anchor = document.createElement("a");
        anchor.href = "#synopsis-scope-check";
        anchor.textContent = "Synopsis scope check";
        prose.append(anchor);
      });
      const synopsisAnchor = page.locator('.editor-book__synopsis .editor-book__prose a[href="#synopsis-scope-check"]');
      const synopsisColor = await synopsisAnchor.evaluate((anchor) => {
        const probe = document.createElement("span");
        probe.style.color = "var(--editor-accent)";
        anchor.append(probe);
        const color = getComputedStyle(probe).color;
        probe.remove();
        return { link: getComputedStyle(anchor).color, accent: color };
      });
      expect(synopsisColor.link).toBe(synopsisColor.accent);

      const reviewLinks = page.locator(".editor-book__review a[href]");
      const internalBookLinks = reviewLinks.filter({ hasText: "Harry Potter y el cáliz de fuego" });
      const externalAuthorLink = reviewLinks.filter({ hasText: "Evanna Lynch" });
      await expect(internalBookLinks.first()).toHaveAttribute(
        "href",
        "/es/libros/harry-potter-y-el-caliz-de-fuego-j-k-rowling",
      );
      await expect(externalAuthorLink).toHaveAttribute("href", "https://es.wikipedia.org/wiki/Evanna_Lynch");
      await expect(internalBookLinks.first()).toBeVisible();
      await expect(externalAuthorLink).toBeVisible();

      const review = page.locator(".editor-book__review");
      const resting = await reviewLinks.evaluateAll((links) =>
        links.map((link) => {
          const style = getComputedStyle(link);
          return {
            color: style.color,
            decoration: style.textDecorationLine,
            decorationColor: style.textDecorationColor,
          };
        }),
      );
      expect(resting.length).toBeGreaterThan(2);
      const accent = await page.locator(".editor-book").evaluate((element) => {
        const probe = document.createElement("span");
        probe.style.color = "var(--editor-accent)";
        element.append(probe);
        const color = getComputedStyle(probe).color;
        probe.remove();
        return color;
      });
      expect(new Set(resting.map(({ color }) => color)).size).toBe(1);
      expect(
        resting.every(
          ({ decoration, color, decorationColor }) => decoration.includes("underline") && decorationColor === color,
        ),
      ).toBe(true);
      expect(resting[0]?.color).toBe(accent);
      const bookFactLinks = page.locator(".editor-book__facts a[href], .editor-book__metadata a[href], .share a[href]");
      const bookFactStyles = await bookFactLinks.evaluateAll((links) =>
        links.map((link) => {
          const style = getComputedStyle(link);
          return {
            color: style.color,
            decoration: style.textDecorationLine,
            decorationColor: style.textDecorationColor,
          };
        }),
      );
      expect(bookFactStyles.length).toBeGreaterThan(0);
      expect(
        bookFactStyles.every(
          ({ color, decoration, decorationColor }) =>
            color === accent && decoration.includes("underline") && decorationColor === color,
        ),
      ).toBe(true);
      await review.screenshot({ path: testInfo.outputPath(`review-links-${theme}-rest.png`) });

      const biographyLink = page.locator(".editor-book__author a[href]").first();
      await expect(biographyLink).toBeVisible();
      const biographyStyle = await biographyLink.evaluate((link) => {
        const style = getComputedStyle(link);
        return { color: style.color, decoration: style.textDecorationLine, decorationColor: style.textDecorationColor };
      });
      expect(biographyStyle.decoration).toContain("underline");
      expect(biographyStyle.decorationColor).toBe(biographyStyle.color);
      expect(biographyStyle.color).toBe(accent);

      const firstLink = reviewLinks.first();
      await firstLink.hover();
      const expectedTint = await page.locator(".editor-book").evaluate((element) => {
        const probe = document.createElement("span");
        probe.style.backgroundColor = "var(--editor-tint)";
        element.append(probe);
        const color = getComputedStyle(probe).backgroundColor;
        probe.remove();
        return color;
      });
      await expect.poll(() => firstLink.evaluate((link) => getComputedStyle(link).backgroundColor)).toBe(expectedTint);
      await review.screenshot({ path: testInfo.outputPath(`review-links-${theme}-hover.png`) });
      await firstLink.focus();
      await page.keyboard.press("Tab");
      const focusedLink = reviewLinks.nth(1);
      await expect(focusedLink).toBeFocused();
      await expect(focusedLink).toHaveCSS("text-decoration-line", "underline");
      await expect.poll(() => focusedLink.evaluate((link) => getComputedStyle(link).outlineStyle)).not.toBe("none");
      await review.screenshot({ path: testInfo.outputPath(`review-links-${theme}-focus.png`) });

      await page.setViewportSize({ width: 320, height: 900 });
      await review.screenshot({ path: testInfo.outputPath(`review-links-${theme}-320.png`) });
    }
  });

  test("renders migrated review links with their intended labels and working destinations", async ({ page }) => {
    const cases = [
      {
        path: "/es/libros/cuentos-de-navidad-charles-dickens/",
        link: 'a[href="/es/autores/gustavo-adolfo-becquer"]',
        label: "Bécquer",
      },
      {
        path: "/es/libros/harry-potter-y-el-caliz-de-fuego-j-k-rowling/",
        link: 'a[href="/es/autores/j-k-rowling"]',
        label: "Rowling",
      },
      {
        path: "/es/libros/todo-esto-te-dare-de-dolores-redondo/",
        link: 'a[href="/es/autores/dolores-redondo"]',
        label: "Dolores Redondo",
      },
    ];

    for (const { path, link, label } of cases) {
      const response = await page.goto(path);
      expect(response?.status()).toBe(200);
      const review = page.locator(".editor-book__review");
      await expect(review.locator(link)).toContainText(label);
      await expect(review).not.toContainText(/\[(?:libro|autor)\b/);
      const destination = await review.locator(link).getAttribute("href");
      const targetResponse = await page.request.get(destination!);
      expect(targetResponse.status()).toBe(200);
      const targetPage = await page.context().newPage();
      await targetPage.goto(destination!);
      await expect(targetPage.locator("h1")).toHaveCount(1);
      await targetPage.close();
    }

    const context = await page.context().browser()!.newContext({ javaScriptEnabled: false });
    const noScriptPage = await context.newPage();
    await noScriptPage.goto("/es/libros/kallocaina-de-karin-boye/");
    await expect(noScriptPage.locator('.editor-book__synopsis a[href="/es/libros/1984-de-george-orwell"]')).toHaveText(
      "1984, de George Orwell",
    );
    await context.close();
  });

  test("reflows the masthead, author bio, and metadata at narrow phone widths", async ({ page }) => {
    for (const width of [320, 390, 480]) {
      await page.setViewportSize({ width, height: 840 });
      await page.goto(bookPath);

      const measurements = await page.evaluate(() => {
        const coverUnit = document.querySelector<HTMLElement>(".editor-book__cover-unit");
        const rating = document.querySelector<HTMLElement>(".editor-book__rating");
        const facts = document.querySelector<HTMLElement>(".editor-book__facts");
        const authorImage = document.querySelector<HTMLElement>(".editor-book__author .author-info__image");
        const authorText = document.querySelector<HTMLElement>(".editor-book__author .author-info__text");
        const metadataRow = document.querySelector<HTMLElement>(".editor-book__metadata-row");
        const label = metadataRow?.querySelector<HTMLElement>("dt");
        const value = metadataRow?.querySelector<HTMLElement>("dd");
        if (!coverUnit || !rating || !facts || !authorImage || !authorText || !label || !value) return null;
        const rect = (element: HTMLElement) => element.getBoundingClientRect();
        return {
          coverRatingGrouped: rect(rating).top >= rect(coverUnit).top && rect(rating).bottom <= rect(coverUnit).bottom,
          factsFullWidth:
            rect(facts).width >=
            document.querySelector(".editor-book__masthead-row")!.getBoundingClientRect().width * 0.75,
          authorTextBelowImage: rect(authorText).top >= rect(authorImage).bottom,
          metadataStacked: rect(value).top >= rect(label).bottom,
          metadataLabelUnbroken:
            getComputedStyle(label).overflowWrap !== "anywhere" && rect(label).width >= label.scrollWidth,
          viewportWidth: document.documentElement.scrollWidth,
          categoryHref: document
            .querySelector<HTMLAnchorElement>(".editor-book__metadata-row a[href*='/categorias/']")
            ?.getAttribute("href"),
        };
      });
      expect(measurements).not.toBeNull();
      expect(measurements!.coverRatingGrouped).toBe(true);
      expect(measurements!.factsFullWidth).toBe(true);
      expect(measurements!.authorTextBelowImage).toBe(true);
      expect(measurements!.metadataStacked).toBe(true);
      expect(measurements!.metadataLabelUnbroken).toBe(true);
      expect(measurements!.viewportWidth).toBeLessThanOrEqual(width);
      expect(measurements!.categoryHref).toBe("/es/categorias/libros");
      await expect(page.locator(".editor-book__facts a[rel~='nofollow']").first()).toHaveAttribute("href", /https:/);
    }

    await page.setViewportSize({ width: 1440, height: 840 });
    await page.goto(bookPath);
    const desktop = await page
      .locator(".editor-book__metadata-row")
      .first()
      .evaluate((row) => {
        const label = row.querySelector("dt")!.getBoundingClientRect();
        const value = row.querySelector("dd")!.getBoundingClientRect();
        return value.left > label.right;
      });
    expect(desktop).toBe(true);
  });

  test("stacks the date and full-width facts below the cover at 320px", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 800 });
    await page.goto(bookPath);
    const mastheadGeometry = await page.locator(".editor-book__masthead").evaluate((masthead) => {
      const title = masthead.querySelector("h1");
      const cover = masthead.querySelector(".editor-book__cover-unit");
      const date = masthead.querySelector(".editor-book__date");
      const facts = masthead.querySelector(".editor-book__facts");
      if (!title || !cover || !date || !facts) return null;
      const titleRect = title.getBoundingClientRect();
      const coverRect = cover.getBoundingClientRect();
      const dateRect = date.getBoundingClientRect();
      const factsRect = facts.getBoundingClientRect();
      return {
        titleBeforeRow: titleRect.bottom <= Math.min(coverRect.top, dateRect.top),
        coverLeftOfFacts: coverRect.right <= factsRect.left,
        dateInFactsColumn: dateRect.left >= factsRect.left,
        dateNextElementSiblingIsFacts: date.nextElementSibling === facts,
        dateFactsGap: factsRect.top - dateRect.bottom,
        dateSharesRowWithCover: dateRect.top < coverRect.bottom && dateRect.bottom > coverRect.top,
      };
    });
    expect(mastheadGeometry).not.toBeNull();
    expect(mastheadGeometry).toMatchObject({
      titleBeforeRow: true,
      coverLeftOfFacts: false,
      dateInFactsColumn: true,
      dateNextElementSiblingIsFacts: true,
      dateSharesRowWithCover: false,
    });
    expect(mastheadGeometry!.dateFactsGap).toBeCloseTo(8, 0);
  });

  test("renders each existing book fact as a related row beside the cover", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 800 });
    await page.goto("/es/libros/harry-potter-y-la-orden-del-fenix-de-j-k-rowling/");

    const facts = page.locator(".editor-book__facts");
    await expect(facts).toHaveCSS("flex-direction", "column");
    await expect(facts.locator(":scope > *")).toHaveCount(5);
    await expect(facts.locator(":scope > *").nth(0)).toContainText("896 páginas");
    await expect(facts.locator(":scope > *").nth(1)).toHaveText("2003");
    await expect(facts.locator(":scope > *").nth(2)).toContainText("ISBN: 9788478887422");
    await expect(facts.locator(":scope > *").nth(3)).toContainText("Salamandra");
    await expect(facts.locator(":scope > *").nth(3).locator("a").first()).toHaveAttribute("href", /salamandra/);
    await expect(facts.locator(":scope > *").nth(4)).toContainText("Físico · Digital");
    await expect(facts.locator(":scope > *").nth(4).locator("a")).toHaveCount(2);
    await expect(page.locator(".editor-book__date")).toBeVisible();
    await expect(page.locator(".editor-book__rating")).toBeVisible();
    const ratingIsCentered = await page.locator(".editor-book__cover-unit").evaluate((coverUnit) => {
      const cover = coverUnit.querySelector(".editor-book__cover-frame");
      const rating = coverUnit.querySelector(".editor-book__rating");
      if (!cover || !rating) return false;
      const coverRect = cover.getBoundingClientRect();
      const ratingRect = rating.getBoundingClientRect();
      return Math.abs(coverRect.left + coverRect.width / 2 - (ratingRect.left + ratingRect.width / 2)) < 1;
    });
    expect(ratingIsCentered).toBe(true);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  });

  test("aligns Colabora prose and matches the shared review heading marker", async ({ page }, testInfo) => {
    for (const width of [320, 1440]) {
      for (const theme of ["dark", "light"] as const) {
        await page.addInitScript((savedTheme) => localStorage.setItem("theme", savedTheme), theme);
        await page.setViewportSize({ width, height: 900 });
        await page.goto("/es/libros/harry-potter-y-la-orden-del-fenix-de-j-k-rowling/");
        await expect(page.locator("html")).toHaveAttribute("data-theme", theme);

        const share = page.locator(".share");
        const shareTitle = share.locator("h2");
        const shareProse = share.locator(".share__body");
        const alignment = await share.evaluate((section) => {
          const title = section.querySelector("h2");
          const prose = section.querySelector(".share__body");
          if (!title || !prose) return null;
          return {
            titleLeft: title.getBoundingClientRect().left,
            proseLeft: prose.getBoundingClientRect().left,
            prosePaddingLeft: getComputedStyle(prose).paddingLeft,
          };
        });
        expect(alignment).not.toBeNull();
        expect(alignment!.proseLeft).toBeCloseTo(alignment!.titleLeft, 0);
        expect(alignment!.prosePaddingLeft).toBe("0px");
        await expect(shareTitle).toBeVisible();
        await expect(shareProse).toBeVisible();

        const heading = page.locator(".editor-book__review .editor-book__prose h3").first();
        const markerStyles = await heading.evaluate((element) => {
          const marker = getComputedStyle(element, "::before");
          const referenceHeading = document.querySelector(".editor-book__section h2");
          if (!referenceHeading) return null;
          const reference = getComputedStyle(referenceHeading, "::before");
          return {
            content: marker.content,
            color: marker.color,
            fontFamily: marker.fontFamily,
            fontSize: marker.fontSize,
            fontWeight: marker.fontWeight,
            lineHeight: marker.lineHeight,
            verticalAlign: marker.verticalAlign,
            referenceColor: reference.color,
            referenceFontFamily: reference.fontFamily,
            referenceFontSize: reference.fontSize,
            referenceFontWeight: reference.fontWeight,
            referenceLineHeight: reference.lineHeight,
            referenceVerticalAlign: reference.verticalAlign,
          };
        });
        expect(markerStyles).not.toBeNull();
        expect(markerStyles!.content).toBe('"### " / ""');
        expect(markerStyles!.color).toBe(markerStyles!.referenceColor);
        expect(markerStyles!.fontFamily).toBe(markerStyles!.referenceFontFamily);
        expect(markerStyles!.fontSize).toBe(markerStyles!.referenceFontSize);
        expect(markerStyles!.fontWeight).toBe(markerStyles!.referenceFontWeight);
        expect(markerStyles!.lineHeight).toBe(markerStyles!.referenceLineHeight);
        expect(markerStyles!.verticalAlign).toBe(markerStyles!.referenceVerticalAlign);
        console.log(
          `${width}px ${theme}: Colabora title/prose left ${alignment!.titleLeft.toFixed(2)}/${alignment!.proseLeft.toFixed(2)}px; marker ${JSON.stringify(markerStyles)}`,
        );
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
        await share.screenshot({ path: testInfo.outputPath(`colabora-${width}-${theme}.png`) });
        await heading.screenshot({ path: testInfo.outputPath(`review-marker-${width}-${theme}.png`) });
      }
    }
  });

  test("matches Colabora prose width to the 84ch book prose at desktop and mobile sizes", async ({
    page,
  }, testInfo) => {
    await page.goto(bookPath);

    for (const width of [1440, 1920, 320, 390]) {
      await page.setViewportSize({ width, height: 900 });
      const widths = await page.evaluate(() => {
        const prose = document.querySelector<HTMLElement>(".editor-book__prose");
        const share = document.querySelector<HTMLElement>(".share .share__body");
        if (!prose || !share) return null;
        const measure84ch = (element: HTMLElement) => {
          const style = getComputedStyle(element);
          const probe = document.createElement("span");
          Object.assign(probe.style, {
            position: "absolute",
            visibility: "hidden",
            inlineSize: "84ch",
            fontFamily: style.fontFamily,
            fontSize: style.fontSize,
            fontWeight: style.fontWeight,
            fontStyle: style.fontStyle,
            letterSpacing: style.letterSpacing,
          });
          document.body.append(probe);
          const size = probe.getBoundingClientRect().width;
          probe.remove();
          return size;
        };
        return {
          proseMax: parseFloat(getComputedStyle(prose).maxInlineSize),
          shareMax: parseFloat(getComputedStyle(share.parentElement!).maxInlineSize),
          prose84ch: measure84ch(prose),
          share84ch: measure84ch(share),
          proseWidth: prose.getBoundingClientRect().width,
          shareWidth: share.getBoundingClientRect().width,
          rootWidth: document.documentElement.scrollWidth,
        };
      });
      expect(widths).not.toBeNull();
      expect(widths!.proseMax).toBeCloseTo(widths!.prose84ch, 0);
      expect(widths!.shareMax).toBeCloseTo(widths!.share84ch, 0);
      expect(widths!.shareWidth).toBeCloseTo(widths!.proseWidth, 0);
      expect(widths!.rootWidth).toBeLessThanOrEqual(width);
      console.log(`${width}px Colabora/prose width: ${JSON.stringify(widths)}`);
      await page.locator(".share").screenshot({ path: testInfo.outputPath(`colabora-width-${width}.png`) });
    }
  });

  test("uses the measured 84ch prose width and styles real review subheadings", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/es/libros/harry-potter-y-la-orden-del-fenix-de-j-k-rowling/");
    // The 84ch max-width resolves against the loaded font, so wait for it before measuring.
    await page.evaluate(() => document.fonts.ready);

    const prose = page.locator(".editor-book__review .editor-book__prose");
    const heading = prose.locator("h3").first();
    await expect(heading).toHaveText("Personajes");
    await expect(heading).toHaveAccessibleName("Personajes");
    await expect(heading).toHaveCSS("font-size", "16px");
    await expect(heading).toHaveCSS("font-weight", "400");
    await expect(heading).toHaveCSS("color", "rgb(255, 255, 255)");
    await expect(heading).toHaveCSS("margin-top", "20px");
    // Resolve the contract at runtime: the prose max-inline-size must equal 84ch in the
    // article's own font context, whatever font this environment actually loads.
    const proseMeasure = await prose.evaluate((element) => {
      const style = getComputedStyle(element);
      const probe = document.createElement("span");
      Object.assign(probe.style, {
        position: "absolute",
        visibility: "hidden",
        inlineSize: "84ch",
        fontFamily: style.fontFamily,
        fontSize: style.fontSize,
        fontWeight: style.fontWeight,
        fontStyle: style.fontStyle,
        letterSpacing: style.letterSpacing,
      });
      document.body.append(probe);
      const measured84ch = probe.getBoundingClientRect().width;
      probe.remove();
      return { maxWidth: parseFloat(style.maxWidth), measured84ch };
    });
    // 1px tolerance absorbs sub-pixel ch resolution and box rounding; a wrong measure
    // (72ch instead of 84ch) is tens of pixels away, far outside it.
    expect(Math.abs(proseMeasure.maxWidth - proseMeasure.measured84ch)).toBeLessThanOrEqual(1);
    await expect(heading).toHaveAccessibleName("Personajes");
    const reviewMarker = await heading.evaluate((element) => getComputedStyle(element, "::before"));
    const referenceMarker = await page
      .locator(".editor-book__synopsis h2")
      .evaluate((element) => getComputedStyle(element, "::before"));
    expect(reviewMarker.content).toBe('"### " / ""');
    expect(reviewMarker.color).toBe(referenceMarker.color);
    expect(reviewMarker.fontFamily).toBe(referenceMarker.fontFamily);
    expect(reviewMarker.fontSize).toBe(referenceMarker.fontSize);
    expect(reviewMarker.fontWeight).toBe(referenceMarker.fontWeight);
    expect(reviewMarker.lineHeight).toBe(referenceMarker.lineHeight);
    expect(reviewMarker.verticalAlign).toBe(referenceMarker.verticalAlign);
    expect(reviewMarker.maskImage).toBe("none");

    await prose.evaluate((element) => {
      const subheading = document.createElement("h4");
      subheading.textContent = "Nested section";
      element.append(subheading);
    });
    const h4 = prose.locator("h4");
    await expect(h4).toHaveAccessibleName("Nested section");
    await expect(h4).toHaveCSS("font-size", "16px");
    const h4Marker = await h4.evaluate((element) => getComputedStyle(element, "::before"));
    expect(h4Marker.content).toBe('"#### " / ""');
    expect(h4Marker.color).toBe(referenceMarker.color);
    expect(h4Marker.fontFamily).toBe(referenceMarker.fontFamily);
    expect(h4Marker.fontSize).toBe(referenceMarker.fontSize);
    expect(h4Marker.fontWeight).toBe(referenceMarker.fontWeight);
    expect(h4Marker.lineHeight).toBe(referenceMarker.lineHeight);
    expect(h4Marker.verticalAlign).toBe(referenceMarker.verticalAlign);
    expect(h4Marker.maskImage).toBe("none");
    expect(await page.locator(".editor-book__synopsis h3").count()).toBe(0);
    expect(await page.locator(".editor-book__author h3").count()).toBe(0);
  });

  test("keeps the editor book reading buffer usable at 320px in both themes", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 800 });
    await page.goto(bookPath);
    await page.evaluate(() => localStorage.setItem("theme", "light"));
    await page.reload();
    await expect(page.locator(".editor-shell__buffer")).toBeVisible();
    await expect(page.locator(".editor-book__rating")).toBeVisible();
    await expect(page.locator(".editor-book__rating .rating__icon")).toHaveCount(5);
    await expect(page.locator(".editor-book__author img")).toBeVisible();
    await expect(page.locator(".share")).toBeVisible();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  });

  test("renders real favorites as five red hearts", async ({ page }) => {
    await page.goto("/es/libros/la-sombra-del-viento-de-carlos-ruiz-zafon/");
    const rating = page.locator(".editor-book__rating");
    await expect(rating).toHaveAttribute("data-favorite", "true");
    await expect(rating.locator(".rating__icon")).toHaveCount(5);
    await expect(rating.locator(".rating__icon--filled")).toHaveCount(5);
    await expect(rating.locator(".rating__icon--filled").first()).toHaveCSS("color", "rgb(239, 68, 68)");
  });

  test("capitalizes the Libros category label without changing its route or book metadata", async ({
    page,
  }, testInfo) => {
    await page.goto("/es/categorias/libros/");
    await expect(page).toHaveURL(/\/es\/categorias\/libros\/$/);
    await expect(page.locator("h1").first()).toHaveText("Libros");
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", /\/es\/categorias\/libros\/$/);
    await page
      .locator("h1")
      .first()
      .screenshot({ path: testInfo.outputPath("libros-category-label.png") });

    await page.goto(bookPath);
    await expect(page.locator(".editor-book__metadata-row").filter({ hasText: "Categoría" })).toContainText("Libros");
    await expect(page.locator("link[rel='canonical']")).toHaveAttribute("href", /el-amante-japones-de-isabel-allende/);
    await expect(page.locator("h1")).toContainText("El amante japonés");
  });

  test("uses the BookLink fallback for the Baztán trilogy without linking its text", async ({ page }) => {
    await page.goto("/es/libros/todo-esto-te-dare-de-dolores-redondo/");

    const paragraph = page.locator(".editor-book__review .editor-book__prose p").filter({
      hasText: "iba con la idea de adentrarme en la",
    });
    await expect(paragraph).toContainText("Trilogía del Baztán");
    expect(await paragraph.innerHTML()).not.toMatch(/\[coleccion\s+name\b/i);
    const fallback = paragraph.locator("em").filter({ hasText: "Trilogía del Baztán" });
    await expect(fallback).toHaveCount(1);
    await expect(fallback).toHaveText("Trilogía del Baztán");
    await expect(fallback.locator("xpath=ancestor::a")).toHaveCount(0);
    const bookLink = paragraph.locator("a").filter({ hasText: "La isla de Alice" });
    const authorLink = paragraph.locator("a").filter({ hasText: "Daniel Sánchez Arévalo" });
    await expect(bookLink).toHaveCount(1);
    await expect(bookLink).toHaveAttribute("href", "/es/libros/la-isla-de-alice-daniel-sanchez-arevalo");
    await expect(authorLink).toHaveCount(1);
    await expect(authorLink).toHaveAttribute("href", "/es/autores/daniel-sanchez-arevalo");
  });

  test("matches author headings and closing rule to the reading sections", async ({ page }, testInfo) => {
    const cases = [
      { path: bookPath, label: "La autora" },
      { path: "/es/libros/1984-de-george-orwell/", label: "El autor" },
    ];

    for (const { path, label } of cases) {
      for (const width of [320, 1440]) {
        for (const theme of ["light", "dark"] as const) {
          await page.addInitScript((savedTheme) => localStorage.setItem("theme", savedTheme), theme);
          await page.setViewportSize({ width, height: 900 });
          const errors: string[] = [];
          page.on("pageerror", (error) => errors.push(error.message));
          await page.goto(path);
          await expect(page.locator("html")).toHaveAttribute("data-theme", theme);

          const author = page.locator(".editor-book__author");
          const heading = author.locator("h2");
          const _reference = page.locator(".editor-book__synopsis h2");
          await expect(heading).toHaveText(label);
          await author.screenshot({ path: testInfo.outputPath(`author-${label}-${width}-${theme}.png`) });
          const measured = await page.evaluate(() => {
            const authorSection = document.querySelector<HTMLElement>(".editor-book__author");
            const authorHeading = authorSection?.querySelector("h2");
            const synopsisHeading = document.querySelector(".editor-book__synopsis h2");
            const review = document.querySelector<HTMLElement>(".editor-book__review");
            const bio = authorSection?.querySelector<HTMLElement>(".author-info");
            if (!authorSection || !authorHeading || !synopsisHeading || !review || !bio) return null;
            const authorStyle = getComputedStyle(authorHeading);
            const synopsisStyle = getComputedStyle(synopsisHeading);
            const authorMarker = getComputedStyle(authorHeading, "::before");
            const synopsisMarker = getComputedStyle(synopsisHeading, "::before");
            const sectionStyle = getComputedStyle(authorSection);
            const authorRect = authorSection.getBoundingClientRect();
            const bioRect = bio.getBoundingClientRect();
            const reviewRect = review.getBoundingClientRect();
            return {
              heading: {
                color: authorStyle.color,
                fontFamily: authorStyle.fontFamily,
                fontSize: authorStyle.fontSize,
                fontWeight: authorStyle.fontWeight,
                lineHeight: authorStyle.lineHeight,
                markerContent: authorMarker.content,
                markerColor: authorMarker.color,
                markerFontSize: authorMarker.fontSize,
              },
              reference: {
                color: synopsisStyle.color,
                fontFamily: synopsisStyle.fontFamily,
                fontSize: synopsisStyle.fontSize,
                fontWeight: synopsisStyle.fontWeight,
                lineHeight: synopsisStyle.lineHeight,
                markerContent: synopsisMarker.content,
                markerColor: synopsisMarker.color,
                markerFontSize: synopsisMarker.fontSize,
              },
              borderBottomWidth: sectionStyle.borderBottomWidth,
              borderBottomStyle: sectionStyle.borderBottomStyle,
              borderBottomColor: sectionStyle.borderBottomColor,
              borderTopColor: sectionStyle.borderTopColor,
              borderBottomY: authorRect.bottom - parseFloat(sectionStyle.borderBottomWidth) / 2,
              bioBottom: bioRect.bottom,
              reviewTop: reviewRect.top,
              authorLeft: authorRect.left,
              authorRight: authorRect.right,
              contentLeft: document.querySelector(".editor-book__content")!.getBoundingClientRect().left,
              contentRight: document.querySelector(".editor-book__content")!.getBoundingClientRect().right,
              borderTopWidth: sectionStyle.borderTopWidth,
            };
          });
          expect(measured).not.toBeNull();
          expect(measured!.heading).toEqual(measured!.reference);
          expect(measured!.heading.markerContent).toBe('"## "');
          expect(measured!.borderBottomWidth).toBe("1px");
          expect(measured!.borderBottomStyle).toBe("solid");
          expect(measured!.borderBottomColor).toBe(measured!.borderTopColor);
          expect(measured!.borderBottomY).toBeGreaterThan(measured!.bioBottom);
          expect(measured!.reviewTop).toBeGreaterThan(measured!.borderBottomY);
          expect(measured!.authorLeft).toBeCloseTo(measured!.contentLeft, 0);
          expect(measured!.authorRight).toBeCloseTo(measured!.contentRight, 0);
          expect(measured!.borderTopWidth).toBe("1px");
          expect(errors).toEqual([]);
          console.log(`${path} ${width}px ${theme}: ${JSON.stringify(measured)}`);
        }
      }
    }
  });

  test("aligns separators, text column and Colabora on one measure in every detail type", async ({ page }) => {
    const details = [
      {
        path: "/es/libros/harry-potter-y-la-orden-del-fenix-de-j-k-rowling/",
        column: ".editor-book__prose",
        separators: [".editor-book__masthead", ".editor-book__author", ".editor-book__metadata", ".share"],
      },
      {
        path: "/es/publicaciones/libros-leidos-durante-2017/",
        column: ".editor-publication-article__body",
        separators: [".editor-publication-masthead__date-row", ".editor-publication-article__categories", ".share"],
      },
      {
        path: "/es/tutoriales/alias-utiles-oh-my-zsh-git/",
        column: ".editor-tutorial-reading__body",
        separators: [".editor-tutorial-masthead__metadata", ".editor-book__metadata", ".share"],
      },
    ];

    for (const detail of details) {
      await page.setViewportSize({ width: 1280, height: 900 });
      await page.goto(detail.path);
      await page.evaluate(() => document.fonts.ready);

      // The page title carries the Heading atom marker, hidden from
      // assistive tech and from the search index.
      const marker = page.locator("h1 .heading__marker");
      await expect(marker).toHaveText("#");
      await expect(marker).toHaveAttribute("aria-hidden", "true");
      await expect(marker).toHaveAttribute("data-pagefind-ignore", "");
      await expect(page.locator(".share h2")).toHaveText(/## Colabora/);

      const widths = await page.evaluate(
        ({ column, separators }) => {
          const widthOf = (selector: string) =>
            document.querySelector<HTMLElement>(selector)?.getBoundingClientRect().width ?? null;
          return { column: widthOf(column), separators: separators.map(widthOf) };
        },
        { column: detail.column, separators: detail.separators },
      );
      expect(widths.column, detail.path).not.toBeNull();
      for (const separatorWidth of widths.separators) {
        expect(separatorWidth, detail.path).toBeCloseTo(widths.column!, 0);
      }
    }
  });

  test("keeps the book route and landmark usable without JavaScript", async ({ browser }) => {
    const context = await browser.newContext({ javaScriptEnabled: false });
    const page = await context.newPage();
    await page.goto(bookPath);
    await expect(page.locator("main[data-pagefind-body]")).toHaveCount(1);
    await expect(page.locator("h1")).toContainText("El amante japonés");
    await expect(page.getByRole("link", { name: /Libros/ }).first()).toHaveAttribute("href", /libros/);
    await context.close();
  });
});
