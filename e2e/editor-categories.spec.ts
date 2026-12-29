import { expect, test } from "./fixtures";

const captures = process.env.CAPTURE_DIR;

const locales = [
  {
    route: "/es/categorias/",
    language: "es",
    categories: [
      ["DevOps", 3],
      ["Docker", 16],
      ["Git", 40],
      ["GNU/Linux", 1],
      ["Historia", 2],
      ["HTML", 1],
      ["IA", 12],
      ["Libros", 153],
      ["macOS", 1],
      ["Node.js", 14],
      ["Programación", 24],
      ["Reseñas", 143],
      ["SQL", 2],
      ["Vim", 8],
      ["Windows", 2],
    ],
    detail: "/es/categorias/programacion/",
    category: "Programación",
    initials: ["D", "G", "H", "I", "L", "M", "N", "P", "R", "S", "V", "W"],
    slices: [
      [10, "Bucles for y range() en Python: itera sin gestionar contadores", "Variables y tipos de datos en Python"],
      [
        4,
        "REPL de Python: Tu entorno interactivo para experimentar",
        "Presentación del curso Aprende a programar desde cero con Python",
      ],
    ],
  },
  {
    route: "/en/categories/",
    language: "en",
    categories: [
      ["AI", 11],
      ["DevOps", 3],
      ["Docker", 16],
      ["Git", 40],
      ["GNU/Linux", 1],
      ["History", 2],
      ["HTML", 1],
      ["macOS", 1],
      ["Node.js", 14],
      ["Programming", 23],
      ["SQL", 2],
      ["Vim", 8],
      ["Windows", 2],
    ],
    detail: "/en/categories/programming/",
    category: "Programming",
    initials: ["A", "D", "G", "H", "M", "N", "P", "S", "V", "W"],
    slices: [
      [10, "while loops in Python: repetition with a condition", "Python REPL: Your Interactive Python Playground"],
      [3, "Setting Up Python Environment", "Presentation of the course Learn to code from scratch with Python"],
    ],
  },
] as const;

for (const locale of locales) {
  test(`${locale.language} category index groups every real category and preserves counts and destinations`, async ({
    page,
  }) => {
    await page.addInitScript(() => localStorage.setItem("theme", "dark"));
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.goto(locale.route);

    const shell = page.locator(".editor-shell");
    await expect(shell).toHaveAttribute("data-editor-route", "categories");
    await expect(page.locator(".editor-shell__rail .editor-explorer__file[aria-current=page]")).toHaveAttribute(
      "data-visual-filename",
      locale.language === "es" ? "categorias.md" : "categories.md",
    );
    const index = page.locator("[data-editor-categories-index]");
    await expect(index.locator("h1")).toHaveCount(1);
    await expect(index.locator("h1")).toHaveAccessibleName(locale.language === "es" ? "Categorías" : "Categories");
    await expect(index.locator("h1 [aria-hidden=true]")).toHaveCount(1);
    await expect(index.locator(".editor-categories-index__intro")).toHaveAttribute("data-pagefind-ignore", "");
    await expect(index.locator(".editor-categories-index__intro")).toHaveText(
      locale.language === "es"
        ? "Explora las publicaciones, tutoriales y reseñas del sitio por tema."
        : "Explore the site's articles, tutorials, and book reviews by topic.",
    );
    await expect(index.locator(".editor-categories-index__directory > h2")).toHaveCount(0);
    const items = index.locator(".taxonomy-row");
    await expect(items).toHaveCount(locale.categories.length);
    expect(await items.locator("a").allTextContents()).toEqual(locale.categories.map(([name]) => name));
    expect(await index.locator(".taxonomy-list-grouped__section-header").allTextContents()).toEqual([
      ...locale.initials,
    ]);

    for (const [position, item] of (await items.all()).entries()) {
      const [name, count] = locale.categories[position];
      const countNoun =
        count === 1
          ? locale.language === "es"
            ? "publicación"
            : "post"
          : locale.language === "es"
            ? "publicaciones"
            : "posts";
      await expect(item.locator("a")).toHaveAttribute("href", /^\/(?:es\/categorias|en\/categories)\/[^/]+$/);
      await expect(item.locator("a")).toHaveText(name);
      await expect(item.locator(".taxonomy-row__count")).toHaveText(`(${count} ${countNoun})`);
      expect(
        (await page.request.get(new URL(await item.locator("a").getAttribute("href")!, page.url()).href)).status(),
      ).toBe(200);
    }

    await expect(index.getByRole("link", { name: locale.category, exact: true })).toHaveAttribute(
      "href",
      locale.detail.replace(/\/$/, ""),
    );
    await expect(index.locator("[data-pagefind-ignore='all']")).toHaveCount(1);
    await expect(page.locator("main.editor-shell__buffer")).toHaveAttribute("data-pagefind-body");
    const indexTitle =
      locale.language === "es"
        ? "Categorías - Francisco Javier Palacios Pérez"
        : "Categories - Francisco Javier Palacios Pérez";
    expect(await page.locator("title").textContent()).toBe(indexTitle);
    await expect(page.locator('meta[name="description"]')).toHaveAttribute(
      "content",
      locale.language === "es" ? "Todas las categorías" : "All categories",
    );
    await expect(page.locator('meta[property="og:title"]')).toHaveAttribute("content", indexTitle);
    await expect(page.locator("link[rel=canonical]")).toHaveAttribute(
      "href",
      new RegExp(locale.route.replace(/\/$/, "\\/?$")),
    );
    await expect(page.locator("link[rel=alternate][hreflang]")).toHaveCount(2);
    await expect(page.locator(".editor-toolbar__tabs [aria-current=page]")).toHaveCount(1);
    expect(await page.locator("html").evaluate((html) => html.scrollWidth)).toBeLessThanOrEqual(1440);
    if (captures)
      await page.screenshot({ path: `${captures}/${locale.language}-categories-index-1440-dark.png`, fullPage: true });

    await page.locator("#theme-toggle").click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    if (captures)
      await page.screenshot({ path: `${captures}/${locale.language}-categories-index-1440-light.png`, fullPage: true });
    await page.setViewportSize({ width: 320, height: 844 });
    expect(await page.locator("html").evaluate((html) => html.scrollWidth)).toBeLessThanOrEqual(320);
    if (captures)
      await page.screenshot({ path: `${captures}/${locale.language}-categories-index-320-light.png`, fullPage: true });
    await page.locator("#theme-toggle").click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    if (captures)
      await page.screenshot({ path: `${captures}/${locale.language}-categories-index-320-dark.png`, fullPage: true });
  });

  test(`${locale.language} Categories frames and link interactions match Courses`, async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem("theme", "dark"));
    const courseIndex = locale.language === "es" ? "/es/cursos/" : "/en/courses/";
    for (const width of [1440, 320]) {
      await page.setViewportSize({ width, height: 1000 });
      for (const theme of ["dark", "light"] as const) {
        await page.goto(courseIndex);
        if (theme === "light") await page.locator("#theme-toggle").click();
        const courseFrame = page.locator("[data-editor-courses-catalog]");
        const courseGeometry = await courseFrame.evaluate((element) => {
          const box = element.getBoundingClientRect();
          const heading = element.querySelector("h1")!.getBoundingClientRect();
          const breadcrumb = element.querySelector("nav")!.getBoundingClientRect();
          return {
            x: box.x,
            width: box.width,
            breadcrumbY: breadcrumb.y,
            headingGap: heading.y - breadcrumb.bottom,
          };
        });
        const courseHeading = page.locator("[data-editor-courses-catalog] h1");
        const courseHeadingStyle = await courseHeading.evaluate((element) => {
          const style = getComputedStyle(element);
          return { fontSize: style.fontSize, lineHeight: style.lineHeight, fontWeight: style.fontWeight };
        });
        const courseLink = page.locator("[data-course-group] h2 a").first();
        const readLinkStyle = async (element: import("@playwright/test").Locator) =>
          element.evaluate((node) => {
            const style = getComputedStyle(node);
            return {
              color: style.color,
              fontFamily: style.fontFamily,
              textDecorationLine: style.textDecorationLine,
              textDecorationColor: style.textDecorationColor,
              textUnderlineOffset: style.textUnderlineOffset,
              fontWeight: style.fontWeight,
            };
          });
        const focusByKeyboard = async (target: import("@playwright/test").Locator) => {
          await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
          let reached = false;
          for (let tab = 0; tab < 60; tab += 1) {
            await page.keyboard.press("Tab");
            if (await target.evaluate((element) => element === document.activeElement)) {
              reached = true;
              break;
            }
          }
          expect(reached).toBe(true);
          await page.waitForTimeout(500);
          return target.evaluate((element) => {
            const row = element.closest(".taxonomy-row, .publication-row") ?? element;
            const style = getComputedStyle(row);
            const tokenProbe = document.createElement("span");
            tokenProbe.style.color = "var(--editor-focus)";
            element.append(tokenProbe);
            const tokenColor = getComputedStyle(tokenProbe).color;
            tokenProbe.remove();
            return {
              focusVisible: element.matches(":focus-visible"),
              outlineWidth: style.outlineWidth,
              outlineStyle: style.outlineStyle,
              outlineColorMatchesToken: style.outlineColor === tokenColor,
              outlineOffset: style.outlineOffset,
            };
          });
        };
        const courseBreadcrumb = page.locator("[data-editor-courses-catalog] .breadcrumbs");
        const readBreadcrumbLinkStyle = (element: import("@playwright/test").Locator) =>
          element.evaluate((node) => {
            const style = getComputedStyle(node);
            return {
              color: style.color,
              fontFamily: style.fontFamily,
              textDecorationLine: style.textDecorationLine,
              textDecorationColor: style.textDecorationColor,
              textUnderlineOffset: style.textUnderlineOffset,
              fontSize: style.fontSize,
              fontWeight: style.fontWeight,
            };
          });
        const readBreadcrumbStyle = (element: import("@playwright/test").Locator) =>
          element.evaluate((node) => {
            const style = getComputedStyle(node);
            return {
              fontFamily: style.fontFamily,
              fontSize: style.fontSize,
              lineHeight: style.lineHeight,
              gap: style.gap,
              alignItems: style.alignItems,
              color: style.color,
            };
          });
        const courseBreadcrumbStyle = await readBreadcrumbStyle(courseBreadcrumb);
        const courseBreadcrumbLink = courseBreadcrumb.locator("a").first();
        const courseBreadcrumbLinkRest = await readBreadcrumbLinkStyle(courseBreadcrumbLink);
        await courseBreadcrumbLink.hover();
        await page.waitForTimeout(500);
        const courseBreadcrumbLinkHover = await readBreadcrumbLinkStyle(courseBreadcrumbLink);
        const courseGroupLinkStyle = await readLinkStyle(courseLink);
        await courseLink.hover();
        await page.waitForTimeout(500);
        const courseGroupHoveredStyle = await readLinkStyle(courseLink);
        const courseLessonLink = page.locator(".course-lesson-row a").first();
        const courseLessonLinkStyle = await readLinkStyle(courseLessonLink);
        await courseLessonLink.hover();
        await page.waitForTimeout(500);
        const courseLessonHoveredStyle = await readLinkStyle(courseLessonLink);

        for (const categoryRoute of [locale.route, locale.detail]) {
          await page.goto(categoryRoute);
          if (theme === "light") await page.locator("#theme-toggle").click();
          const frame = page.locator(
            categoryRoute === locale.route ? "[data-editor-categories-index]" : "[data-editor-category-detail]",
          );
          const geometry = await frame.evaluate((element) => {
            const box = element.getBoundingClientRect();
            const heading = element.querySelector("h1")!.getBoundingClientRect();
            const breadcrumb = element.querySelector("nav")!.getBoundingClientRect();
            return {
              x: box.x,
              width: box.width,
              breadcrumbY: breadcrumb.y,
              headingGap: heading.y - breadcrumb.bottom,
            };
          });
          expect(geometry, `${categoryRoute} at ${width}px in ${theme}`).toEqual(courseGeometry);
          const categoryBreadcrumb = frame.locator("nav.breadcrumbs");
          expect(await readBreadcrumbStyle(categoryBreadcrumb)).toEqual(courseBreadcrumbStyle);
          const categoryBreadcrumbLink = categoryBreadcrumb.locator("a").first();
          expect(await readBreadcrumbLinkStyle(categoryBreadcrumbLink)).toEqual(courseBreadcrumbLinkRest);
          await categoryBreadcrumbLink.hover();
          await page.waitForTimeout(500);
          expect(await readBreadcrumbLinkStyle(categoryBreadcrumbLink)).toEqual(courseBreadcrumbLinkHover);
          const headingStyle = await frame.locator("h1").evaluate((element) => {
            const style = getComputedStyle(element);
            return { fontSize: style.fontSize, lineHeight: style.lineHeight, fontWeight: style.fontWeight };
          });
          expect(headingStyle).toEqual(courseHeadingStyle);

          const categoryLink = frame
            .locator(categoryRoute === locale.route ? ".taxonomy-row__name" : ".publication-row__title-link")
            .first();
          // Directory names match the course group titles at rest.
          // Feed-row titles match the lesson titles in scale and
          // hover, but are plain at rest: the row surface is their
          // link affordance, so the underline is the hover answer.
          expect(await readLinkStyle(categoryLink)).toEqual(
            categoryRoute === locale.route
              ? courseGroupLinkStyle
              : {
                  ...courseLessonLinkStyle,
                  textDecorationLine: "none",
                  textDecorationColor: courseLessonLinkStyle.color,
                },
          );
          await categoryLink.hover();
          await page.waitForTimeout(500);
          expect(await readLinkStyle(categoryLink)).toEqual(
            categoryRoute === locale.route ? courseGroupHoveredStyle : courseLessonHoveredStyle,
          );
          const categoryFocus = await focusByKeyboard(categoryLink);
          expect(categoryFocus, `${categoryRoute} at ${width}px in ${theme}`).toEqual({
            focusVisible: true,
            outlineWidth: "2px",
            outlineStyle: "solid",
            outlineColorMatchesToken: true,
            outlineOffset: "-2px",
          });
          await expect(categoryLink).toBeFocused();
        }
      }
    }
  });

  test(`${locale.language} captures Categories and Courses at matched viewports and themes`, async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem("theme", "dark"));
    for (const width of [1440, 320]) {
      await page.setViewportSize({ width, height: 1000 });
      for (const theme of ["dark", "light"] as const) {
        for (const [view, route] of [
          ["index", locale.route],
          ["detail", locale.detail],
        ] as const) {
          await page.goto(route);
          if (theme === "light") await page.locator("#theme-toggle").click();
          await expect(page.locator("[data-editor-categories-index], [data-editor-category-detail]")).toBeVisible();
          expect(await page.locator("html").evaluate((html) => html.scrollWidth)).toBeLessThanOrEqual(width);
          if (captures)
            await page.screenshot({
              path: `${captures}/${locale.language}-categories-${view}-${width}-${theme}.png`,
              fullPage: true,
            });
        }
        await page.goto(locale.language === "es" ? "/es/cursos/" : "/en/courses/");
        if (theme === "light") await page.locator("#theme-toggle").click();
        await expect(page.locator("[data-editor-courses-catalog]")).toBeVisible();
        if (captures)
          await page.screenshot({
            path: `${captures}/${locale.language}-courses-reference-${width}-${theme}.png`,
            fullPage: true,
          });
      }
    }
  });

  test(`${locale.language} category detail preserves mixed feed order, excerpts, schema, SEO and pagination`, async ({
    page,
  }) => {
    await page.addInitScript(() => {
      localStorage.setItem("theme", "dark");
      localStorage.setItem(
        "fjp-consent",
        JSON.stringify({ version: 1, analytics: false, videos: false, expiresAt: Date.now() + 86400000 }),
      );
    });
    for (const width of [1440, 320]) {
      await page.setViewportSize({ width, height: 1000 });
      await page.goto(locale.detail);

      const shell = page.locator(".editor-shell");
      await expect(shell).toHaveAttribute("data-editor-route", "categories");
      const detail = page.locator("[data-editor-category-detail]");
      await expect(detail.locator("h1 .categories-detail-page__name")).toHaveText(locale.category);
      await expect(detail.locator("h1")).toHaveAccessibleName(
        locale.language === "es" ? `Categoría: ${locale.category}` : `Category: ${locale.category}`,
      );
      await expect(detail.locator("h1 [aria-hidden=true]")).toHaveCount(1);
      await expect(detail.locator("[data-pagefind-meta=title]")).toHaveText(
        locale.language === "es" ? `Categoría: ${locale.category}` : `Category: ${locale.category}`,
      );
      const entries = detail.locator("[data-category-entry]");
      await expect(entries).toHaveCount(10);
      const titles = await entries.locator("h2").allTextContents();
      expect(titles.slice(0, 3)).toEqual(
        locale.language === "es"
          ? [
              "Presentación del curso HTML semántico y accesible desde cero",
              "Presentación del curso Node.js para desarrolladores backend",
              "Scope y namespaces en Python: dónde viven tus variables",
            ]
          : [
              "Introducing the Semantic and Accessible HTML from Scratch Course",
              "Introducing the Node.js for Backend Developers Course",
              "Scope and namespaces in Python: where your variables live",
            ],
      );
      expect((await entries.locator("[data-category-type]").allTextContents()).slice(0, 3)).toEqual(
        locale.language === "es" ? ["Artículo", "Artículo", "Tutorial"] : ["Article", "Article", "Tutorial"],
      );
      for (const entry of await entries.all()) {
        const time = entry.locator("time[data-category-date]");
        await expect(time).toHaveCount(1);
        // The same feed row as the indexes: title and date in the
        // header, excerpt below, kind context muted last, with the
        // title, excerpt and meta on one left edge.
        expect(
          await entry.evaluate((element) => {
            const title = element.querySelector(".publication-row__title")!;
            const time = element.querySelector("time[data-category-date]")!;
            const excerpt = element.querySelector("[data-category-excerpt]")!;
            const kind = element.querySelector("[data-category-type]")!;
            const left = title.getBoundingClientRect().left;
            return {
              order: Boolean(
                title.compareDocumentPosition(time) & Node.DOCUMENT_POSITION_FOLLOWING &&
                time.compareDocumentPosition(excerpt) & Node.DOCUMENT_POSITION_FOLLOWING &&
                excerpt.compareDocumentPosition(kind) & Node.DOCUMENT_POSITION_FOLLOWING,
              ),
              metaBelowExcerpt: kind.getBoundingClientRect().top > excerpt.getBoundingClientRect().bottom,
              aligned:
                Math.abs(excerpt.getBoundingClientRect().left - left) < 1 &&
                Math.abs(kind.closest(".publication-row__meta")!.getBoundingClientRect().left - left) < 1,
              images: element.querySelectorAll("img").length,
            };
          }),
        ).toEqual({ order: true, metaBelowExcerpt: true, aligned: true, images: 0 });
        const datetime = await time.getAttribute("datetime");
        expect(datetime).toMatch(/^\d{4}-\d{2}-\d{2}$/);
        expect(await time.textContent()).toBe(
          new Intl.DateTimeFormat(locale.language === "es" ? "es-ES" : "en-US", {
            day: "numeric",
            month: "short",
            year: "numeric",
            timeZone: "UTC",
          }).format(new Date(`${datetime}T00:00:00.000Z`)),
        );
      }
      await expect(entries.first().locator("[data-category-excerpt]")).not.toBeEmpty();
      expect(
        await entries
          .first()
          .locator("[data-category-excerpt]")
          .evaluate((element) => element.childElementCount),
      ).toBe(0);
      await expect(entries.locator("a")).toHaveCount(10);
      for (const link of await entries.locator("h2 a").all()) {
        const href = await link.getAttribute("href");
        expect(href).toMatch(/^\/(?:es\/(?:publicaciones|tutoriales|libros)|en\/(?:posts|tutorials|books))\/[^/]+$/);
        expect((await page.request.get(new URL(href!, page.url()).href)).status()).toBe(200);
      }

      await expect(detail.locator("[data-pagefind-ignore='all']")).toHaveCount(1);
      await expect(page.locator("main.editor-shell__buffer")).toHaveAttribute("data-pagefind-body");
      const expectedTitle =
        locale.language === "es"
          ? `Categoría: ${locale.category} - Francisco Javier Palacios Pérez`
          : `Category: ${locale.category} - Francisco Javier Palacios Pérez`;
      const expectedDescription =
        locale.language === "es" ? "24 elementos en esta categoría" : "23 items in this category";
      expect(await page.locator("title").textContent()).toBe(expectedTitle);
      await expect(page.locator('meta[name="description"]')).toHaveAttribute("content", expectedDescription);
      await expect(page.locator('meta[property="og:title"]')).toHaveAttribute("content", expectedTitle);
      await expect(page.locator('meta[property="og:description"]')).toHaveAttribute("content", expectedDescription);
      await expect(page.locator('meta[name="twitter:title"]')).toHaveAttribute("content", expectedTitle);
      await expect(page.locator('meta[name="twitter:description"]')).toHaveAttribute("content", expectedDescription);
      await expect(page.locator("link[rel=canonical]")).toHaveAttribute(
        "href",
        new RegExp(locale.detail.replace(/\/$/, "\\/?$")),
      );
      await expect(page.locator("link[rel=alternate][hreflang]")).toHaveCount(2);
      const schemas = await page
        .locator('script[type="application/ld+json"]')
        .evaluateAll((scripts) => scripts.map((script) => JSON.parse(script.textContent ?? "{}")));
      const nodes = schemas.flatMap((schema) => schema["@graph"] ?? [schema]);
      const list = nodes.find((node) => node["@type"] === "ItemList");
      expect(list?.itemListElement).toHaveLength(10);
      expect(nodes.some((node) => node["@type"] === "BreadcrumbList" && node.itemListElement.length === 3)).toBe(true);
      await expect(detail.locator(".paginator__button--next")).toHaveAttribute("href", /pagina\/2|page\/2/);
      await expect(detail.locator("h2 a").first()).toHaveAttribute("href", /^\/(?:es\/publicaciones|en\/posts)\//);
      const pager = detail.locator(".paginator__button--next");
      await pager.focus();
      await pager.hover();
      const categoryPagerHover = await pager.evaluate((element) => {
        const style = getComputedStyle(element);
        return { color: style.color, backgroundColor: style.backgroundColor };
      });
      await pager.focus();
      const categoryPagerStyle = await pager.evaluate((element) => {
        const style = getComputedStyle(element);
        return {
          minInlineSize: style.minInlineSize,
          minBlockSize: style.minBlockSize,
          borderTopColor: style.borderTopColor,
          borderTopStyle: style.borderTopStyle,
          backgroundColor: style.backgroundColor,
          color: style.color,
          outlineWidth: style.outlineWidth,
          transitionDuration: style.transitionDuration,
        };
      });
      const categoryCurrentPage = detail.locator(".paginator__page--current");
      const categoryCurrentStyle = await categoryCurrentPage.evaluate((element) => {
        const style = getComputedStyle(element);
        return {
          borderTopColor: style.borderTopColor,
          backgroundColor: style.backgroundColor,
          color: style.color,
        };
      });
      await page.goto(locale.language === "es" ? "/es/publicaciones/" : "/en/posts/");
      const referencePager = page.locator(".editor-publications-index .paginator__button--next");
      await expect(referencePager).toBeVisible();
      await referencePager.focus();
      await referencePager.hover();
      const referencePagerHover = await referencePager.evaluate((element) => {
        const style = getComputedStyle(element);
        return { color: style.color, backgroundColor: style.backgroundColor };
      });
      await referencePager.focus();
      const referencePagerStyle = await referencePager.evaluate((element) => {
        const style = getComputedStyle(element);
        return {
          minInlineSize: style.minInlineSize,
          minBlockSize: style.minBlockSize,
          borderTopColor: style.borderTopColor,
          borderTopStyle: style.borderTopStyle,
          backgroundColor: style.backgroundColor,
          color: style.color,
          outlineWidth: "2px",
          transitionDuration: style.transitionDuration,
        };
      });
      expect(categoryPagerStyle).toEqual(referencePagerStyle);
      expect(categoryPagerHover).toEqual(referencePagerHover);
      const referenceCurrentPage = page.locator(".editor-publications-index .paginator__page--current");
      const referenceCurrentStyle = await referenceCurrentPage.evaluate((element) => {
        const style = getComputedStyle(element);
        return {
          borderTopColor: style.borderTopColor,
          backgroundColor: style.backgroundColor,
          color: style.color,
        };
      });
      expect(categoryCurrentStyle).toEqual(referenceCurrentStyle);
      await page.goto(locale.detail);
      expect(await page.locator("html").evaluate((html) => html.scrollWidth)).toBeLessThanOrEqual(width);
      if (captures)
        await page.screenshot({
          path: `${captures}/${locale.language}-category-detail-${width}-dark.png`,
          fullPage: true,
        });

      await page.locator("#theme-toggle").click();
      await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
      expect(await page.locator("html").evaluate((html) => html.scrollWidth)).toBeLessThanOrEqual(width);
      if (captures)
        await page.screenshot({
          path: `${captures}/${locale.language}-category-detail-${width}-light.png`,
          fullPage: true,
        });
      await page.locator("#theme-toggle").click();
      await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    }
  });

  test(`${locale.language} category layout reflows at 320px and retains native pagination`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 844 });
    await page.goto(locale.detail);
    await expect(page.locator("[data-editor-category-detail] h1")).toBeVisible();
    expect(await page.locator("html").evaluate((html) => html.scrollWidth)).toBeLessThanOrEqual(320);
    const next = page.locator("[data-editor-category-detail] .paginator__button--next");
    await expect(next).toHaveAttribute("href", /pagina\/2|page\/2/);
  });

  test(`${locale.language} historical Programming pages preserve the actual 10/10/last slice sequence`, async ({
    page,
  }) => {
    for (const [index, [expectedCount, first, last]] of locale.slices.entries()) {
      const path =
        index === 0
          ? `${locale.detail}${locale.language === "es" ? "pagina/2/" : "page/2/"}`
          : `${locale.detail}${locale.language === "es" ? "pagina/3/" : "page/3/"}`;
      await page.goto(path);
      const entries = page.locator("[data-editor-category-detail] [data-category-entry]");
      await expect(entries).toHaveCount(expectedCount);
      await expect(entries.first().locator("h2 a")).toHaveText(first);
      await expect(entries.last().locator("h2 a")).toHaveText(last);
      await expect(page.locator("link[rel=canonical]")).toHaveAttribute(
        "href",
        new RegExp(path.replace(/\/$/, "\\/?$")),
      );
      await expect(page.locator("link[rel=alternate][hreflang]")).toHaveCount(2);
      await expect(page.locator('meta[name="description"]')).toHaveAttribute(
        "content",
        locale.language === "es" ? "24 elementos en esta categoría" : "23 items in this category",
      );
      const pageSchemas = await page
        .locator('script[type="application/ld+json"]')
        .evaluateAll((scripts) => scripts.map((script) => JSON.parse(script.textContent ?? "{}")));
      const pageNodes = pageSchemas.flatMap((schema) => schema["@graph"] ?? [schema]);
      expect(pageNodes.find((node) => node["@type"] === "ItemList")?.itemListElement).toHaveLength(expectedCount);
      expect(pageNodes.some((node) => node["@type"] === "BreadcrumbList" && node.itemListElement.length === 3)).toBe(
        true,
      );
      await expect(page.locator("main.editor-shell__buffer")).toHaveAttribute("data-pagefind-body");
      await expect(page.locator("[data-editor-category-detail] [data-pagefind-ignore='all']")).toHaveCount(1);
      const historySchemas = await page
        .locator('script[type="application/ld+json"]')
        .evaluateAll((scripts) => scripts.map((script) => JSON.parse(script.textContent ?? "{}")));
      const historyNodes = historySchemas.flatMap((schema) => schema["@graph"] ?? [schema]);
      expect(historyNodes.find((node) => node["@type"] === "ItemList")?.itemListElement).toHaveLength(expectedCount);
      expect(historyNodes.some((node) => node["@type"] === "BreadcrumbList" && node.itemListElement.length === 3)).toBe(
        true,
      );
      const next = page.locator("[data-editor-category-detail] .paginator__button--next");
      if (index === 0) {
        await expect(next).toHaveAttribute("href", /(?:pagina|page)\/3\//);
      } else {
        await expect(next).toHaveAttribute("aria-disabled", "true");
      }
    }
  });
}

test("single-item categories keep singular metadata and no paginator in both languages", async ({ page }) => {
  for (const [path, description, title] of [
    ["/es/categorias/gnu-linux/", "1 elemento en esta categoría", "Cómo instalar ZSH y Oh My ZSH! en GNU/Linux"],
    ["/en/categories/gnu-linux/", "1 item in this category", "How to install ZSH and Oh My ZSH! in GNU/Linux"],
  ]) {
    await page.goto(path);
    await expect(page.locator('meta[name="description"]')).toHaveAttribute("content", description);
    const entries = page.locator("[data-editor-category-detail] [data-category-entry]");
    await expect(entries).toHaveCount(1);
    await expect(entries.locator("h2 a")).toHaveText(title);
    await expect(page.locator(".categories-detail-page__pagination .paginator")).toHaveCount(0);
  }
});

test("book-category entries retain their actual review and article destinations; missing translation stays disabled", async ({
  page,
}) => {
  await page.goto("/es/categorias/libros/");
  const entries = page.locator("[data-editor-category-detail] [data-category-entry]");
  await expect(entries).toHaveCount(10);
  await expect(entries.nth(0).locator("[data-category-type]")).toHaveText("Artículo");
  await expect(entries.nth(1).locator("[data-category-type]")).toHaveText("Reseña");
  await expect(entries.nth(1).locator("h2 a")).toHaveAttribute(
    "href",
    "/es/libros/el-amante-japones-de-isabel-allende",
  );
  await expect(page.locator("link[rel=alternate][hreflang]")).toHaveCount(0);
  await expect(page.locator(".language-switcher")).toBeDisabled();
  await expect(page.locator("[data-editor-category-detail] [data-pagefind-ignore='all']")).toHaveCount(1);
});
