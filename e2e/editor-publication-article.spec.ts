import { expect, test, type Locator } from "./fixtures";

const captures = process.env.CAPTURE_DIR;

async function recordTextContrast(failures: string[], locator: Locator, label: string): Promise<void> {
  const { ratio, foreground, background } = await locator.evaluate((element) => {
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
    const foregroundColor = getComputedStyle(element).color;
    let ancestor: Element | null = element;
    let backgroundColor = "rgb(255, 255, 255)";
    while (ancestor) {
      const candidate = getComputedStyle(ancestor).backgroundColor;
      if (parseColor(candidate)[3] > 0) {
        backgroundColor = candidate;
        break;
      }
      ancestor = ancestor.parentElement;
    }
    const light = luminance(parseColor(foregroundColor));
    const dark = luminance(parseColor(backgroundColor));
    return {
      ratio: (Math.max(light, dark) + 0.05) / (Math.min(light, dark) + 0.05),
      foreground: foregroundColor,
      background: backgroundColor,
    };
  });
  if (ratio < 4.5) failures.push(`${label}: ${foreground} on ${background} has ${ratio.toFixed(2)}:1 contrast`);
}

test("article summary is a frontmatter row without entering Pagefind body", async ({ page }) => {
  for (const [route, width] of [
    ["/es/publicaciones/historia-de-la-informatica-1/", 320],
    ["/en/posts/history-of-computing-1/", 1440],
  ] as const) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(route);
    if ((await page.locator("html").getAttribute("data-theme")) !== "dark") {
      await page.locator("#theme-toggle").click();
      await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
      await page.waitForFunction(() =>
        document.getAnimations().every((animation) => animation.playState !== "running"),
      );
    }
    const article = page.locator("[data-editor-publication-article]");
    const masthead = article.locator(".editor-publication-article__masthead");
    const excerpt = masthead.locator(".frontmatter__row--wide dd");
    const title = masthead.locator("h1");
    const description = await page.locator('meta[name="description"]').getAttribute("content");
    await expect(excerpt).toHaveText(description!);
    const order = await masthead.evaluate((element) => {
      const positions = ["h1", ".editor-publication-article__frontmatter"].map(
        (selector) => element.querySelector(selector)!.getBoundingClientRect().top,
      );
      return positions;
    });
    expect(order[0]).toBeLessThan(order[1]);
    await expect(masthead.locator(".frontmatter__row--wide dt")).toHaveText(
      route.startsWith("/es/") ? "Resumen" : "Summary",
    );
    await expect(excerpt).toHaveAttribute("data-pagefind-ignore", "");
    await expect(page.locator("[data-pagefind-body]")).toHaveCount(1);
    await expect(article.locator(".prose--article")).toBeVisible();
    if (captures) await page.screenshot({ path: `${captures}/article-excerpt-${width}-dark.png` });
    await page.locator("#theme-toggle").click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    await page.waitForFunction(() => document.getAnimations().every((animation) => animation.playState !== "running"));
    if (captures) await page.screenshot({ path: `${captures}/article-excerpt-${width}-light.png` });
    const styles = await excerpt.evaluate((element) => {
      const style = getComputedStyle(element);
      return {
        color: style.color,
        fontSize: style.fontSize,
        lineHeight: style.lineHeight,
        marginBlockEnd: style.marginBlockEnd,
        width: element.getBoundingClientRect().width,
        dateWidth: element.closest(".editor-publication-article__frontmatter")!.getBoundingClientRect().width,
        maxInlineSize: style.maxInlineSize,
        text: element.textContent?.trim(),
      };
    });
    await page.goto("/es/tutoriales/el-event-loop-el-modelo-mental/");
    const tutorialStyles = await page.locator(".frontmatter__row--wide dd").evaluate((element) => {
      const style = getComputedStyle(element);
      return {
        color: style.color,
        fontSize: style.fontSize,
        lineHeight: style.lineHeight,
        marginBlockEnd: style.marginBlockEnd,
      };
    });
    expect({
      color: styles.color,
      fontSize: styles.fontSize,
      lineHeight: styles.lineHeight,
      marginBlockEnd: styles.marginBlockEnd,
    }).toEqual(tutorialStyles);
    expect(styles.text).toBe(description);
    expect(styles.width).toBeLessThanOrEqual(styles.dateWidth);
    expect(styles.width).toBeLessThanOrEqual(width);
  }
});

test("article H1 marker and line measure match the Tutoriales reading title", async ({ page }) => {
  for (const width of [320, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/es/tutoriales/el-event-loop-el-modelo-mental/");
    const tutorialHeading = page.locator(".editor-tutorial-reading__masthead h1");
    const tutorialWidth = await tutorialHeading.evaluate(
      (heading) => heading.parentElement!.getBoundingClientRect().width,
    );

    await page.goto("/es/publicaciones/historia-de-la-informatica-1/");
    const articleHeading = page.locator(".editor-publication-article__masthead h1");
    await expect(articleHeading).toHaveText("# Historia de la informática (I)");
    await expect(page.locator('[data-pagefind-meta="title"]')).toHaveText("Historia de la informática (I)");
    const articleMetrics = await articleHeading.evaluate((heading) => ({
      width: heading.getBoundingClientRect().width,
      marker: heading.querySelector(".heading__marker")?.textContent?.trim(),
      markerIgnored: heading.querySelector(".heading__marker")?.hasAttribute("data-pagefind-ignore"),
    }));
    expect(articleMetrics.width).toBeCloseTo(tutorialWidth, 0);
    expect(articleMetrics.marker).toBe("#");
    expect(articleMetrics.markerIgnored).toBe(true);
    await expect(page.getByRole("heading", { level: 1, name: "Historia de la informática (I)" })).toBeVisible();
    if (captures) await page.screenshot({ path: `${captures}/article-h1-${width}-dark.png` });
  }
});

test("article prose measure is 84ch at every breakpoint", async ({ page }) => {
  for (const width of [320, 991, 992, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/es/publicaciones/historia-de-la-informatica-1/");
    const body = page.locator(".prose--article");
    const metrics = await body.evaluate((element) => {
      const style = getComputedStyle(element);
      const probe = document.createElement("span");
      probe.style.cssText = `position:absolute;visibility:hidden;font:${style.font};inline-size:84ch`;
      document.body.append(probe);
      const expected = probe.getBoundingClientRect().width;
      probe.remove();
      return {
        maxInlineSize: Number.parseFloat(style.maxInlineSize),
        expected,
        width: element.getBoundingClientRect().width,
      };
    });
    expect(metrics.maxInlineSize).toBeCloseTo(metrics.expected, 0);
    expect(metrics.width).toBeLessThanOrEqual(metrics.expected);
    expect(await page.locator("html").evaluate((html) => html.scrollWidth)).toBeLessThanOrEqual(width);
  }
});

test("article frontmatter matches the Tutoriales metadata treatment", async ({ page }) => {
  for (const width of [320, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/es/tutoriales/el-event-loop-el-modelo-mental/");
    const tutorialBox = page.locator(".editor-tutorial-reading__frontmatter .frontmatter");
    await expect(tutorialBox.locator("time").first()).toHaveAttribute("datetime", /^2026-11-18T/);
    const reference = await tutorialBox.evaluate((element) => {
      const style = getComputedStyle(element);
      const label = element.querySelector("dt")!.getBoundingClientRect();
      const value = element.querySelector("dd")!.getBoundingClientRect();
      return {
        paddingBlock: style.paddingBlock,
        paddingInline: style.paddingInline,
        borderBlockStart: style.borderBlockStartWidth,
        borderInlineEnd: style.borderInlineEndWidth,
        background: style.backgroundColor,
        labelWidth: label.width,
        valueOffset: value.left - element.getBoundingClientRect().left,
        boxWidth: element.getBoundingClientRect().width,
        proseWidth: document.querySelector(".prose--tutorial")!.getBoundingClientRect().width,
      };
    });
    expect(reference.boxWidth).toBeCloseTo(reference.proseWidth, 0);
    await page.goto("/es/publicaciones/historia-de-la-informatica-1/");
    const articleBox = page.locator(".editor-publication-article__frontmatter .frontmatter");
    await expect(articleBox.locator("time").first()).toHaveAttribute("datetime", /^2017-10-18T/);
    await expect(articleBox.locator("time").first()).toHaveText("18 oct 2017");
    const articleMetrics = await articleBox.evaluate((element) => {
      const style = getComputedStyle(element);
      const label = element.querySelector("dt")!.getBoundingClientRect();
      const value = element.querySelector("dd")!.getBoundingClientRect();
      return {
        paddingBlock: style.paddingBlock,
        paddingInline: style.paddingInline,
        borderBlockStart: style.borderBlockStartWidth,
        borderInlineEnd: style.borderInlineEndWidth,
        background: style.backgroundColor,
        labelWidth: label.width,
        valueOffset: value.left - element.getBoundingClientRect().left,
        boxWidth: element.getBoundingClientRect().width,
        proseWidth: document.querySelector(".prose--article")!.getBoundingClientRect().width,
      };
    });
    expect(articleMetrics.boxWidth).toBeCloseTo(articleMetrics.proseWidth, 0);
    const { boxWidth: _tutorialBoxWidth, proseWidth: _tutorialProseWidth, ...tutorialStyle } = reference;
    const { boxWidth: _articleBoxWidth, proseWidth: _articleProseWidth, ...articleStyle } = articleMetrics;
    expect(articleStyle).toEqual(tutorialStyle);
  }
});

test("article prose typography and heading markers match Tutoriales", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  for (const width of [320, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/es/tutoriales/el-event-loop-el-modelo-mental/");
    const tutorialBody = page.locator(".prose--tutorial");
    const tutorialMetrics = await tutorialBody.evaluate((body) => {
      const heading = body.querySelector("h3")!;
      const style = getComputedStyle(body);
      const headingStyle = getComputedStyle(heading);
      return {
        width: body.getBoundingClientRect().width,
        fontSize: style.fontSize,
        lineHeight: style.lineHeight,
        heading: {
          fontSize: headingStyle.fontSize,
          fontWeight: headingStyle.fontWeight,
          lineHeight: headingStyle.lineHeight,
          marginBlockStart: headingStyle.marginBlockStart,
          marginBlockEnd: headingStyle.marginBlockEnd,
          marker: getComputedStyle(heading, "::before").content,
        },
      };
    });
    // A post with a real h3 subsection, matching the tutorial h3 above:
    // section-only posts have no h3 to compare against.
    await page.goto("/es/publicaciones/lo-que-he-aprendido-curso-git/");
    const articleBody = page.locator(".prose--article");
    const articleMetrics = await articleBody.evaluate((body) => {
      const heading = body.querySelector("h3")!;
      const style = getComputedStyle(body);
      const headingStyle = getComputedStyle(heading);
      return {
        width: body.getBoundingClientRect().width,
        fontSize: style.fontSize,
        lineHeight: style.lineHeight,
        heading: {
          fontSize: headingStyle.fontSize,
          fontWeight: headingStyle.fontWeight,
          lineHeight: headingStyle.lineHeight,
          marginBlockStart: headingStyle.marginBlockStart,
          marginBlockEnd: headingStyle.marginBlockEnd,
          marker: getComputedStyle(heading, "::before").content,
        },
      };
    });
    const { width: _tutorialWidth, ...tutorialTypography } = tutorialMetrics;
    const { width: _articleWidth, ...articleTypography } = articleMetrics;
    expect(articleTypography).toEqual(tutorialTypography);
    expect(await page.locator("html").evaluate((html) => html.scrollWidth)).toBeLessThanOrEqual(width);
    if (captures) await page.screenshot({ path: `${captures}/article-prose-${width}-dark.png` });
    await page.locator("#theme-toggle").click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    await page.waitForFunction(() => document.getAnimations().every((animation) => animation.playState !== "running"));
    if (captures) await page.screenshot({ path: `${captures}/article-prose-${width}-light.png` });
    await page.locator("#theme-toggle").click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await page.waitForFunction(() => document.getAnimations().every((animation) => animation.playState !== "running"));
  }
  expect(errors).toEqual([]);
});

test("article category frontmatter matches the Tutorials frontmatter row at mobile and desktop sizes", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  const readFrontmatter = async (boxSelector: string) =>
    page.locator(boxSelector).evaluate((box) => {
      const label = [...box.querySelectorAll("dt")].find((item) => item.textContent?.trim() === "Categoría")!;
      const row = label.parentElement!;
      const value = row.querySelector("dd")!;
      const boxStyle = getComputedStyle(box);
      const rowStyle = getComputedStyle(row);
      return {
        boxWidth: box.getBoundingClientRect().width,
        boxBorders: [
          boxStyle.borderBlockStartWidth,
          boxStyle.borderInlineEndWidth,
          boxStyle.borderBlockEndWidth,
          boxStyle.borderInlineStartWidth,
        ],
        boxPadding: [boxStyle.paddingBlock, boxStyle.paddingInline],
        background: boxStyle.backgroundColor,
        rowDisplay: rowStyle.display,
        rowColumns: rowStyle.gridTemplateColumns,
        rowGap: rowStyle.columnGap,
        labelWidth: label.getBoundingClientRect().width,
        labelFontSize: getComputedStyle(label).fontSize,
        labelColor: getComputedStyle(label).color,
        valueOffset: value.getBoundingClientRect().x - box.getBoundingClientRect().x,
        linkFontSize: getComputedStyle(value.querySelector("a")!).fontSize,
        linkColor: getComputedStyle(value.querySelector("a")!).color,
      };
    });

  for (const width of [320, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    for (const theme of ["dark", "light"] as const) {
      await page.goto("/es/tutoriales/el-event-loop-el-modelo-mental/");
      if ((await page.locator("html").getAttribute("data-theme")) !== theme) {
        await page.locator("#theme-toggle").click();
        await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
      }
      await expect(page.locator(".editor-metadata")).toHaveCount(0);
      const tutorialCategory = page
        .locator(".editor-tutorial-reading__frontmatter dt")
        .filter({ hasText: "Categoría" })
        .locator("xpath=..");
      await expect(tutorialCategory.locator("dd a").first()).toHaveAttribute("href", /^\/es\/categorias\//);
      const tutorialMetrics = await readFrontmatter(".editor-tutorial-reading__frontmatter .frontmatter");

      await page.goto("/es/publicaciones/historia-de-la-informatica-1/");
      if ((await page.locator("html").getAttribute("data-theme")) !== theme) {
        await page.locator("#theme-toggle").click();
        await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
      }
      await expect(page.locator(".editor-metadata")).toHaveCount(0);
      const articleCategory = page
        .locator(".editor-publication-article__frontmatter dt")
        .filter({ hasText: "Categoría" })
        .locator("xpath=..");
      await expect(articleCategory.locator("dd a")).toHaveAttribute("href", "/es/categorias/historia");
      const articleMetrics = await readFrontmatter(".editor-publication-article__frontmatter .frontmatter");

      const { boxWidth: _tutorialWidth, rowColumns: tutorialColumns, ...tutorialStyle } = tutorialMetrics;
      const { boxWidth: _articleWidth, rowColumns: articleColumns, ...articleStyle } = articleMetrics;
      expect(articleStyle).toEqual(tutorialStyle);
      expect(articleColumns.split(" ")[0]).toBe(tutorialColumns.split(" ")[0]);
      expect(articleMetrics.boxWidth).toBeCloseTo(tutorialMetrics.boxWidth, 0);
    }
  }
  expect(errors).toEqual([]);
});

for (const [route, title, translatedRoute] of [
  [
    "/es/publicaciones/historia-de-la-informatica-1/",
    "Historia de la informática (I)",
    "/en/posts/history-of-computing-1",
  ],
  ["/en/posts/history-of-computing-1/", "History of Computing (I)", "/es/publicaciones/historia-de-la-informatica-1"],
] as const) {
  test(`${route} renders the article in the editor shell and preserves its translation`, async ({ page }) => {
    const errors: string[] = [];
    const contrastFailures: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.goto(route);

    await expect(page.locator(".editor-shell__buffer")).toBeVisible();
    const article = page.locator("[data-editor-publication-article]");
    await expect(article).toBeVisible();
    const categorySection = article.locator(".editor-publication-article__frontmatter .frontmatter");
    const isEnglish = route.startsWith("/en/");
    await expect(categorySection).toHaveAttribute("aria-label", isEnglish ? "Metadata" : "Metadatos");
    await expect(article.locator(".editor-metadata")).toHaveCount(0);
    await expect(categorySection.locator("dl dt").last()).toHaveText(isEnglish ? "Last change" : "Último cambio");
    const categoryValues = categorySection.locator("dl dd a[href]");
    expect(await categoryValues.count()).toBeGreaterThan(0);
    await expect(categoryValues.first()).toHaveAttribute(
      "href",
      isEnglish ? /^\/en\/categories\// : /^\/es\/categorias\//,
    );
    expect(
      await page
        .locator(".editor-shell")
        .evaluate((shell) => shell.matches(".editor-shell:has([data-editor-publication-article])")),
    ).toBe(true);
    await expect(article.locator("h1")).toHaveCount(1);
    await expect(article.locator("h1")).toHaveText(`# ${title}`);
    await expect(article.locator(".editor-publication-article__frontmatter time").first()).toHaveAttribute(
      "datetime",
      /^2017-10-18T/,
    );
    await expect(article.locator(".editor-publication-article__masthead__banner")).toHaveCount(0);
    await expect(article.locator(".editor-publication-article__masthead time").first()).toHaveAttribute(
      "datetime",
      /^2017-10-18T/,
    );
    await expect(article.locator(".editor-publication-article__frontmatter")).toContainText(
      isEnglish ? "Oct 18, 2017" : "18 oct 2017",
    );
    await expect(page.locator("meta[property='og:image']")).toHaveAttribute("content", /^https:\/\//);
    await expect(page.locator("meta[name='twitter:image']")).toHaveAttribute("content", /^https:\/\//);
    await expect(article.locator("[data-pagefind-meta='title']")).toHaveText(title);
    await expect(page.locator("[data-pagefind-body]")).toHaveCount(1);
    await expect(article.locator(".breadcrumbs")).toHaveAttribute("data-pagefind-ignore", "");
    await expect(categorySection).not.toHaveAttribute("data-pagefind-ignore");
    await expect(article.locator(".share")).toHaveAttribute("data-pagefind-ignore", "");
    const languageSwitch = page.locator(".editor-shell__language a");
    await expect(languageSwitch).toHaveAttribute("href", translatedRoute);
    await expect(page.locator("link[rel='canonical']")).toHaveAttribute("href", `https://fjp.es${route}`);
    await expect(page.locator("link[rel='alternate'][hreflang]")).toHaveCount(2);
    await expect(page.locator("link[rel='alternate'][type='application/rss+xml']")).toHaveCount(
      route.startsWith("/en/") ? 2 : 3,
    );
    await expect(page.locator("meta[property='og:image']")).toHaveAttribute("content", /^https:\/\//);
    await expect(page.locator("meta[name='twitter:image']")).toHaveAttribute("content", /^https:\/\//);
    await expect(page.locator("link[rel='preload'][as='image']")).toHaveCount(0);
    const routedSlug = route.split("/").filter(Boolean).at(-1);
    expect(routedSlug).toBeTruthy();
    await expect(page.locator(".editor-statusline")).toContainText(`${routedSlug}.md`);
    await expect(page.locator(".editor-statusline")).not.toContainText("undefined.md");
    const schemas = await page.locator("script[type='application/ld+json']").allTextContents();
    expect(schemas.some((schema) => JSON.parse(schema)["@type"] === "BlogPosting")).toBe(true);
    await expect(article.locator(".prose--article h2").first()).toHaveAttribute("id", /.+/);
    await expect(article.locator(".prose--article a[href^='https://']").first()).toBeVisible();
    const articleLinks = article.locator(".prose--article a[href]");
    const linkStyles = await articleLinks.evaluateAll((links) =>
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
    expect(linkStyles.length).toBeGreaterThan(0);
    const getExpectedAccent = async () =>
      article.evaluate((element) => {
        const probe = document.createElement("span");
        probe.style.color = "var(--editor-accent)";
        element.append(probe);
        const color = getComputedStyle(probe).color;
        probe.remove();
        return color;
      });
    const expectedAccent = await getExpectedAccent();
    expect(
      linkStyles.every(
        ({ decoration, color, decorationColor }) =>
          decoration.includes("underline") && decorationColor === color && color === expectedAccent,
      ),
    ).toBe(true);
    const categoryLinks = categorySection.locator("dl dd a[href]");
    const assertCategoryLinksUseAccent = async (accent: string) => {
      const categoryStyles = await categoryLinks.evaluateAll((links) =>
        links.map((link) => {
          const style = getComputedStyle(link);
          return { color: style.color, line: style.textDecorationLine, decoration: style.textDecorationColor };
        }),
      );
      expect(categoryStyles.length).toBeGreaterThan(0);
      expect(
        categoryStyles.every(
          ({ color, line, decoration }) => color === accent && line.includes("underline") && decoration === color,
        ),
      ).toBe(true);
    };
    await assertCategoryLinksUseAccent(expectedAccent);
    const footerTreatment = await article.evaluate((element) => {
      const share = element.querySelector<HTMLElement>(".share")!;
      const shareHeading = share.querySelector<HTMLElement>("h2")!;
      const shareTitle = shareHeading;
      const shareTitleStyle = getComputedStyle(shareTitle);
      return {
        shareMarker: shareHeading.querySelector(".heading__marker")?.textContent?.trim(),
        shareHeadingDisplay: getComputedStyle(shareHeading).display,
        shareRule: getComputedStyle(share).borderBlockStartWidth,
        shareTitleTransform: shareTitleStyle.textTransform,
        shareTitleBackground: shareTitleStyle.backgroundColor,
        shareTitlePadding: shareTitleStyle.padding,
      };
    });
    expect(footerTreatment).toEqual({
      shareMarker: "##",
      shareHeadingDisplay: "block",
      shareRule: "1px",
      shareTitleTransform: "none",
      shareTitleBackground: "rgba(0, 0, 0, 0)",
      shareTitlePadding: "0px",
    });
    expect(await page.locator("html").evaluate((html) => html.scrollWidth)).toBeLessThanOrEqual(1440);
    const articleSchema = (await page.locator("script[type='application/ld+json']").allTextContents())
      .map((schema) => JSON.parse(schema))
      .find((schema) => schema["@type"] === "BlogPosting");
    expect(articleSchema.image).toBeTruthy();
    const routeName = route.split("/").filter(Boolean).slice(0, 2).join("-");
    const currentTab = page.locator(".editor-toolbar__tabs .editor-toolbar__tab[aria-current='page']");
    const desktopRailLabel = page.locator(".editor-shell__rail .editor-explorer__file--named").first();
    const desktopContact = page.locator(".editor-contacts a").first();
    const breadcrumbs = page.locator(".breadcrumbs a").first();
    for (const chromeLink of [currentTab, desktopRailLabel, desktopContact, breadcrumbs]) {
      await expect(chromeLink).toHaveCSS("transition-property", "none");
    }
    await recordTextContrast(contrastFailures, desktopRailLabel, "desktop explorer filename in dark theme");
    await recordTextContrast(contrastFailures, currentTab, "desktop active tab in dark theme");
    await recordTextContrast(contrastFailures, breadcrumbs, "desktop breadcrumb in dark theme");
    if (captures) await page.screenshot({ path: `${captures}/${routeName}-1440-dark.png`, fullPage: true });
    await page.locator("#theme-toggle").click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    await page.waitForFunction(() => document.getAnimations().every((animation) => animation.playState !== "running"));
    await assertCategoryLinksUseAccent(await getExpectedAccent());
    await recordTextContrast(contrastFailures, desktopRailLabel, "desktop explorer filename in light theme");
    await recordTextContrast(contrastFailures, currentTab, "desktop active tab in light theme");
    await recordTextContrast(contrastFailures, breadcrumbs, "desktop breadcrumb in light theme");
    if (captures) await page.screenshot({ path: `${captures}/${routeName}-1440-light.png`, fullPage: true });
    await page.setViewportSize({ width: 320, height: 844 });
    expect(await page.locator("html").evaluate((html) => html.scrollWidth)).toBeLessThanOrEqual(320);
    await page.waitForFunction(() => document.getAnimations().every((animation) => animation.playState !== "running"));
    if (captures)
      await page.screenshot({ path: `${captures}/${routeName}-article-masthead-320-light.png`, fullPage: true });
    await page.locator("#theme-toggle").click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await page.waitForFunction(() => document.getAnimations().every((animation) => animation.playState !== "running"));
    if (captures)
      await page.screenshot({ path: `${captures}/${routeName}-article-masthead-320-dark.png`, fullPage: true });
    await page.locator("#theme-toggle").click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    await page.waitForFunction(() => document.getAnimations().every((animation) => animation.playState !== "running"));
    const mobileExplorer = page.locator(".editor-mobile-explorer");
    await mobileExplorer.locator("summary").click();
    const mobileRailLabel = mobileExplorer.locator(".editor-explorer__file--named").first();
    await recordTextContrast(contrastFailures, mobileRailLabel, "mobile explorer filename in light theme");
    await recordTextContrast(contrastFailures, currentTab, "mobile active tab in light theme");
    await recordTextContrast(contrastFailures, breadcrumbs, "mobile breadcrumb in light theme");
    if (captures) await page.screenshot({ path: `${captures}/${routeName}-320-light.png`, fullPage: true });
    await page.locator("#theme-toggle").click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await recordTextContrast(contrastFailures, mobileRailLabel, "mobile explorer filename in dark theme");
    await recordTextContrast(contrastFailures, currentTab, "mobile active tab in dark theme");
    await recordTextContrast(contrastFailures, breadcrumbs, "mobile breadcrumb in dark theme");
    if (captures) await page.screenshot({ path: `${captures}/${routeName}-320-dark.png`, fullPage: true });
    expect(contrastFailures).toEqual([]);
    expect(errors).toEqual([]);
  });
}

test("article prose and closure links retain AAA contrast throughout theme transitions", async ({ page }) => {
  const captures = process.env.CAPTURE_DIR;
  const minima: string[] = [];
  const failures: string[] = [];
  for (const [route, language] of [
    ["/es/publicaciones/historia-de-la-informatica-1/", "es"],
    ["/en/posts/history-of-computing-1/", "en"],
  ] as const) {
    for (const width of [1440, 320]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(route);
      const links = page.locator(
        ".editor-publication-article__frontmatter a[href], .editor-publication-article .share a[href]",
      );
      const proseLinks = page.locator(".prose--article a[href]");
      await expect(links.first()).toBeVisible();
      await expect(proseLinks.first()).toBeVisible();
      for (const [from, to] of [
        ["dark", "light"],
        ["light", "dark"],
      ] as const) {
        if ((await page.locator("html").getAttribute("data-theme")) !== from) {
          await page.locator("#theme-toggle").click();
          await expect(page.locator("html")).toHaveAttribute("data-theme", from);
          await page.waitForFunction(() =>
            document.getAnimations().every((animation) => animation.playState !== "running"),
          );
        }
        const measureLinks = async (group: Locator) =>
          group.evaluateAll((elements) => {
            const luminance = (color: string): number => {
              const channels = color
                .match(/[\d.]+/g)!
                .slice(0, 3)
                .map(Number)
                .map((channel) => {
                  const normalized = channel / 255;
                  return normalized <= 0.04045 ? normalized / 12.92 : ((normalized + 0.055) / 1.055) ** 2.4;
                });
              return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
            };
            return elements.map((element) => {
              const style = getComputedStyle(element);
              const foreground = style.color;
              let ancestor: Element | null = element;
              let background = "rgb(255, 255, 255)";
              while (ancestor) {
                const candidate = getComputedStyle(ancestor).backgroundColor;
                if (Number(candidate.match(/[\d.]+/g)?.[3] ?? 1) > 0) {
                  background = candidate;
                  break;
                }
                ancestor = ancestor.parentElement;
              }
              const first = luminance(foreground);
              const second = luminance(background);
              return {
                color: foreground,
                ratio: (Math.max(first, second) + 0.05) / (Math.min(first, second) + 0.05),
                transitionDurations: style.transitionDuration.split(",").map((duration) => duration.trim()),
              };
            });
          });
        const checkContrast = async (label: string): Promise<void> => {
          const measurements = await measureLinks(links);
          const minimum = Math.min(...measurements.map(({ ratio }) => ratio));
          minima.push(`${language} ${width}px ${label}: ${minimum.toFixed(2)}:1`);
          if (minimum < 7) failures.push(`${language} ${width}px ${label}: ${minimum.toFixed(2)}:1`);
          if (
            measurements.some(({ transitionDurations }) => transitionDurations.some((duration) => duration !== "0s"))
          ) {
            failures.push(`${language} ${width}px ${label}: closure-link transition is not disabled`);
          }
        };
        const checkProsePalette = async (label: string): Promise<void> => {
          const expectedAccent = await page.locator(".editor-publication-article").evaluate((element) => {
            const probe = document.createElement("span");
            probe.style.color = "var(--editor-accent)";
            element.append(probe);
            const color = getComputedStyle(probe).color;
            probe.remove();
            return color;
          });
          const styles = await measureLinks(proseLinks);
          if (
            styles.some(
              ({ color, ratio, transitionDurations }) =>
                color !== expectedAccent || ratio < 7 || transitionDurations[0] !== "0s",
            )
          ) {
            failures.push(`${language} ${width}px ${label}: prose link color is not immediate AAA destination accent`);
          }
          if (
            styles.some(({ transitionDurations }) => !transitionDurations.at(-1) || transitionDurations.at(-1) === "0s")
          ) {
            failures.push(`${language} ${width}px ${label}: prose link interaction transition was removed`);
          }
          minima.push(
            `${language} ${width}px prose ${label}: ${Math.min(...styles.map(({ ratio }) => ratio)).toFixed(2)}:1`,
          );
        };
        await checkContrast(`${from} settled`);
        await checkProsePalette(`${from} settled`);
        await page.locator("#theme-toggle").click();
        await expect(page.locator("html")).toHaveAttribute("data-theme", to);
        const target = page.locator(".share");
        await target.scrollIntoViewIfNeeded();
        for (const frame of ["start", "middle", "end"] as const) {
          if (frame === "middle") await page.waitForTimeout(150);
          if (frame === "end") await page.waitForTimeout(400);
          await checkContrast(`${from}-to-${to} ${frame}`);
          await checkProsePalette(`${from}-to-${to} ${frame}`);
          if (captures && width === 1440) {
            await page.screenshot({ path: `${captures}/closure-${language}-${width}-${from}-to-${to}-${frame}.png` });
          }
        }
        await page.waitForFunction(() =>
          document.getAnimations().every((animation) => animation.playState !== "running"),
        );
      }
    }
  }
  console.info(`Closure link contrast minima: ${minima.join("; ")}`);
  expect(failures).toEqual([]);
});

test("article pane scroll survives Back and Forward through the index and full-page navigation", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/es/publicaciones/historia-de-la-informatica-1/");
  const buffer = page.locator(".editor-shell__buffer");
  await buffer.evaluate((pane) => {
    pane.scrollTop = 480;
  });
  const articleScroll = await buffer.evaluate((pane) => pane.scrollTop);
  expect(articleScroll).toBeGreaterThan(0);

  // The publications tab holds this article now; the explorer file
  // is the way to the index.
  const publicationsIndex = page.locator('.editor-shell__rail a[href="/es/publicaciones"]');
  await expect(publicationsIndex).toBeVisible();
  // The shell links omit the trailing slash while direct visits keep it, and the
  // site runs with Astro's trailingSlash "ignore", so compare the bare pathname.
  const pathname = (): string => new URL(page.url()).pathname.replace(/\/$/, "");
  await publicationsIndex.click();
  await expect.poll(pathname).toBe("/es/publicaciones");
  await page.goBack();
  await expect.poll(pathname).toBe("/es/publicaciones/historia-de-la-informatica-1");
  await expect(page.locator("[data-editor-publication-article] h1")).toHaveText("# Historia de la informática (I)");
  await expect.poll(() => buffer.evaluate((pane) => pane.scrollTop)).toBe(articleScroll);
  await page.goForward();
  await expect.poll(pathname).toBe("/es/publicaciones");
  await page.goBack();
  await expect.poll(pathname).toBe("/es/publicaciones/historia-de-la-informatica-1");
  await expect.poll(() => buffer.evaluate((pane) => pane.scrollTop)).toBe(articleScroll);

  await page.goto("/es/cv/");
  await expect(page.locator(".cv__page")).toBeVisible();
  await page.goBack();
  await expect.poll(pathname).toBe("/es/publicaciones/historia-de-la-informatica-1");
  await expect(page.locator("[data-editor-publication-article] h1")).toHaveText("# Historia de la informática (I)");
  await expect.poll(() => buffer.evaluate((pane) => pane.scrollTop)).toBe(articleScroll);
});

test("an untranslated Spanish post retains the legacy language-switch availability", async ({ page, browser }) => {
  await page.goto("/es/publicaciones/libros-leidos-durante-2012/");
  const switcher = page.locator(".editor-shell__language");
  await expect(switcher).toBeVisible();
  await expect(switcher.locator("button")).toHaveCount(1);
  await expect(switcher.locator("button")).toBeDisabled();
  await expect(page.locator("[data-editor-publication-article] h1")).toHaveCount(1);

  const context = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 320, height: 844 } });
  const noScriptPage = await context.newPage();
  await noScriptPage.goto("/es/publicaciones/historia-de-la-informatica-1/");
  await expect(noScriptPage.locator("[data-editor-publication-article] h1")).toHaveText(
    "# Historia de la informática (I)",
  );
  await expect(noScriptPage.locator(".prose--article #en-aquellos-tiempos")).toBeVisible();
  expect(await noScriptPage.locator("html").evaluate((html) => html.scrollWidth)).toBeLessThanOrEqual(320);
  await context.close();
});

test("prose hr matches the section separator of the detail", async ({ page }) => {
  // The HTML course announcement carries a thematic break in its MDX and the
  // Colabora separator (.share) on the same page: the rendered hr must
  // be that separator — same x, same width, same computed rule, and the
  // section rhythm of 40px above the rule and 20px below it.
  for (const route of [
    "/es/publicaciones/presentacion-curso-html-semantico-y-accesible-desde-cero/",
    "/en/posts/presentation-semantic-accessible-html-from-scratch-course/",
  ]) {
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.goto(route);
    const metrics = await page.evaluate(() => {
      const hr = document.querySelector<HTMLElement>(".prose hr")!;
      const share = document.querySelector<HTMLElement>(".share")!;
      const hrRect = hr.getBoundingClientRect();
      const shareRect = share.getBoundingClientRect();
      const hrStyle = getComputedStyle(hr);
      const shareStyle = getComputedStyle(share);
      return {
        hrX: hrRect.x,
        hrWidth: hrRect.width,
        shareX: shareRect.x,
        shareWidth: shareRect.width,
        hrBorder: [hrStyle.borderTopWidth, hrStyle.borderTopStyle, hrStyle.borderTopColor],
        shareBorder: [shareStyle.borderTopWidth, shareStyle.borderTopStyle, shareStyle.borderTopColor],
        hrMarginTop: hrStyle.marginTop,
        hrMarginBottom: hrStyle.marginBottom,
        shareMarginTop: shareStyle.marginTop,
        sharePaddingTop: shareStyle.paddingTop,
      };
    });
    expect(metrics.hrWidth).toBeGreaterThan(0);
    expect(metrics.hrX).toBeCloseTo(metrics.shareX, 1);
    expect(metrics.hrWidth).toBeCloseTo(metrics.shareWidth, 1);
    expect(metrics.hrBorder).toEqual(metrics.shareBorder);
    expect(metrics.hrBorder[0]).toBe("1px");
    expect(metrics.hrBorder[1]).toBe("solid");
    expect(metrics.hrMarginTop).toBe(metrics.shareMarginTop);
    expect(metrics.hrMarginTop).toBe("40px");
    expect(metrics.hrMarginBottom).toBe(metrics.sharePaddingTop);
    expect(metrics.hrMarginBottom).toBe("20px");
  }
});
