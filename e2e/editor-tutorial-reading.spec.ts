import { expect, test, type Locator, type Page } from "./fixtures";

const captures = process.env.CAPTURE_DIR;
// The index orders lessons by date and paginates them, so which page a
// lesson sits on moves whenever newer content lands. Tests that start
// from the index walk its paginator until the lesson appears instead of
// assuming it still lives on the first page.
async function findLessonInIndex(page: Page, title: string): Promise<{ lessonLink: Locator; pagesAdvanced: number }> {
  const lessonLink = page.getByRole("link", { name: title }).first();
  let pagesAdvanced = 0;
  for (;;) {
    await expect(lessonLink)
      .toHaveCount(1, { timeout: 1500 })
      .catch(() => undefined);
    if ((await lessonLink.count()) > 0) return { lessonLink, pagesAdvanced };
    const next = page.locator(".paginator__button--next");
    if ((await next.count()) === 0) throw new Error(`"${title}" is not reachable from the tutorials index`);
    await next.click();
    pagesAdvanced += 1;
    await expect(page).toHaveURL(new RegExp(`/pagina/${pagesAdvanced + 1}/?$`));
  }
}

const lessons = [
  {
    route: "/es/tutoriales/el-event-loop-el-modelo-mental/",
    title: "El event loop: el modelo mental que lo cambia todo",
    course: "Node.js para desarrolladores backend",
    intro:
      "Por qué un setTimeout de cero milisegundos tarda trescientos, por qué el servidor se queda mudo y en qué orden se ejecuta tu código cuando hay promesas por medio.",
    filename: "el-event-loop-el-modelo-mental.md",
    code: 'console.log("1");',
    section: "Un hilo, y aun así concurrente",
    courseUrl: "/es/cursos/nodejs-para-desarrolladores-backend",
  },
  {
    route: "/en/tutorials/the-event-loop-the-mental-model/",
    title: "The event loop: the mental model that changes everything",
    course: "Node.js for Backend Developers",
    intro:
      "Why a zero-millisecond setTimeout takes three hundred, why your server goes quiet, and the order your code actually runs in once promises are involved.",
    filename: "the-event-loop-the-mental-model.md",
    code: 'console.log("1");',
    section: "One thread, and concurrent anyway",
    courseUrl: "/en/courses/nodejs-for-backend-developers",
  },
] as const;

for (const lesson of lessons) {
  test(`${lesson.route} renders the real lesson in the editor reading shell`, async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.goto(lesson.route);

    const shell = page.locator('.editor-shell[data-editor-route="tutorials"]');
    const article = page.locator("[data-editor-tutorial-reading]");
    await expect(shell).toBeVisible();
    await expect(article).toBeVisible();
    await expect(article.locator("h1")).toHaveCount(1);
    await expect(article.locator("h1")).toHaveText(`# ${lesson.title}`);
    await expect(shell.locator(".editor-toolbar__tabs .editor-toolbar__tab[aria-current='page']")).toContainText(
      lesson.route.startsWith("/es/") ? "tutoriales.md" : "tutorials.md",
    );
    await expect(shell.locator(".editor-statusline")).toContainText(lesson.filename);
    await expect(article.locator("[data-pagefind-meta='title']")).toHaveText(lesson.title);
    await expect(article.locator("[data-pagefind-ignore] a").first()).toHaveAttribute(
      "href",
      lesson.route.startsWith("/es/") ? "/es" : "/en",
    );
    await expect(article.locator(".breadcrumbs")).toContainText(
      lesson.route.startsWith("/es/") ? "Tutoriales" : "Tutorials",
    );
    await expect(article.locator(".breadcrumbs")).not.toContainText(lesson.course);
    await expect(article.locator("[data-tutorial-course]")).toContainText(lesson.course);
    await expect(article.locator("[data-tutorial-metadata] .frontmatter")).toHaveAttribute(
      "aria-label",
      lesson.route.startsWith("/es/") ? "Metadatos" : "Metadata",
    );
    await expect(article.locator(".editor-metadata")).toHaveCount(0);
    await expect(article.locator("[data-tutorial-order-metadata] dt")).toHaveText("Tutorial");
    await expect(article.locator("[data-tutorial-order-metadata] dd")).toHaveText(
      lesson.route.startsWith("/es/") ? "Lección 4" : "Lesson 4",
    );
    await expect(article.locator("[data-tutorial-metadata] dt").nth(1)).toHaveText(
      lesson.route.startsWith("/es/") ? "Fecha" : "Date",
    );
    await expect(article.locator("[data-tutorial-metadata] dt").nth(4)).toHaveText(
      lesson.route.startsWith("/es/") ? "Curso" : "Course",
    );
    await expect(article.locator("[data-tutorial-metadata] dt").nth(5)).toHaveText(
      lesson.route.startsWith("/es/") ? "Categoría" : "Category",
    );
    await expect(article.locator(".frontmatter__row--wide dt")).toHaveText(
      lesson.route.startsWith("/es/") ? "Resumen" : "Summary",
    );
    await expect(article.locator(".frontmatter__row--wide dd")).toHaveText(lesson.intro);
    await expect(article.locator(".editor-tutorial-reading__masthead__eyebrow")).toHaveCount(0);
    await expect(article.locator(".editor-tutorial-reading__frontmatter")).toContainText(
      lesson.route.startsWith("/es/") ? "Lección 4" : "Lesson 4",
    );
    await expect(article.locator("[data-tutorial-course-name]")).toHaveAttribute("href", lesson.courseUrl);
    await expect(article.locator("[data-tutorial-course-name]")).toHaveText(lesson.course);
    await expect(article.locator(".editor-tutorial-reading__frontmatter")).toContainText(
      lesson.route.startsWith("/es/") ? "Categoría" : "Category",
    );
    await expect(article.locator(".editor-tutorial-reading__masthead__eyebrow")).toHaveCount(0);
    await expect(article.locator(".editor-tutorial-reading__masthead time")).toBeVisible();
    const articleBody = article.locator(".prose--tutorial");
    const courseNavigation = article.locator("[data-tutorial-navigation]");
    const returnLink = article.locator("[data-tutorial-back-to-index]");
    await expect(articleBody).toContainText(lesson.section);
    expect(
      await article.evaluate((root) => {
        const body = root.querySelector(".prose--tutorial");
        const navigation = root.querySelector("[data-tutorial-navigation]");
        const follows = (first: Element | null, second: Element | null) =>
          Boolean(first && second && first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING);
        return {
          bodyBeforeNavigation: follows(body, navigation),
          metadataBeforeShare: follows(root.querySelector(".prose--tutorial"), root.querySelector(".share")),
        };
      }),
    ).toEqual({
      bodyBeforeNavigation: true,
      metadataBeforeShare: true,
    });
    await expect(returnLink).toHaveCount(0);
    await expect(article.locator("[data-tutorial-outline], .editor-tutorial-outline")).toHaveCount(0);
    await expect(article.locator(".prose--tutorial pre code").first()).toContainText(lesson.code);
    await expect(article.locator(".prose--tutorial h2[id], .prose--tutorial h3[id]").first()).toHaveAttribute(
      "id",
      /.+/,
    );
    const breadcrumbs = article.locator(".breadcrumbs a");
    await breadcrumbs.first().focus();
    await page.keyboard.press("Tab");
    await expect(breadcrumbs.nth(1)).toBeFocused();
    expect(
      await breadcrumbs.nth(1).evaluate((link) => {
        const style = getComputedStyle(link);
        return link.matches(":focus-visible") && style.outlineStyle !== "none" && style.outlineWidth === "2px";
      }),
    ).toBe(true);

    const courseLink = article.locator("[data-tutorial-metadata] [data-tutorial-course]");
    await expect(courseLink).toHaveAttribute("href", lesson.courseUrl);
    const courseNavigationLinks = courseNavigation.locator("a");
    expect(await courseNavigationLinks.count()).toBeGreaterThan(0);
    for (const link of await courseNavigationLinks.all()) {
      await expect(link).toHaveAttribute(
        "href",
        new RegExp(`^/${lesson.route.startsWith("/es/") ? "es/tutoriales" : "en/tutorials"}/`),
      );
    }

    const languageSwitch = shell.locator(".editor-shell__language a");
    await expect(languageSwitch).toHaveAttribute(
      "href",
      lesson.route.startsWith("/es/")
        ? "/en/tutorials/the-event-loop-the-mental-model"
        : "/es/tutoriales/el-event-loop-el-modelo-mental",
    );
    await expect(page).toHaveTitle(`${lesson.title} - Francisco Javier Palacios Pérez`);
    await expect(page.locator("link[rel='canonical']")).toHaveAttribute("href", `https://fjp.es${lesson.route}`);
    await expect(page.locator("link[rel='alternate'][hreflang]")).toHaveCount(2);
    await expect(page.locator("meta[property='og:image']")).toHaveAttribute("content", /^https:\/\//);
    await expect(page.locator("meta[name='twitter:image']")).toHaveAttribute("content", /^https:\/\//);
    await expect(page.locator("link[rel='preload'][as='image']")).toHaveCount(0);
    await expect(page.locator("link[rel='alternate'][type='application/rss+xml']")).toHaveCount(
      lesson.route.startsWith("/es/") ? 3 : 2,
    );
    const schemas = await page.locator("script[type='application/ld+json']").allTextContents();
    expect(schemas.some((schema) => JSON.parse(schema)["@type"] === "TechArticle")).toBe(true);
    expect(schemas.some((schema) => JSON.parse(schema)["@type"] === "BreadcrumbList")).toBe(true);
    expect(schemas.some((schema) => JSON.parse(schema)["@type"] === "WebSite")).toBe(true);
    expect(schemas.some((schema) => JSON.parse(schema)["@type"] === "Person")).toBe(true);
    await expect(page.locator("[data-pagefind-body]")).toHaveCount(1);
    expect(await page.locator("html").evaluate((html) => html.scrollWidth)).toBeLessThanOrEqual(1440);

    await page.setViewportSize({ width: 320, height: 844 });
    expect(await page.locator("html").evaluate((html) => html.scrollWidth)).toBeLessThanOrEqual(320);
    const code = article.locator(".prose--tutorial pre").first();
    await expect(code).toBeVisible();
    await expect(code.locator(".code-copy-button")).toBeVisible();
    const codeWidth = await code.evaluate((element) => ({ client: element.clientWidth, scroll: element.scrollWidth }));
    expect(codeWidth.scroll).toBeGreaterThanOrEqual(codeWidth.client);
    expect(errors).toEqual([]);

    if (captures) {
      const prefix = lesson.route.startsWith("/es/") ? "es-reading" : "en-reading";
      await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
      await page.setViewportSize({ width: 1440, height: 1000 });
      await page.locator(".editor-shell__buffer").evaluate((buffer) => (buffer.scrollTop = 0));
      await page.screenshot({ path: `${captures}/${prefix}-1440-dark-reading.png`, fullPage: true });
      await page.locator(".prose--tutorial pre").first().scrollIntoViewIfNeeded();
      await page.screenshot({ path: `${captures}/${prefix}-1440-dark-code.png`, fullPage: true });
      await page.locator(".share").scrollIntoViewIfNeeded();
      await page.screenshot({ path: `${captures}/${prefix}-1440-dark-bottom.png`, fullPage: true });
      await page.locator(".editor-shell__buffer").evaluate((buffer) => (buffer.scrollTop = 0));
      await page.locator("#theme-toggle").click();
      await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
      await page.waitForFunction(() =>
        document.getAnimations().every((animation) => animation.playState !== "running"),
      );
      await page.screenshot({ path: `${captures}/${prefix}-1440-light.png`, fullPage: true });
      await page.setViewportSize({ width: 320, height: 844 });
      await page.screenshot({ path: `${captures}/${prefix}-320-light.png`, fullPage: true });
      await page.locator("#theme-toggle").click();
      await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
      await page.waitForFunction(() =>
        document.getAnimations().every((animation) => animation.playState !== "running"),
      );
      await page.screenshot({ path: `${captures}/${prefix}-320-dark.png`, fullPage: true });
      await page.locator(".share").scrollIntoViewIfNeeded();
      await page.screenshot({ path: `${captures}/${prefix}-320-dark-bottom.png`, fullPage: true });
    }
  });
}

test("tutorial masthead, metadata, and course-navigation links share accent ink in both themes", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto("/es/tutoriales/el-event-loop-el-modelo-mental/");

  for (const theme of ["dark", "light"] as const) {
    if ((await page.locator("html").getAttribute("data-theme")) !== theme) {
      await page.locator("#theme-toggle").click();
      await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
      await page.waitForFunction(() =>
        document.getAnimations().every((animation) => animation.playState !== "running"),
      );
    }

    const expectedAccent = await page.locator("[data-editor-tutorial-reading]").evaluate((element) => {
      const probe = document.createElement("span");
      probe.style.color = "var(--editor-accent)";
      element.append(probe);
      const color = getComputedStyle(probe).color;
      probe.remove();
      return color;
    });
    const groups = [
      page.locator(".editor-tutorial-reading__frontmatter a[href]"),
      page.locator("[data-tutorial-navigation] a[href]"),
    ];

    for (const links of groups) {
      await expect(links.first()).toBeVisible();
      const styles = await links.evaluateAll((anchors) =>
        anchors.map((anchor) => {
          const style = getComputedStyle(anchor);
          const descendants = [...anchor.querySelectorAll(":scope > span, :scope > strong")];
          return {
            color: style.color,
            decorationColor: style.textDecorationColor,
            decoration: style.textDecorationLine,
            descendantColors: descendants.map((node) => getComputedStyle(node).color),
          };
        }),
      );
      expect(
        styles.every(
          ({ color, decorationColor, decoration, descendantColors }) =>
            color === expectedAccent &&
            decorationColor === color &&
            decoration.includes("underline") &&
            descendantColors.every((descendantColor) => descendantColor === color),
        ),
        `theme=${theme} styles=${JSON.stringify(styles)} accent=${expectedAccent}`,
      ).toBe(true);
    }

    if (captures) {
      await page
        .locator("[data-tutorial-metadata] .frontmatter")
        .screenshot({ path: `${captures}/lesson-metadata-${theme}.png` });
      await page
        .locator("[data-tutorial-navigation]")
        .screenshot({ path: `${captures}/lesson-navigation-${theme}.png` });
    }
  }
});

test("tutorial prose links, including the inline code inside them, share the accent ink", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto("/es/tutoriales/funciones-python/");
  const linkedCode = page.locator(".prose--tutorial a[href] code").first();
  await expect(linkedCode).toContainText("append()");

  for (const theme of ["dark", "light"] as const) {
    if ((await page.locator("html").getAttribute("data-theme")) !== theme) {
      await page.locator("#theme-toggle").click();
      await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
      await page.waitForFunction(() =>
        document.getAnimations().every((animation) => animation.playState !== "running"),
      );
    }
    const colors = await linkedCode.evaluate((code) => ({
      code: getComputedStyle(code).color,
      link: getComputedStyle(code.closest("a")!).color,
      decoration: getComputedStyle(code.closest("a")!).textDecorationColor,
      unlinkedCode: getComputedStyle(document.querySelector(".prose--tutorial pre code")!).color,
    }));
    expect(colors.code).toBe(colors.link);
    expect(colors.decoration).toBe(colors.link);
    expect(colors.unlinkedCode).not.toBe(colors.link);

    const expectedAccent = await page.locator("[data-editor-tutorial-reading]").evaluate((element) => {
      const probe = document.createElement("span");
      probe.style.color = "var(--editor-accent)";
      element.append(probe);
      const color = getComputedStyle(probe).color;
      probe.remove();
      return color;
    });
    const proseInk = await page.locator(".prose--tutorial a[href]").evaluateAll((links) =>
      links
        .filter((link) => link.textContent?.trim())
        .map((link) => {
          const style = getComputedStyle(link);
          return {
            color: style.color,
            decoration: style.textDecorationLine,
            decorationColor: style.textDecorationColor,
          };
        }),
    );
    expect(proseInk.length).toBeGreaterThan(0);
    expect(
      proseInk.every(
        ({ color, decoration, decorationColor }) =>
          decoration.includes("underline") && decorationColor === color && color === expectedAccent,
      ),
      `theme=${theme} proseInk=${JSON.stringify(proseInk)} accent=${expectedAccent}`,
    ).toBe(true);
  }
});

test("tutorial inline code wears the ruled surface chip in both themes", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto("/es/tutoriales/funciones-python/");

  for (const theme of ["dark", "light"] as const) {
    if ((await page.locator("html").getAttribute("data-theme")) !== theme) {
      await page.locator("#theme-toggle").click();
      await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
      await page.waitForFunction(() =>
        document.getAnimations().every((animation) => animation.playState !== "running"),
      );
    }
    const chip = await page.evaluate(() => {
      const code = [...document.querySelectorAll(".prose--tutorial :not(pre) > code")].find(
        (node) => !node.closest("a"),
      );
      if (!code) return null;
      const style = getComputedStyle(code);
      return {
        background: style.backgroundColor,
        borderStyle: style.borderTopStyle,
        borderWidth: style.borderTopWidth,
        fontFamily: style.fontFamily,
        color: style.color,
        paragraphColor: getComputedStyle(code.closest("p")!).color,
      };
    });
    expect(chip, "theme=" + theme).not.toBeNull();
    expect(chip?.background).not.toBe("rgba(0, 0, 0, 0)");
    expect(chip?.borderStyle).toBe("solid");
    expect(chip?.borderWidth).toBe("1px");
    expect(chip?.fontFamily).toContain("Fira Code");
    expect(chip?.color).not.toBe(chip?.paragraphColor);
  }
});

test("tutorial language-less code blocks wear the frame and wrap instead of scrolling", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 667 });
  await page.goto("/es/tutoriales/proyecto-final-api-express/");

  for (const theme of ["dark", "light"] as const) {
    if ((await page.locator("html").getAttribute("data-theme")) !== theme) {
      await page.locator("#theme-toggle").click();
      await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
      await page.waitForFunction(() =>
        document.getAnimations().every((animation) => animation.playState !== "running"),
      );
    }

    const blocks = await page.evaluate(() => {
      return [...document.querySelectorAll(".prose--tutorial pre:not([data-language])")].map((pre) => {
        const style = getComputedStyle(pre);
        const code = pre.querySelector("code");
        return {
          background: style.backgroundColor,
          borderStyle: style.borderTopStyle,
          borderWidth: style.borderTopWidth,
          fontFamily: code ? getComputedStyle(code).fontFamily : null,
          scrollWidth: pre.scrollWidth,
          clientWidth: pre.clientWidth,
        };
      });
    });
    expect(blocks.length, "theme=" + theme).toBeGreaterThan(0);
    for (const block of blocks) {
      expect(block.background).not.toBe("rgba(0, 0, 0, 0)");
      expect(block.borderStyle).toBe("solid");
      expect(block.borderWidth).toBe("1px");
      expect(block.fontFamily).toContain("Fira Code");
      expect(block.scrollWidth).toBeLessThanOrEqual(block.clientWidth);
    }
  }
});

test("tutorial H2 visible spacing matches the canonical Books review heading", async ({ page }) => {
  const gaps = [];
  for (const width of [320, 1440]) {
    await page.setViewportSize({ width, height: 1000 });
    await page.goto("/es/libros/el-amante-japones-de-isabel-allende/");
    const bookGaps = await page.locator(".editor-book__review h2").evaluate((heading) => {
      const section = heading.closest("section")!;
      const previousSection = section.previousElementSibling!;
      const firstParagraph = section.querySelector(".prose--book p")!;
      return {
        before: heading.getBoundingClientRect().top - previousSection.getBoundingClientRect().bottom,
        after: firstParagraph.getBoundingClientRect().top - heading.getBoundingClientRect().bottom,
      };
    });
    await page.goto("/es/tutoriales/que-es-javascript-y-por-que-nodejs/");
    const tutorialGaps = await page.locator(".prose--tutorial h2").evaluateAll((headings) =>
      headings.flatMap((heading) => {
        const previous = heading.previousElementSibling;
        const next = heading.nextElementSibling;
        if (!(previous instanceof HTMLParagraphElement) || !(next instanceof HTMLParagraphElement)) return [];
        const headingRect = heading.getBoundingClientRect();
        return {
          before: headingRect.top - previous.getBoundingClientRect().bottom,
          after: next.getBoundingClientRect().top - headingRect.bottom,
        };
      }),
    );
    expect(tutorialGaps.length).toBeGreaterThan(0);
    expect(tutorialGaps[0]!.before).toBeCloseTo(bookGaps.before, 0);
    expect(tutorialGaps[0]!.after).toBeCloseTo(bookGaps.after, 0);
    gaps.push({ width, book: bookGaps, tutorial: tutorialGaps[0] });
  }
  expect(gaps).toHaveLength(2);
});

test("tutorial reading measure and typography match the rendered Books prose", async ({ page }) => {
  const measurements = [];
  for (const width of [320, 768, 1440]) {
    await page.setViewportSize({ width, height: 1000 });
    await page.goto("/es/libros/el-amante-japones-de-isabel-allende/");
    if (captures && (width === 320 || width === 1440)) {
      await page.screenshot({ path: `${captures}/books-header-${width}.png`, fullPage: true });
    }
    const book = await page
      .locator(".prose--book")
      .first()
      .evaluate((element) => {
        const style = getComputedStyle(element);
        const rect = element.getBoundingClientRect();
        return {
          width: rect.width,
          fontSize: style.fontSize,
          lineHeight: style.lineHeight,
          fontFamily: style.fontFamily,
        };
      });
    await page.goto("/es/tutoriales/el-event-loop-el-modelo-mental/");
    if (captures && (width === 320 || width === 1440)) {
      await page.screenshot({ path: `${captures}/tutorial-header-${width}.png`, fullPage: true });
    }
    const tutorial = await page.locator(".prose--tutorial").evaluate((element) => {
      const style = getComputedStyle(element);
      const rect = element.getBoundingClientRect();
      return {
        width: rect.width,
        fontSize: style.fontSize,
        lineHeight: style.lineHeight,
        fontFamily: style.fontFamily,
      };
    });
    expect(tutorial).toEqual(book);
    expect(await page.locator("html").evaluate((element) => element.scrollWidth)).toBeLessThanOrEqual(width);
    measurements.push({ width, book, tutorial });
  }
  expect(measurements).toHaveLength(3);
});

test("tutorial headings, metadata, share and code use the Books reading measure", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto("/es/tutoriales/el-event-loop-el-modelo-mental/");
  const pairedNavigation = await page.locator("[data-tutorial-navigation]").evaluate((navigation) => {
    const links = [...navigation.querySelectorAll("a")];
    const nav = navigation.getBoundingClientRect();
    const first = links[0]!.getBoundingClientRect();
    const last = links[links.length - 1]!.getBoundingClientRect();
    return { leftGap: first.left - nav.left, rightGap: nav.right - last.right, cardGap: last.left - first.right };
  });
  expect(Math.abs(pairedNavigation.leftGap)).toBeLessThanOrEqual(1);
  expect(Math.abs(pairedNavigation.rightGap)).toBeLessThanOrEqual(1);
  expect(pairedNavigation.cardGap).toBeGreaterThanOrEqual(16);
  const tutorialMeasure = await page.locator(".prose--tutorial").evaluate((element) => {
    const style = getComputedStyle(element);
    const probe = document.createElement("span");
    Object.assign(probe.style, {
      position: "absolute",
      display: "inline-block",
      visibility: "hidden",
      font: style.font,
      width: "84ch",
    });
    element.append(probe);
    const expected = probe.getBoundingClientRect().width;
    probe.remove();
    const width = (target: Element | null) => target?.getBoundingClientRect().width ?? 0;
    return {
      expected,
      intro: width(document.querySelector(".editor-tutorial-reading__frontmatter")),
      navigation: width(document.querySelector("[data-tutorial-navigation]")),
      metadata: width(document.querySelector(".editor-tutorial-reading__frontmatter")),
      share: width(document.querySelector(".share .share__body")),
    };
  });
  for (const key of ["intro", "navigation", "metadata", "share"] as const) {
    expect(tutorialMeasure[key]).toBeCloseTo(tutorialMeasure.expected, 0);
  }
  const tutorialHeadings = await page.locator(".prose--tutorial h2, .prose--tutorial h3").evaluateAll((elements) =>
    elements.slice(0, 2).map((element) => {
      const style = getComputedStyle(element);
      const marker = getComputedStyle(element, "::before");
      return {
        size: style.fontSize,
        lineHeight: style.lineHeight,
        weight: style.fontWeight,
        family: style.fontFamily,
        markerSize: marker.fontSize,
        markerColor: marker.color,
      };
    }),
  );
  await page.goto("/es/libros/el-amante-japones-de-isabel-allende/");
  const bookHeadings = await page.locator(".editor-book__section h2, .editor-book__review h3").evaluateAll((elements) =>
    elements.slice(0, 2).map((element) => {
      const style = getComputedStyle(element);
      const marker = getComputedStyle(element, "::before");
      return {
        size: style.fontSize,
        lineHeight: style.lineHeight,
        weight: style.fontWeight,
        family: style.fontFamily,
        markerSize: marker.fontSize,
        markerColor: marker.color,
      };
    }),
  );
  expect(tutorialHeadings).toEqual(bookHeadings);
  await page.goto("/es/tutoriales/el-event-loop-el-modelo-mental/");
  const code = page.locator(".prose--tutorial pre").first();
  const codeStyle = await code.evaluate((element) => {
    const style = getComputedStyle(element);
    const toolbar = element.querySelector(".code-toolbar");
    return {
      overflowX: style.overflowX,
      borderWidth: style.borderTopWidth,
      toolbarBackground: toolbar ? getComputedStyle(toolbar).backgroundColor : "",
      background: style.backgroundColor,
      clientWidth: element.clientWidth,
      scrollWidth: element.scrollWidth,
    };
  });
  expect(codeStyle.overflowX).toBe("hidden");
  expect(Number.parseFloat(codeStyle.borderWidth)).toBeGreaterThanOrEqual(1);
  expect(codeStyle.toolbarBackground).toBe(codeStyle.background);
  expect(codeStyle.scrollWidth).toBeLessThanOrEqual(codeStyle.clientWidth);
  const copyButton = code.locator(".code-copy-button");
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  const codeText = await code.locator("code").textContent();
  await copyButton.click();
  await expect(copyButton).toHaveClass(/copied/);
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(codeText);
  await page.locator("a[href]:visible, button:visible").first().focus();
  for (let index = 0; index < 100; index += 1) {
    if (await copyButton.evaluate((button) => button === document.activeElement)) break;
    await page.keyboard.press("Tab");
  }
  await expect(copyButton).toBeFocused();
  expect(
    await copyButton.evaluate((button) => {
      const style = getComputedStyle(button);
      return {
        focusVisible: button.matches(":focus-visible"),
        outlineStyle: style.outlineStyle,
        outlineWidth: style.outlineWidth,
      };
    }),
  ).toEqual({ focusVisible: true, outlineStyle: "solid", outlineWidth: "2px" });
  expect(
    await copyButton.evaluate((button) =>
      getComputedStyle(button)
        .transitionProperty.split(",")
        .map((property) => property.trim()),
    ),
  ).toEqual(["background-color", "border-color", "color", "transform"]);
  if (captures) {
    await page.screenshot({ path: `${captures}/es-reading-1440-dark-code-focus.png`, fullPage: true });
  }
  for (const theme of ["dark", "light"] as const) {
    if (theme === "light") await page.locator("#theme-toggle").click();
    const contrast = await code
      .locator("code span[style]")
      .first()
      .evaluate((token) => {
        const rgb = (value: string) =>
          value
            .match(/[\d.]+/g)
            ?.slice(0, 3)
            .map(Number) ?? [0, 0, 0];
        const linear = (channel: number) => {
          const normalized = channel / 255;
          return normalized <= 0.04045 ? normalized / 12.92 : ((normalized + 0.055) / 1.055) ** 2.4;
        };
        const luminance = (color: number[]) =>
          0.2126 * linear(color[0]!) + 0.7152 * linear(color[1]!) + 0.0722 * linear(color[2]!);
        const foreground = luminance(rgb(getComputedStyle(token).color));
        const background = luminance(rgb(getComputedStyle(token.closest("pre")!).backgroundColor));
        return (Math.max(foreground, background) + 0.05) / (Math.min(foreground, background) + 0.05);
      });
    expect(contrast, `${theme} code-token contrast`).toBeGreaterThanOrEqual(4.5);
  }
});

test("tutorial breadcrumb text and frame align with Books without overflowing intermediate widths", async ({
  page,
}) => {
  for (const width of [320, 768, 1024, 1440, 1920]) {
    await page.setViewportSize({ width, height: 1000 });
    await page.goto("/es/libros/harry-potter-y-la-orden-del-fenix-de-j-k-rowling/");
    const book = await page.locator(".breadcrumbs").evaluate((element) => {
      const rect = element.getBoundingClientRect();
      const link = element.querySelector("a")!;
      const range = document.createRange();
      range.selectNodeContents(link);
      const text = range.getBoundingClientRect();
      return { x: rect.x, y: rect.y, width: rect.width, textY: text.y };
    });
    await page.goto("/es/tutoriales/el-event-loop-el-modelo-mental/");
    const tutorial = await page.locator(".breadcrumbs").evaluate((element) => {
      const rect = element.getBoundingClientRect();
      const link = element.querySelector("a")!;
      const range = document.createRange();
      range.selectNodeContents(link);
      const text = range.getBoundingClientRect();
      const pane = element.closest(".editor-shell__buffer")!;
      return {
        x: rect.x,
        y: rect.y,
        width: rect.width,
        textY: text.y,
        overflow: pane.scrollWidth - pane.clientWidth,
      };
    });
    console.info(JSON.stringify({ width, book, tutorial }));
    expect(tutorial.x, `${width}px breadcrumb x`).toBeCloseTo(book.x, 0);
    expect(tutorial.y, `${width}px breadcrumb y`).toBeCloseTo(book.y, 0);
    expect(tutorial.width, `${width}px breadcrumb width`).toBeCloseTo(book.width, 0);
    expect(tutorial.textY, `${width}px breadcrumb text y`).toBeCloseTo(book.textY, 0);
    expect(tutorial.overflow, `${width}px pane horizontal overflow`).toBe(0);
    expect(await page.locator("html").evaluate((element) => element.scrollWidth)).toBeLessThanOrEqual(width);
  }
});

test("coarse-pointer tutorial breadcrumbs retain 44px link targets", async ({ browser }) => {
  const context = await browser.newContext({ hasTouch: true, viewport: { width: 320, height: 844 } });
  const page = await context.newPage();
  try {
    await page.goto("/es/tutoriales/el-event-loop-el-modelo-mental/");
    const links = await page.locator(".breadcrumbs a").evaluateAll((anchors) =>
      anchors.map((anchor) => {
        const rect = anchor.getBoundingClientRect();
        const range = document.createRange();
        range.selectNodeContents(anchor);
        return { height: rect.height, textTop: range.getBoundingClientRect().top, boxTop: rect.top };
      }),
    );
    expect(links).toHaveLength(2);
    for (const link of links) {
      expect(link.height).toBeGreaterThanOrEqual(44);
      // The text sits centred in the 44px target, not pinned to its top.
      expect(link.textTop - link.boxTop).toBeGreaterThan(8);
    }
  } finally {
    await context.close();
  }
});

test("formatted tutorial code keeps its header at the top of the code block", async ({ page }) => {
  await page.route("**/pagefind/**", (route) => {
    const path = new URL(route.request().url()).pathname;
    return /\/pagefind-ui(?:\.modular)?\.(?:js|css)$/.test(path) ? route.continue() : route.abort();
  });
  await page.goto("/es/tutoriales/llamar-a-otros-servicios");
  const block = page
    .locator(".prose--tutorial pre[data-language]")
    .filter({
      has: page.locator(".code-toolbar"),
    })
    .first();
  const toolbar = block.locator(".code-toolbar");
  await expect(toolbar.locator(".code-language-label")).toBeVisible();
  await expect(toolbar.locator(".code-copy-button")).toBeVisible();

  for (const width of [320, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    for (const theme of ["dark", "light"] as const) {
      if ((await page.locator("html").getAttribute("data-theme")) !== theme) {
        await page.locator("#theme-toggle").click();
        await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
      }
      const button = toolbar.locator(".code-copy-button");
      await page.keyboard.press("Tab");
      await button.focus();
      await expect(button).toBeFocused();
      const geometry = await block.evaluate((pre) => {
        const toolbar = pre.querySelector<HTMLElement>(".code-toolbar")!;
        const label = toolbar.querySelector<HTMLElement>(".code-language-label")!;
        const button = toolbar.querySelector<HTMLElement>(".code-copy-button")!;
        const preRect = pre.getBoundingClientRect();
        const toolbarRect = toolbar.getBoundingClientRect();
        const labelRect = label.getBoundingClientRect();
        const buttonRect = button.getBoundingClientRect();
        const buttonStyle = getComputedStyle(button);
        const preStyle = getComputedStyle(pre);
        const lineNumbers = [...pre.querySelectorAll<HTMLElement>("[data-line]")];
        const tokenColor = (syntaxToken: string, text: string) => {
          const element = [...pre.querySelectorAll<HTMLElement>("code span[style]")].find(
            (candidate) =>
              candidate.getAttribute("style")?.includes(`var(${syntaxToken})`) && candidate.textContent?.includes(text),
          );
          return element ? getComputedStyle(element).color : null;
        };
        return {
          toolbarPosition: getComputedStyle(toolbar).position,
          toolbarZIndex: getComputedStyle(toolbar).zIndex,
          toolbarTop: toolbarRect.top - preRect.top,
          toolbarBottom: toolbarRect.bottom,
          toolbarBorderBottom: getComputedStyle(toolbar).borderBottomWidth,
          toolbarBorderStyle: getComputedStyle(toolbar).borderBottomStyle,
          codeGap: pre.querySelector("code")!.getBoundingClientRect().top - toolbarRect.bottom,
          preContentLeft: preRect.left + Number.parseFloat(preStyle.borderLeftWidth),
          preContentRight: preRect.right - Number.parseFloat(preStyle.borderRightWidth),
          toolbarLeft: toolbarRect.left,
          toolbarRight: toolbarRect.right,
          labelLeft: labelRect.left,
          labelTransform: getComputedStyle(label).textTransform,
          labelFontSize: getComputedStyle(label).fontSize,
          buttonRight: buttonRect.right,
          buttonTopInset: buttonRect.top - toolbarRect.top,
          buttonBottomInset: toolbarRect.bottom - buttonRect.bottom,
          buttonWidth: buttonRect.width,
          buttonHeight: buttonRect.height,
          focusVisible: button.matches(":focus-visible"),
          outlineWidth: Number.parseFloat(buttonStyle.outlineWidth),
          outlineOffset: Number.parseFloat(buttonStyle.outlineOffset),
          paddingLeft: Number.parseFloat(preStyle.paddingLeft),
          paddingRight: Number.parseFloat(preStyle.paddingRight),
          overflowX: preStyle.overflowX,
          scrollWidth: pre.scrollWidth,
          clientWidth: pre.clientWidth,
          pageWidth: pre.ownerDocument.documentElement.scrollWidth,
          lines: lineNumbers.map((line, index) => ({
            number: String(index + 1),
            text: line.textContent,
            display: getComputedStyle(line).display,
            position: getComputedStyle(line).position,
            marker: getComputedStyle(line, "::before").content,
            markerBorder: getComputedStyle(line, "::before").borderInlineEndWidth,
          })),
          tokenColors: {
            keyword: tokenColor("--editor-syntax-keyword", "const"),
            awaitKeyword: tokenColor("--editor-syntax-keyword", "await"),
            function: tokenColor("--editor-syntax-function", "fetch"),
            string: tokenColor("--editor-syntax-string", "localhost:3401/precio"),
            body: getComputedStyle(pre.querySelector("code")!).color,
          },
        };
      });
      const focusClearance = geometry.outlineWidth + geometry.outlineOffset;
      expect(geometry, `${theme} ${width}px code presentation: ${JSON.stringify(geometry)}`).toMatchObject({
        labelTransform: "uppercase",
        toolbarBorderBottom: "1px",
        toolbarBorderStyle: "solid",
      });
      expect(geometry.toolbarPosition, `${theme} ${width}px position`).toBe("absolute");
      expect(geometry.toolbarZIndex, `${theme} ${width}px stacking`).toBe("10");
      expect(Math.abs(geometry.toolbarTop), `${theme} ${width}px top`).toBeLessThanOrEqual(1);
      expect(geometry.codeGap, `${theme} ${width}px code gap`).toBeGreaterThanOrEqual(8);
      expect(geometry.toolbarLeft).toBeCloseTo(geometry.preContentLeft, 0);
      expect(geometry.toolbarRight).toBeCloseTo(geometry.preContentRight, 0);
      expect(geometry.labelLeft, `${theme} ${width}px label inset`).toBeCloseTo(geometry.toolbarLeft + 20, 0);
      expect(geometry.buttonRight, `${theme} ${width}px copy inset`).toBeCloseTo(geometry.toolbarRight - 20, 0);
      expect(geometry.buttonWidth, `${theme} ${width}px target width`).toBe(44);
      expect(geometry.buttonHeight, `${theme} ${width}px target height`).toBe(44);
      expect(geometry.focusVisible, `${theme} ${width}px keyboard focus`).toBe(true);
      expect(geometry.outlineWidth, `${theme} ${width}px focus outline`).toBe(2);
      expect(geometry.outlineOffset, `${theme} ${width}px focus offset`).toBe(2);
      expect(geometry.buttonTopInset, `${theme} ${width}px focus top clearance`).toBeGreaterThanOrEqual(focusClearance);
      expect(geometry.buttonBottomInset, `${theme} ${width}px focus bottom clearance`).toBeGreaterThanOrEqual(
        focusClearance,
      );
      expect(geometry.labelFontSize, `${theme} ${width}px label typography`).toBe(width < 768 ? "12px" : "12.8px");
      expect(geometry.lines.map((line) => line.number)).toEqual(["1", "2"]);
      expect(geometry.lines.map((line) => line.marker)).toEqual(["counter(code-line)", "counter(code-line)"]);
      expect(geometry.lines.every((line) => line.display === "block" && line.position === "relative")).toBe(true);
      expect(geometry.lines.every((line) => line.markerBorder === "1px")).toBe(true);
      expect(geometry.paddingLeft).toBeGreaterThanOrEqual(width < 768 ? 64 : 80);
      expect(geometry.paddingRight).toBeGreaterThanOrEqual(20);
      expect(geometry.overflowX).toBe("hidden");
      if (width === 320) {
        expect(geometry.scrollWidth).toBeLessThanOrEqual(geometry.clientWidth);
        expect(geometry.pageWidth).toBeLessThanOrEqual(width);
      }
      const syntaxColors = [geometry.tokenColors.keyword, geometry.tokenColors.function, geometry.tokenColors.string];
      expect(syntaxColors.every((color) => color !== null)).toBe(true);
      expect(
        new Set(syntaxColors).size,
        `${theme} ${width}px syntax colors: ${JSON.stringify(geometry.tokenColors)}`,
      ).toBe(3);
      expect(geometry.tokenColors.awaitKeyword).toBe(geometry.tokenColors.keyword);
      expect(syntaxColors.every((color) => color !== geometry.tokenColors.body)).toBe(true);
      if (captures) await block.screenshot({ path: `${captures}/code-header-${theme}-${width}.png` });
    }
  }
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  const codeText = await block.locator("code").textContent();
  await toolbar.locator(".code-copy-button").click();
  await expect(toolbar.locator(".code-copy-button")).toHaveClass(/copied/);
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(codeText);
});

test("formatted tutorial code keeps its header after same-document navigation", async ({ page }) => {
  await page.route("**/pagefind/**", (route) => {
    const path = new URL(route.request().url()).pathname;
    return /\/pagefind-ui(?:\.modular)?\.(?:js|css)$/.test(path) ? route.continue() : route.abort();
  });
  await page.goto("/es/tutoriales/");
  await page
    .getByRole("link", { name: /llamar a otros servicios/i })
    .first()
    .click();
  await expect(page).toHaveURL(/\/es\/tutoriales\/llamar-a-otros-servicios\/?$/);
  const block = page
    .locator(".prose--tutorial pre[data-language]")
    .filter({
      has: page.locator(".code-toolbar"),
    })
    .first();
  await expect(block.locator(".code-language-label")).toBeVisible();
  await expect(block.locator(".code-copy-button")).toBeVisible();
  await expect(block.locator(".code-toolbar")).toHaveCSS("position", "absolute");
  await expect(block.locator(".code-language-label")).toHaveCSS("text-transform", "uppercase");
  await expect(block.locator(".code-toolbar")).toHaveCSS("border-bottom-width", "1px");
  await expect(block.locator("[data-line]")).toHaveCount(2);
  expect(
    await block
      .locator("code span[style*='--editor-syntax-keyword']")
      .first()
      .evaluate((token) => getComputedStyle(token).color),
  ).not.toBe(await block.locator("code").evaluate((code) => getComputedStyle(code).color));
  const geometry = await block.evaluate((pre) => {
    const toolbar = pre.querySelector<HTMLElement>(".code-toolbar")!;
    const preRect = pre.getBoundingClientRect();
    const toolbarRect = toolbar.getBoundingClientRect();
    return {
      toolbarPosition: getComputedStyle(toolbar).position,
      top: toolbarRect.top - preRect.top,
      codeTop: pre.querySelector("code")!.getBoundingClientRect().top,
      toolbarBottom: toolbarRect.bottom,
    };
  });
  expect(geometry.toolbarPosition).toBe("absolute");
  expect(Math.abs(geometry.top)).toBeLessThanOrEqual(1);
  expect(geometry.codeTop).toBeGreaterThan(geometry.toolbarBottom);
});

test("tutorial masthead, date rule, and Share rule align to the Books reading measure", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto("/es/tutoriales/el-event-loop-el-modelo-mental/");
  const measure = await page.locator(".prose--tutorial").evaluate((prose) => {
    const style = getComputedStyle(prose);
    const probe = document.createElement("span");
    Object.assign(probe.style, {
      position: "absolute",
      display: "inline-block",
      visibility: "hidden",
      font: style.font,
      width: "84ch",
    });
    prose.append(probe);
    const expected = probe.getBoundingClientRect().width;
    probe.remove();
    const width = (selector: string) => document.querySelector(selector)!.getBoundingClientRect().width;
    return {
      expected,
      masthead: width(".editor-tutorial-reading__masthead"),
      title: width(".editor-tutorial-reading__masthead h1"),
      dateRule: width(".editor-tutorial-reading__frontmatter"),
      shareRule: width(".share"),
      prose: prose.getBoundingClientRect().width,
    };
  });
  for (const key of ["masthead", "title", "dateRule", "shareRule", "prose"] as const) {
    expect(measure[key], `${key} width`).toBeCloseTo(measure.expected, 0);
  }
});

test("generated lesson outline is absent while heading anchors remain", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 844 });
  await page.goto("/es/tutoriales/el-event-loop-el-modelo-mental/");
  await expect(page.locator("[data-tutorial-outline], .editor-tutorial-outline")).toHaveCount(0);
  await expect(page.locator(".prose--tutorial h2[id], .prose--tutorial h3[id]").first()).toHaveAttribute("id", /.+/);
  expect(await page.locator("html").evaluate((element) => element.scrollWidth)).toBeLessThanOrEqual(320);
});

test("course navigation respects localized first and last lesson bounds", async ({ page }) => {
  // The Git course is fully published, so its first and last lessons keep their
  // bounds while other courses publish lessons after this spec.
  const boundaries = [
    {
      route: "/es/tutoriales/que-es-git/",
      neighbor: "/es/tutoriales/como-instalar-git-linux-macos-windows",
      direction: "next",
    },
    {
      route: "/es/tutoriales/git-pipelines-ci-cd/",
      neighbor: "/es/tutoriales/git-switch-restore-comandos-modernos",
      direction: "previous",
    },
    {
      route: "/en/tutorials/what-is-git/",
      neighbor: "/en/tutorials/how-to-install-git-on-linux-macos-and-windows",
      direction: "next",
    },
    {
      route: "/en/tutorials/git-ci-cd-pipelines/",
      neighbor: "/en/tutorials/git-switch-restore-modern-git-commands",
      direction: "previous",
    },
  ] as const;

  for (const boundary of boundaries) {
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.goto(boundary.route);
    const navigation = page.locator("[data-tutorial-navigation] a");
    await expect(navigation).toHaveCount(1);
    await expect(navigation).toHaveAttribute("href", boundary.neighbor);
    const alignment = await navigation.evaluate((link) => {
      const card = link.getBoundingClientRect();
      const nav = link.parentElement!.getBoundingClientRect();
      return {
        direction: link.getAttribute("data-direction"),
        cardLeft: card.left,
        cardRight: card.right,
        navLeft: nav.left,
        navRight: nav.right,
      };
    });
    if (boundary.direction === "previous") expect(alignment.cardLeft).toBeCloseTo(alignment.navLeft, 0);
    else expect(alignment.cardRight).toBeCloseTo(alignment.navRight, 0);
    expect(await navigation.evaluate((link) => link.scrollWidth <= link.clientWidth)).toBe(true);
    await expect(navigation).toContainText(
      boundary.route.startsWith("/es/")
        ? boundary.direction === "next"
          ? "Siguiente tutorial"
          : "Tutorial anterior"
        : boundary.direction === "next"
          ? "Next tutorial"
          : "Previous tutorial",
    );
  }
});

test("lessons without course order have no course navigation", async ({ page }) => {
  await page.goto("/es/tutoriales/como-instalar-subsistema-linux-windows-10/");
  await expect(page.locator("[data-editor-tutorial-reading] h1")).toHaveText(
    "# Cómo instalar el subsistema de Linux en Windows 10",
  );
  await expect(page.locator("[data-tutorial-course], [data-tutorial-course-name]")).toHaveCount(0);
  await expect(page.locator("[data-tutorial-order], [data-tutorial-order-metadata]")).toHaveCount(0);
  await expect(page.locator(".editor-tutorial-reading__frontmatter .frontmatter__row")).toHaveCount(5);
  await expect(page.locator("[data-tutorial-navigation]")).toHaveCount(0);
  await expect(page.locator("[data-tutorial-back-to-index], [data-tutorial-outline]")).toHaveCount(0);
});

test("native heading IDs remain available without a generated outline on mobile", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 844 });
  await page.goto("/es/tutoriales/el-event-loop-el-modelo-mental/");
  await expect(page.locator("[data-tutorial-outline], .editor-tutorial-outline")).toHaveCount(0);
  const heading = page.locator(".prose--tutorial h2[id]").first();
  const id = await heading.getAttribute("id");
  expect(id).toBeTruthy();
  await page.evaluate((target) => document.getElementById(target)?.scrollIntoView(), id!);
  await expect(heading).toBeInViewport();
  expect(await page.locator("html").evaluate((element) => element.scrollWidth)).toBeLessThanOrEqual(320);
});

test("no-JavaScript lesson links remain native and render the real reading page", async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  try {
    await page.goto("/es/tutoriales/");
    const { lessonLink } = await findLessonInIndex(page, "El event loop: el modelo mental que lo cambia todo");
    await expect(lessonLink).toHaveAttribute("href", "/es/tutoriales/el-event-loop-el-modelo-mental");
    await lessonLink.click();
    await expect(page).toHaveURL(/\/es\/tutoriales\/el-event-loop-el-modelo-mental\/?$/);
    await expect(page.locator('.editor-shell[data-editor-route="tutorials"]')).toBeVisible();
    await expect(page.locator("[data-editor-tutorial-reading] h1")).toHaveText(
      "# El event loop: el modelo mental que lo cambia todo",
    );
    await expect(page.locator("[data-tutorial-outline], .editor-tutorial-outline")).toHaveCount(0);
    await expect(page.locator("[data-tutorial-back-to-index]")).toHaveCount(0);
    await expect(page.locator(".breadcrumbs a").nth(1)).toHaveAttribute("href", "/es/tutoriales");
  } finally {
    await context.close();
  }
});

test("tutorial H1 uses the same decorative marker as Markdown H2", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto("/es/tutoriales/el-event-loop-el-modelo-mental/");
  const h1 = page.locator("[data-editor-tutorial-reading] h1");
  const marker = await h1.evaluate((heading) => {
    const span = heading.querySelector<HTMLElement>(".heading__marker");
    const style = span ? getComputedStyle(span) : null;
    return {
      content: span?.textContent?.trim(),
      color: style?.color,
      fontSize: style?.fontSize,
      ignored: span?.hasAttribute("data-pagefind-ignore"),
    };
  });
  expect(marker.content).toBe("#");
  expect(marker.ignored).toBe(true);
  await expect(page.getByRole("heading", { level: 1, name: lessons[0]!.title })).toBeVisible();
  expect(marker.color).toBe("rgb(239, 187, 53)");
  const headingMetrics = await h1.evaluate((heading) => {
    const style = getComputedStyle(heading);
    return { fontSize: style.fontSize, lineHeight: style.lineHeight, fontWeight: style.fontWeight };
  });
  await expect(page.locator(".prose--tutorial h2").first()).toBeVisible();
  expect(headingMetrics.fontSize).toBe("22px");
});

test("tutorial selected-pane focus border remains visible across the sticky code toolbar", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/es/tutoriales/el-event-loop-el-modelo-mental/");
  const buffer = page.locator(".editor-shell__buffer");
  const article = page.locator("[data-editor-tutorial-reading]");
  await article.locator(".prose--tutorial pre").first().scrollIntoViewIfNeeded();
  await buffer.focus();
  await expect(buffer).toBeFocused();
  const evidence = await page.evaluate(() => {
    const pane = document.querySelector<HTMLElement>(".editor-shell__buffer")!;
    const toolbar = document.querySelector<HTMLElement>(".prose--tutorial .code-toolbar")!;
    pane.scrollTop = 226;
    let paneRect = pane.getBoundingClientRect();
    let toolbarRect = toolbar.getBoundingClientRect();
    pane.scrollTop += toolbarRect.bottom - paneRect.bottom;
    paneRect = pane.getBoundingClientRect();
    toolbarRect = toolbar.getBoundingClientRect();
    const style = getComputedStyle(pane);
    return {
      paneScrollTop: pane.scrollTop,
      borderWidth: style.borderBlockEndWidth,
      borderColor: style.borderBlockEndColor,
      focused: pane.matches(":focus-visible"),
      toolbarCrossesPaneEdge: toolbarRect.bottom >= paneRect.bottom - 2 && toolbarRect.top < paneRect.bottom,
      sampleX: Math.round(toolbarRect.left + 12),
      sampleY: Math.round(paneRect.bottom - 1),
    };
  });
  expect(evidence.paneScrollTop).toBeGreaterThan(0);
  expect(evidence.borderWidth).toBe("2px");
  expect(evidence.borderColor).toBe("rgba(239, 187, 53, 0.65)");
  expect(evidence.focused).toBe(true);
  expect(evidence.toolbarCrossesPaneEdge).toBe(true);
  if (captures) await page.screenshot({ path: `${captures}/focus-toolbar-edge-1440.png` });
});

test("real Markdown tables and plain multiline output remain readable in both themes", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.setViewportSize({ width: 320, height: 844 });
  await page.goto("/es/tutoriales/que-es-javascript-y-por-que-nodejs/");
  const table = page.locator(".prose--tutorial table").first();
  await expect(table).toBeVisible();
  await expect(table.locator("th").first()).toBeVisible();
  await expect(page.locator(".editor-metadata")).toHaveCount(0);
  const tableStyle = await table.evaluate((element) => {
    const style = getComputedStyle(element);
    const firstBodyCell = element.querySelector("tbody tr:first-child td")!;
    const cell = getComputedStyle(element.querySelector("tbody tr:nth-child(2) td")!);
    return {
      display: style.display,
      maxWidth: style.maxWidth,
      overflowX: style.overflowX,
      overflowWrap: style.overflowWrap,
      border: style.borderTopWidth,
      borderInlineEnd: style.borderInlineEndWidth,
      padding: cell.padding,
      cellBorder: cell.borderTopWidth,
      headerSeparatorWidth: getComputedStyle(firstBodyCell).borderTopWidth,
      headerSeparatorColor: getComputedStyle(firstBodyCell).borderTopColor,
    };
  });
  expect(tableStyle.display).toBe("block");
  expect(tableStyle.maxWidth).toBe("100%");
  expect(tableStyle.overflowX).toBe("auto");
  expect(tableStyle.overflowWrap).toBe("normal");
  expect(tableStyle.border).toBe("1px");
  expect(tableStyle.borderInlineEnd).toBe("0px");
  expect(Number.parseFloat(tableStyle.cellBorder)).toBeGreaterThan(0);
  expect(Number.parseFloat(tableStyle.headerSeparatorWidth)).toBeGreaterThan(0);
  expect(tableStyle.headerSeparatorWidth).toBe("1px");
  const ruleColor = await page.evaluate(() => {
    const probe = document.createElement("span");
    probe.style.color = "var(--editor-rule)";
    document.body.append(probe);
    const color = getComputedStyle(probe).color;
    probe.remove();
    return color;
  });
  expect(tableStyle.headerSeparatorColor).toBe(ruleColor);
  expect(tableStyle.padding).not.toBe("0px");
  const tableMargins = await table.evaluate((element) => {
    const style = getComputedStyle(element);
    return { before: style.marginBlockStart, after: style.marginBlockEnd };
  });
  expect(Number.parseFloat(tableMargins.before)).toBeGreaterThanOrEqual(16);
  expect(Number.parseFloat(tableMargins.after)).toBeGreaterThanOrEqual(16);
  const tableScrollBefore = await table.evaluate((element) => {
    element.scrollLeft = 0;
    element.focus();
    return { focused: document.activeElement === element, scrollLeft: element.scrollLeft };
  });
  expect(tableScrollBefore.focused).toBe(true);
  await page.keyboard.press("ArrowRight");
  await expect(table).toBeFocused();
  await expect
    .poll(() => table.evaluate((element) => element.scrollLeft), {
      message: "ArrowRight scrolls the focused Markdown table",
    })
    .toBeGreaterThan(tableScrollBefore.scrollLeft);
  expect(await page.locator("html").evaluate((element) => element.scrollWidth)).toBeLessThanOrEqual(320);
  if (captures) {
    await table.scrollIntoViewIfNeeded();
    await page.screenshot({ path: `${captures}/markdown-table-320-dark.png` });
    await page.setViewportSize({ width: 1440, height: 1000 });
    await table.scrollIntoViewIfNeeded();
    await page.screenshot({ path: `${captures}/markdown-table-1440-dark.png` });
  }
  await page.locator("#theme-toggle").click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await page.waitForFunction(() => document.documentElement.dataset.theme === "light");
  await expect
    .poll(() =>
      table.evaluate((element) => getComputedStyle(element.querySelector("tbody tr:first-child td")!).borderTopWidth),
    )
    .toBe("1px");
  const lightSeparators = await table.evaluate((element) => {
    const cell = getComputedStyle(element.querySelector("tbody tr:first-child td")!);
    const metadataRow = document.querySelector("[data-tutorial-metadata] .frontmatter")!;
    const metadata = getComputedStyle(metadataRow);
    return {
      cellWidth: cell.borderTopWidth,
      cellColor: cell.borderTopColor,
      metadataWidth: metadata.borderBlockStartWidth,
      metadataColor: metadata.borderBlockStartColor,
    };
  });
  expect(lightSeparators.cellWidth).toBe("1px");
  expect(lightSeparators.cellWidth).toBe(lightSeparators.metadataWidth);
  expect(lightSeparators.cellColor).toBe(lightSeparators.metadataColor);
  expect(lightSeparators.cellColor).not.toBe("rgba(0, 0, 0, 0)");
  if (captures) {
    await table.scrollIntoViewIfNeeded();
    await page.screenshot({ path: `${captures}/markdown-table-1440-light.png` });
  }
  for (const route of [
    "/es/tutoriales/que-es-javascript-y-por-que-nodejs/",
    "/es/tutoriales/el-event-loop-el-modelo-mental/",
    "/es/tutoriales/async-await-en-practica/",
  ]) {
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.goto(route);
    const code = page.locator(".prose--tutorial pre").first();
    const colors = await code.evaluate((element) => {
      const rgb = (value: string) =>
        value
          .match(/[\d.]+/g)
          ?.slice(0, 3)
          .map(Number) ?? [0, 0, 0];
      const linear = (channel: number) => {
        const value = channel / 255;
        return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
      };
      const luminance = (color: number[]) =>
        0.2126 * linear(color[0]!) + 0.7152 * linear(color[1]!) + 0.0722 * linear(color[2]!);
      const backgroundColor = getComputedStyle(element).backgroundColor;
      const background = luminance(rgb(backgroundColor));
      const tokens = [...element.querySelectorAll("code span[style]")].map((token) => {
        const foreground = luminance(rgb(getComputedStyle(token).color));
        return {
          classes: (token as HTMLElement).getAttribute("style") ?? "",
          contrast: (Math.max(foreground, background) + 0.05) / (Math.min(foreground, background) + 0.05),
        };
      });
      return { backgroundColor, tokens };
    });
    expect(colors.backgroundColor).toBe("rgb(255, 255, 255)");
    expect(colors.tokens.length).toBeGreaterThan(2);
    expect(new Set(colors.tokens.map((token) => token.classes)).size).toBeGreaterThanOrEqual(2);
    expect(Math.min(...colors.tokens.map((token) => token.contrast))).toBeGreaterThanOrEqual(4.5);
    if (route.includes("async-await-en-practica")) {
      const plainOutput = page.locator(".prose--tutorial pre:not(:has(.code-toolbar)) code").first();
      await expect(plainOutput).toBeVisible();
      await expect(plainOutput).toContainText("dentro: 10");
      const plainBlock = plainOutput.locator("..");
      await page.locator("#theme-toggle").click();
      await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
      await page.waitForFunction(() => document.documentElement.dataset.theme === "dark");
      const darkStyle = await plainBlock.evaluate((element) => {
        const pre = getComputedStyle(element);
        const code = getComputedStyle(element.querySelector("code")!);
        return { background: pre.backgroundColor, color: code.color };
      });
      expect(darkStyle.background).toBe("rgb(17, 21, 28)");
      expect(darkStyle.color).toBe("rgb(139, 233, 253)");
      if (captures) {
        await page.setViewportSize({ width: 1440, height: 1000 });
        await plainBlock.scrollIntoViewIfNeeded();
        await page.screenshot({ path: `${captures}/plain-output-1440-dark.png` });
        await page.setViewportSize({ width: 320, height: 844 });
        await plainBlock.scrollIntoViewIfNeeded();
        await page.screenshot({ path: `${captures}/plain-output-320-dark.png` });
      }

      await page.locator("#theme-toggle").click();
      await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
      await page.waitForFunction(() => document.documentElement.dataset.theme === "light");
      const lightStyle = await plainBlock.evaluate((element) => {
        const pre = getComputedStyle(element);
        const code = getComputedStyle(element.querySelector("code")!);
        const background = [255, 255, 255];
        const foreground = code.color
          .match(/[\d.]+/g)
          ?.slice(0, 3)
          .map(Number) ?? [0, 0, 0];
        const linear = (channel: number) => {
          const value = channel / 255;
          return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
        };
        const luminance = (color: number[]) =>
          0.2126 * linear(color[0]!) + 0.7152 * linear(color[1]!) + 0.0722 * linear(color[2]!);
        const bg = luminance(background);
        const fg = luminance(foreground);
        return {
          padding: pre.padding,
          borderWidth: pre.borderTopWidth,
          contrast: (Math.max(bg, fg) + 0.05) / (Math.min(bg, fg) + 0.05),
          background: pre.backgroundColor,
          color: code.color,
        };
      });
      expect(lightStyle.padding).toBe("16px 20px");
      expect(lightStyle.background).toBe("rgb(255, 255, 255)");
      expect(lightStyle.borderWidth).toBe("1px");
      expect(lightStyle.contrast).toBeGreaterThanOrEqual(4.5);
      expect(lightStyle.color).not.toBe("rgb(26, 26, 46)");
      await page.setViewportSize({ width: 1440, height: 1000 });
      if (captures) {
        await plainBlock.scrollIntoViewIfNeeded();
        await page.screenshot({ path: `${captures}/plain-output-1440-light.png` });
      }
      await page.setViewportSize({ width: 320, height: 844 });
      if (captures) {
        await plainBlock.scrollIntoViewIfNeeded();
        await page.screenshot({ path: `${captures}/plain-output-320-light.png` });
      }
      await expect(plainBlock).toHaveCSS("overflow-x", "hidden");
      await expect(plainBlock.locator("code")).toBeVisible();
      expect(await page.locator("html").evaluate((element) => element.scrollWidth)).toBeLessThanOrEqual(320);
    } else if (route.includes("que-es-javascript")) {
      const plainOutput = page.locator(".prose--tutorial pre:not(:has(.code-toolbar)) code").first();
      await expect(plainOutput).toBeVisible();
      await expect(plainOutput).toHaveCSS("color", "rgb(92, 71, 13)");
      const plainStyle = await plainOutput.locator("..").evaluate((element) => ({
        background: getComputedStyle(element).backgroundColor,
        color: getComputedStyle(element.querySelector("code")!).color,
      }));
      expect(plainStyle.background).toBe("rgb(255, 255, 255)");
      expect(plainStyle.color).toBe("rgb(92, 71, 13)");
    }
    const controlContrast = await code.evaluate((element) => {
      const contrast = (foreground: string, background: string) => {
        const luminance = (color: string) => {
          const channels = color
            .match(/[\d.]+/g)
            ?.slice(0, 3)
            .map(Number) ?? [0, 0, 0];
          const linear = (channel: number) => {
            const value = channel / 255;
            return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
          };
          return 0.2126 * linear(channels[0]!) + 0.7152 * linear(channels[1]!) + 0.0722 * linear(channels[2]!);
        };
        const first = luminance(foreground);
        const second = luminance(background);
        return (Math.max(first, second) + 0.05) / (Math.min(first, second) + 0.05);
      };
      const toolbar = element.querySelector(".code-toolbar")!;
      const label = toolbar.querySelector(".code-language-label")!;
      const button = toolbar.querySelector(".code-copy-button")!;
      return {
        label: contrast(getComputedStyle(label).color, getComputedStyle(toolbar).backgroundColor),
        copy: contrast(getComputedStyle(button).color, getComputedStyle(button).backgroundColor),
      };
    });
    expect(controlContrast.label, "light code-language label contrast").toBeGreaterThanOrEqual(4.5);
    expect(controlContrast.copy, "light copy-control contrast").toBeGreaterThanOrEqual(4.5);
    if (captures) {
      await code.scrollIntoViewIfNeeded();
      await page.screenshot({
        path: `${captures}/${route.includes("que-es-javascript") ? "bash" : "javascript"}-code-1440-light.png`,
      });
    }
    await expect(code.locator(".code-copy-button")).toBeVisible();
    await page.setViewportSize({ width: 320, height: 844 });
    expect(await page.locator("html").evaluate((element) => element.scrollWidth)).toBeLessThanOrEqual(320);
  }
  expect(errors).toEqual([]);
});

test("modified tutorial links keep their native destination", async ({ page }) => {
  await page.addInitScript(() =>
    localStorage.setItem(
      "fjp-consent",
      JSON.stringify({ version: 1, analytics: false, videos: false, expiresAt: Date.now() + 86400000 }),
    ),
  );
  await page.goto("/es/tutoriales/");
  const { lessonLink } = await findLessonInIndex(page, "El event loop: el modelo mental que lo cambia todo");
  const indexUrl = page.url();
  const popupPromise = page.context().waitForEvent("page");
  await lessonLink.click({ modifiers: ["Control"] });
  const popup = await popupPromise;
  await expect(popup).toHaveURL(/\/es\/tutoriales\/el-event-loop-el-modelo-mental\/?$/);
  await expect(popup.locator("[data-editor-tutorial-reading] h1")).toHaveText(
    "# El event loop: el modelo mental que lo cambia todo",
  );
  await expect(page).toHaveURL(indexUrl);
});

test("tutorial reading links use native history between the list and course neighbors", async ({ page }) => {
  await page.addInitScript(() =>
    localStorage.setItem(
      "fjp-consent",
      JSON.stringify({ version: 1, analytics: false, videos: false, expiresAt: Date.now() + 86400000 }),
    ),
  );
  await page.goto("/es/tutoriales/");
  const { lessonLink, pagesAdvanced } = await findLessonInIndex(
    page,
    "El event loop: el modelo mental que lo cambia todo",
  );
  const indexUrl = page.url();
  await expect(lessonLink).toHaveAttribute("href", "/es/tutoriales/el-event-loop-el-modelo-mental");
  await lessonLink.click();
  await expect(page.locator("[data-editor-tutorial-reading] h1")).toHaveText(
    "# El event loop: el modelo mental que lo cambia todo",
  );
  const nextLesson = page.locator("[data-tutorial-navigation] a").filter({ hasText: "Callbacks y promesas" });
  await expect(nextLesson).toHaveAttribute("href", "/es/tutoriales/callbacks-y-promesas");
  await nextLesson.click();
  await expect(page).toHaveURL(/\/es\/tutoriales\/callbacks-y-promesas\/?$/);
  await page.goBack();
  await expect(page).toHaveURL(/\/es\/tutoriales\/el-event-loop-el-modelo-mental\/?$/);
  await expect(page.locator("[data-editor-tutorial-reading] h1")).toHaveText(
    "# El event loop: el modelo mental que lo cambia todo",
  );
  await page.goBack();
  await expect(page).toHaveURL(indexUrl);
  await expect(page.locator(".editor-publications-index__list")).toBeVisible();
  for (let back = 0; back < pagesAdvanced; back++) await page.goBack();
  await expect(page).toHaveURL(/\/es\/tutoriales\/$/);
  await expect(page.locator(".editor-publications-index__list")).toBeVisible();
});
