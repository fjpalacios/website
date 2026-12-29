import type { Locator, Page } from "@playwright/test";

import { expect, test } from "./fixtures";
import { readJsonLdSchemas } from "./helpers/json-ld";

const captures = process.env.CAPTURE_DIR;

async function getSpanishReviewCount(authorItem: Locator): Promise<number> {
  // Directory cells render lazily (content-visibility): bring the cell
  // into view first, the way a reader does, or its text is not there
  // to read.
  await authorItem.scrollIntoViewIfNeeded();
  const countText = await authorItem.locator(".taxonomy-row__count").innerText();
  const match = /^\((\d+) (reseña|reseñas)\)$/.exec(countText);
  expect(match).not.toBeNull();
  const count = Number(match![1]);
  expect(countText).toBe(`(${count} ${count === 1 ? "reseña" : "reseñas"})`);
  return count;
}

async function expectCompactBiography(page: Page, minTextWidth: number): Promise<void> {
  const metrics = await page.locator("[data-author-biography] .author-info--border").evaluate((info) => {
    const imageWrapper = info.querySelector(".author-info__image");
    const image = info.querySelector(".author-info__image img");
    const frame = info.querySelector(".author-info__image");
    const text = info.querySelector(".author-info__text");
    const css = (element: Element | null): CSSStyleDeclaration | null => (element ? getComputedStyle(element) : null);
    const frameStyle = css(frame);
    const infoStyle = getComputedStyle(info);
    const textStyle = css(text);
    return {
      imageWidth: image?.getBoundingClientRect().width ?? 0,
      imageHeight: image?.getBoundingClientRect().height ?? 0,
      wrapperWidth: imageWrapper?.getBoundingClientRect().width ?? 0,
      wrapperHeight: imageWrapper?.getBoundingClientRect().height ?? 0,
      imageX: imageWrapper?.getBoundingClientRect().x ?? 0,
      textX: text?.getBoundingClientRect().x ?? 0,
      frameTransform: frameStyle?.transform,
      infoBorderWidth: infoStyle.borderLeftWidth,
      infoPadding: infoStyle.paddingLeft,
      textWidth: text?.getBoundingClientRect().width ?? 0,
      textPadding: textStyle?.paddingLeft,
      textMaxHeight: textStyle?.maxHeight,
      textOverflowY: textStyle?.overflowY,
      paragraphCount: text?.querySelectorAll("p").length ?? 0,
    };
  });

  expect(metrics.imageWidth).toBeCloseTo(64, 0);
  expect(metrics.imageHeight).toBeCloseTo(80, 0);
  expect(metrics.wrapperWidth).toBeCloseTo(74, 0);
  expect(metrics.wrapperHeight).toBeCloseTo(90, 0);
  expect(metrics.imageX).toBeLessThan(metrics.textX);
  expect(metrics.frameTransform).toBe("none");
  expect(metrics.infoBorderWidth).toBe("0px");
  expect(metrics.infoPadding).toBe("0px");
  expect(metrics.textPadding).toBe("0px");
  expect(metrics.textMaxHeight).toBe("none");
  expect(metrics.textOverflowY).toBe("visible");
  expect(metrics.paragraphCount).toBeGreaterThan(0);
  expect(metrics.textWidth).toBeGreaterThanOrEqual(minTextWidth);
}

async function expectFullWidthMobileBiography(page: Page): Promise<void> {
  const metrics = await page.locator("[data-author-biography] .author-info--border").evaluate((info) => {
    const imageWrapper = info.querySelector(".author-info__image");
    const image = imageWrapper?.querySelector("img");
    const text = info.querySelector(".author-info__text");
    const infoBox = info.getBoundingClientRect();
    const imageBox = imageWrapper?.getBoundingClientRect();
    const textBox = text?.getBoundingClientRect();
    return {
      columns: getComputedStyle(info).gridTemplateColumns.trim().split(/\s+/).length,
      infoX: infoBox.x,
      infoWidth: infoBox.width,
      infoY: infoBox.y,
      imageX: imageBox?.x ?? 0,
      imageY: imageBox?.y ?? 0,
      imageBottom: imageBox?.bottom ?? 0,
      textX: textBox?.x ?? 0,
      textY: textBox?.y ?? 0,
      textWidth: textBox?.width ?? 0,
      imageWidth: image?.getBoundingClientRect().width ?? 0,
      imageHeight: image?.getBoundingClientRect().height ?? 0,
      wrapperWidth: imageBox?.width ?? 0,
      wrapperHeight: imageBox?.height ?? 0,
      frameTransform: imageWrapper ? getComputedStyle(imageWrapper).transform : "none",
    };
  });

  expect(metrics.columns).toBe(1);
  expect(metrics.imageX).toBeCloseTo(metrics.infoX, 0);
  expect(metrics.imageY).toBeCloseTo(metrics.infoY, 0);
  expect(metrics.textX).toBeCloseTo(metrics.infoX, 0);
  expect(metrics.textY).toBeGreaterThan(metrics.imageBottom);
  expect(metrics.textWidth / metrics.infoWidth).toBeGreaterThanOrEqual(0.9);
  expect(metrics.imageWidth).toBeCloseTo(64, 0);
  expect(metrics.imageHeight).toBeCloseTo(80, 0);
  expect(metrics.wrapperWidth).toBeCloseTo(74, 0);
  expect(metrics.wrapperHeight).toBeCloseTo(90, 0);
  expect(metrics.frameTransform).toBe("none");
}

test.describe("Authors editor", () => {
  test("Spanish directory groups localized authors and keeps explorer state and opens its buffer tab", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.goto("/es/autores/");
    if (captures) await page.screenshot({ path: `${captures}/index-es-1440-dark.png`, fullPage: true });

    const shell = page.locator('.editor-shell[data-editor-route="authors"]');
    const directory = page.locator("[data-editor-authors-index]");
    await expect(shell).toBeVisible();
    await expect(directory.locator("h1")).toHaveText("# Autores");
    await expect(
      directory.locator("h1").evaluate((heading) => getComputedStyle(heading, "::before").content),
    ).resolves.toBe("none");
    await expect(directory.locator(".editor-authors-index__header p")).toHaveText(
      "Autores con reseñas de libros publicadas.",
    );
    await expect(page.locator('link[rel="alternate"][hreflang="es"]')).toHaveAttribute(
      "href",
      "https://fjp.es/es/autores/",
    );
    await expect(page.locator('link[rel="alternate"][hreflang="en"]')).toHaveAttribute(
      "href",
      "https://fjp.es/en/authors/",
    );
    await expect(directory.locator('section[aria-labelledby="editor-authors-directory-heading"]')).not.toHaveAttribute(
      "data-pagefind-ignore",
    );
    await expect(directory.locator("h2")).toHaveAttribute("data-pagefind-ignore", "all");
    const stephenKing = directory
      .locator(".taxonomy-row")
      .filter({ has: page.locator("a[href='/es/autores/stephen-king']") });
    const neilGaiman = directory
      .locator(".taxonomy-row")
      .filter({ has: page.locator("a[href='/es/autores/neil-gaiman']") });
    const counts: number[] = [];
    for (const item of await directory.locator(".taxonomy-row").all()) {
      counts.push(await getSpanishReviewCount(item));
    }
    expect(counts).toContain(1);
    expect(counts.some((count) => count > 1)).toBe(true);
    await expect(stephenKing.locator(".taxonomy-row__name")).toHaveText("Stephen King");
    await expect(neilGaiman.locator(".taxonomy-row__name")).toHaveText("Neil Gaiman");
    await expect(page.locator('.editor-toolbar__tabs a[href="/es/autores"][aria-current="page"]')).toHaveCount(1);
    await expect(page.locator('.editor-shell__rail a[href="/es/autores"][aria-current="page"]')).toBeVisible();
    await expect(
      page.locator('details[data-editor-mobile-explorer] a[href="/es/autores"][aria-current="page"]'),
    ).toBeAttached();

    const groupHeadings = await directory.locator(".taxonomy-list-grouped__section-header").allTextContents();
    expect(groupHeadings).toEqual([...groupHeadings].sort((a, b) => a.localeCompare(b, "es")));
    expect(
      await directory
        .locator("a[href^='/es/autores/']")
        .evaluateAll((links) => links.map((link) => link.getAttribute("href"))),
    ).toContain("/es/autores/stephen-king");
    await page.locator("#theme-toggle").click();
    if (captures) await page.screenshot({ path: `${captures}/index-es-1440-light.png`, fullPage: true });
    await page.setViewportSize({ width: 320, height: 844 });
    if (captures) await page.screenshot({ path: `${captures}/index-es-320-light.png`, fullPage: true });
    await page.locator("#theme-toggle").click();
    if (captures) await page.screenshot({ path: `${captures}/index-es-320-dark.png`, fullPage: true });
  });

  for (const author of [
    { slug: "stephen-king", name: "Stephen King", pageTitle: "Autor: Stephen King" },
    { slug: "neil-gaiman", name: "Neil Gaiman", pageTitle: "Autor: Neil Gaiman" },
  ]) {
    test(`${author.name} reads biography before all current real reviews`, async ({ page }) => {
      await page.goto("/es/autores/");
      const directory = page.locator("[data-editor-authors-index]");
      const authorItem = directory
        .locator(".taxonomy-row")
        .filter({ has: page.locator(`a[href='/es/autores/${author.slug}']`) });
      const directoryCount = await getSpanishReviewCount(authorItem);
      await page.setViewportSize({ width: 1440, height: 1000 });
      await page.goto(`/es/autores/${author.slug}/`);
      if (captures) await page.screenshot({ path: `${captures}/detail-${author.slug}-1440-dark.png`, fullPage: true });

      const detail = page.locator("[data-editor-author-detail]");
      await expect(page.locator('.editor-shell[data-editor-route="authors"]')).toBeVisible();
      await expect(detail.locator("h1")).toContainText(author.name);
      await expect(
        detail.locator("h1").evaluate((heading) => getComputedStyle(heading, "::before").content),
      ).resolves.toBe("none");
      await expect(detail.locator("h2").first()).toHaveText("## Biografía");
      await expect(detail.locator("h2").nth(1)).toHaveText("## Reseñas");
      await expect(detail.locator(".authors-detail-page__header p")).toHaveCount(0);
      const biography = detail.locator("[data-author-biography]");
      const reviews = detail.locator("[data-author-reviews]");
      await expect(biography).toBeVisible();
      if (author.slug === "stephen-king") await expectCompactBiography(page, 240);
      const reviewRows = reviews.locator("li");
      const visibleReviewCount = await reviewRows.count();
      expect(visibleReviewCount).toBeGreaterThan(0);
      await expect(reviewRows).toHaveCount(visibleReviewCount);
      await expect(reviews.locator("li a[href^='/es/libros/']")).toHaveCount(visibleReviewCount);
      for (const row of await reviewRows.all()) {
        const time = row.locator("time");
        const datetime = await time.getAttribute("datetime");
        expect(datetime).toMatch(/^\d{4}-\d{2}-\d{2}$/);
        await expect(time).toHaveAttribute("aria-label", /.+/);
        await expect(time).toHaveText(
          new Intl.DateTimeFormat("es-ES", {
            timeZone: "UTC",
            day: "numeric",
            month: "short",
            year: "numeric",
          }).format(new Date(`${datetime}T00:00:00Z`)),
        );
      }
      if (author.slug === "stephen-king") {
        await expect(reviewRows.first().locator("time")).toHaveAttribute("datetime", "2017-05-02");
      }
      for (const row of await reviewRows.all()) {
        const time = row.locator("time");
        const datetime = await time.getAttribute("datetime");
        expect(datetime).toMatch(/^\d{4}-\d{2}-\d{2}$/);
        await expect(time).toHaveAttribute("aria-label", /.+/);
        await expect(time).toHaveText(
          new Intl.DateTimeFormat("es-ES", {
            timeZone: "UTC",
            day: "numeric",
            month: "short",
            year: "numeric",
          }).format(new Date(`${datetime}T00:00:00Z`)),
        );
      }
      await page.setViewportSize({ width: 320, height: 844 });
      const firstRowBounds = await reviewRows.first().evaluate((element) => {
        const link = element.querySelector("a")!.getBoundingClientRect();
        const date = element.querySelector("time")!.getBoundingClientRect();
        return { row: element.getBoundingClientRect(), link, date };
      });
      expect(firstRowBounds.date.right).toBeLessThanOrEqual(firstRowBounds.row.right);
      expect(firstRowBounds.date.left).toBeGreaterThanOrEqual(firstRowBounds.link.right - 1);
      await page.setViewportSize({ width: 1440, height: 1000 });
      await expect(reviews.locator(".editor-author-reviews__count")).toHaveText(
        `${visibleReviewCount} ${visibleReviewCount === 1 ? "reseña" : "reseñas"}`,
      );
      expect(visibleReviewCount).toBeLessThanOrEqual(directoryCount);
      const schemas = await readJsonLdSchemas(page);
      const itemList = schemas.find((schema) => schema["@type"] === "ItemList");
      expect(itemList).toBeDefined();
      const schemaItems = itemList?.itemListElement as unknown[] | undefined;
      expect(schemaItems).toHaveLength(visibleReviewCount);
      const paginator = detail.locator("nav.paginator");
      if (visibleReviewCount === directoryCount) {
        await expect(paginator).toHaveCount(0);
      } else {
        await expect(paginator).toBeVisible();
        await expect(paginator.locator('[aria-current="page"]')).toHaveText("1");
        const pageTotalText = await paginator.locator(".paginator__info").innerText();
        const pageTotal = Number(pageTotalText.match(/(\d+)$/)?.[1]);
        expect(pageTotal).toBe(Math.ceil(directoryCount / visibleReviewCount));
      }
      await expect(detail.locator('span[data-pagefind-meta="title"]')).toHaveText(author.pageTitle);
      await expect(biography).toHaveAttribute("data-pagefind-ignore", "all");
      await expect(reviews).toHaveAttribute("data-pagefind-ignore", "all");
      await expect(page.locator(".language-switcher")).toBeDisabled();
      // The authors buffer holds this detail, so its tab leads back
      // here; the explorer still names the index.
      await expect(
        page.locator(`.editor-toolbar__tabs a[href="/es/autores/${author.slug}"][aria-current="page"]`),
      ).toHaveCount(1);
      await expect(page.locator('.editor-shell__rail a[href="/es/autores"][aria-current="page"]')).toBeVisible();

      const biographyBox = await biography.boundingBox();
      const reviewsBox = await reviews.boundingBox();
      expect(biographyBox).not.toBeNull();
      expect(reviewsBox).not.toBeNull();
      expect(reviewsBox!.x).toBe(biographyBox!.x);
      expect(reviewsBox!.y).toBeGreaterThan(biographyBox!.y);
      if (author.slug === "stephen-king") {
        const firstReviewLink = reviews.locator("li a").first();
        let reviewLinkFocused = false;
        for (let index = 0; index < 64 && !reviewLinkFocused; index += 1) {
          await page.keyboard.press("Tab");
          reviewLinkFocused = await firstReviewLink.evaluate((link) => document.activeElement === link);
        }
        expect(reviewLinkFocused).toBe(true);
        expect(
          await firstReviewLink.evaluate(
            (link) => getComputedStyle(link.closest(".publication-row") ?? link).outlineStyle,
          ),
        ).not.toBe("none");
        if (captures)
          await page.screenshot({ path: `${captures}/detail-${author.slug}-keyboard-focus.png`, fullPage: true });
      }

      await page.locator("#theme-toggle").click();
      if (captures) await page.screenshot({ path: `${captures}/detail-${author.slug}-1440-light.png`, fullPage: true });
      await page.setViewportSize({ width: 320, height: 844 });
      if (captures) await page.screenshot({ path: `${captures}/detail-${author.slug}-320-light.png`, fullPage: true });
      if (author.slug === "stephen-king") await expectFullWidthMobileBiography(page);
      expect(await page.locator("html").evaluate((html) => html.scrollWidth)).toBeLessThanOrEqual(320);
      const mobileBiography = await biography.boundingBox();
      const mobileReviews = await reviews.boundingBox();
      expect(mobileBiography).not.toBeNull();
      expect(mobileReviews).not.toBeNull();
      expect(mobileReviews!.y).toBeGreaterThan(mobileBiography!.y);
      expect(mobileReviews!.x).toBe(mobileBiography!.x);
      const scrollAreas = await detail.evaluate(
        (element) =>
          [...element.querySelectorAll("*")].filter((child) => {
            const style = getComputedStyle(child);
            return (
              /(auto|scroll)/.test(`${style.overflow} ${style.overflowY}`) && child.scrollHeight > child.clientHeight
            );
          }).length,
      );
      expect(scrollAreas).toBe(0);
      const workspace = page.locator(".editor-shell__workspace");
      expect(await workspace.evaluate((element) => element.scrollHeight > element.clientHeight)).toBe(true);
      await workspace.evaluate((element) => {
        element.scrollTop = element.scrollHeight;
      });
      expect(await workspace.evaluate((element) => element.scrollTop)).toBeGreaterThan(0);
      if (captures) await page.screenshot({ path: `${captures}/detail-${author.slug}-320-natural-scroll.png` });
      await page.locator("#theme-toggle").click();
      if (captures) await page.screenshot({ path: `${captures}/detail-${author.slug}-320-dark.png`, fullPage: true });
    });
  }

  test("matches Isabel Allende's portrait treatment to book biography and favors biography width", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.goto("/es/autores/isabel-allende/");
    const authorPortrait = page.locator("[data-author-biography] .author-info__image img");
    const bookPortrait = page.locator(".editor-book__author .author-info__image img");
    await page.goto("/es/libros/el-amante-japones-de-isabel-allende/");
    await expect(bookPortrait).toBeVisible();
    if (captures) await page.screenshot({ path: `${captures}/book-reference-isabel-allende-1440.png`, fullPage: true });
    const bookImageSource = await bookPortrait.getAttribute("src");

    await page.goto("/es/autores/isabel-allende/");
    await expect(authorPortrait).toBeVisible();
    await expect(authorPortrait).toHaveAttribute("alt", "Isabel Allende");
    if (captures) await page.screenshot({ path: `${captures}/detail-isabel-allende-1440.png`, fullPage: true });
    const authorTreatment = await authorPortrait.evaluate((image) => {
      const wrapper = image.closest(".author-info__image")!;
      const frame = wrapper;
      return {
        image: [image.getBoundingClientRect().width, image.getBoundingClientRect().height],
        frame: getComputedStyle(frame).transform,
        wrapper: [wrapper.getBoundingClientRect().width, wrapper.getBoundingClientRect().height],
      };
    });
    expect(authorTreatment.image).toEqual([64, 80]);
    expect(authorTreatment.wrapper).toEqual([74, 90]);
    expect(authorTreatment.frame).toBe("none");
    expect(await authorPortrait.getAttribute("src")).toBe(bookImageSource);
    const authorFrame = await authorPortrait.evaluate((image) =>
      getComputedStyle(image.closest(".author-info__image")!),
    );
    expect(authorFrame.borderTopColor).not.toBe("rgba(0, 0, 0, 0)");
    expect(authorFrame.backgroundImage).toContain("linear-gradient");
    const biographySpacing = page.locator("[data-author-biography] .author-info--border");
    const measurePortraitSpacing = async () =>
      biographySpacing.evaluate((info) => {
        const image = info.querySelector(".author-info__image")!;
        const text = info.querySelector(".author-info__text")!;
        const firstParagraph = text.querySelector("p")!;
        const firstLine = document.createRange();
        firstLine.selectNodeContents(firstParagraph);
        const firstLineBox = firstLine.getClientRects()[0]!;
        const imageBox = image.getBoundingClientRect();
        const textBox = text.getBoundingClientRect();
        const shadowWidth = Number.parseFloat(
          getComputedStyle(image).boxShadow.match(/(-?\d+(?:\.\d+)?)px/)?.[1] ?? "0",
        );
        return {
          visibleGap: textBox.left - imageBox.right - shadowWidth,
          firstLineInset: firstLineBox.top - imageBox.top,
          textStartsBesideImage: textBox.left >= imageBox.right,
        };
      });
    const desktopSpacing = await measurePortraitSpacing();
    expect(desktopSpacing.textStartsBesideImage).toBe(true);
    expect(desktopSpacing.visibleGap).toBeGreaterThanOrEqual(19);
    expect(desktopSpacing.firstLineInset).toBeGreaterThanOrEqual(-5);
    expect(desktopSpacing.firstLineInset).toBeLessThanOrEqual(-3);
    const desktop = await page.locator(".authors-detail-page__columns").evaluate((element) => {
      const biography = element.querySelector("[data-author-biography]")!.getBoundingClientRect();
      const reviews = element.querySelector("[data-author-reviews]")!.getBoundingClientRect();
      return {
        biographyWidth: biography.width,
        reviewWidth: reviews.width,
        biographyX: biography.x,
        reviewX: reviews.x,
      };
    });
    expect(desktop.biographyWidth).toBeCloseTo(desktop.reviewWidth, 0);
    expect(desktop.biographyWidth).toBeLessThanOrEqual(673);
    expect(desktop.reviewX).toBe(desktop.biographyX);

    await page.setViewportSize({ width: 800, height: 900 });
    if (captures) await page.screenshot({ path: `${captures}/detail-isabel-allende-800.png`, fullPage: true });
    const narrowSpacing = await measurePortraitSpacing();
    expect(narrowSpacing.textStartsBesideImage).toBe(true);
    expect(narrowSpacing.visibleGap).toBeGreaterThanOrEqual(19);
    expect(narrowSpacing.firstLineInset).toBeGreaterThanOrEqual(-5);
    expect(narrowSpacing.firstLineInset).toBeLessThanOrEqual(-3);
    const tablet = await page
      .locator("[data-editor-author-detail] .authors-detail-page__columns")
      .evaluate((element) => {
        const biography = element.querySelector("[data-author-biography]")!.getBoundingClientRect();
        const reviews = element.querySelector("[data-author-reviews]")!.getBoundingClientRect();
        return { biographyY: biography.y, reviewsY: reviews.y, columns: getComputedStyle(element).gridTemplateColumns };
      });
    expect(tablet.reviewsY).toBeGreaterThan(tablet.biographyY);
    expect(tablet.columns.trim().split(/\s+/)).toHaveLength(1);

    await page.setViewportSize({ width: 320, height: 844 });
    if (captures) await page.screenshot({ path: `${captures}/detail-isabel-allende-320.png`, fullPage: true });
    await expectFullWidthMobileBiography(page);
    expect(await page.locator("html").evaluate((html) => html.scrollWidth)).toBeLessThanOrEqual(320);
  });

  test("uses the existing no-photo biography treatment for AA. VV.", async ({ page }) => {
    await page.goto("/es/autores/");
    const authorItem = page
      .locator("[data-editor-authors-index] .taxonomy-row")
      .filter({ has: page.locator("a[href='/es/autores/aa-vv']") });
    const directoryCount = await getSpanishReviewCount(authorItem);
    await page.goto("/es/autores/aa-vv/");

    const biography = page.locator("[data-author-biography]");
    const reviews = page.locator("[data-author-reviews]");
    await expect(page.locator("[data-editor-author-detail] h1")).toHaveText("# AA. VV.");
    await expect(biography.locator("img")).toHaveCount(0);
    const noPhotoTextWidth = await biography.locator(".author-info__text").evaluate((text) => {
      const style = getComputedStyle(text);
      return { width: text.getBoundingClientRect().width, padding: style.paddingLeft };
    });
    expect(noPhotoTextWidth.width).toBeGreaterThanOrEqual(240);
    expect(noPhotoTextWidth.padding).toBe("0px");
    await page.setViewportSize({ width: 320, height: 844 });
    const mobileNoPhoto = await biography.locator(".author-info--border").evaluate((info) => {
      const text = info.querySelector(".author-info__text");
      const infoBox = info.getBoundingClientRect();
      const textBox = text?.getBoundingClientRect();
      return {
        columns: getComputedStyle(info).gridTemplateColumns.trim().split(/\s+/).length,
        infoX: infoBox.x,
        infoWidth: infoBox.width,
        textX: textBox?.x ?? 0,
        textWidth: textBox?.width ?? 0,
      };
    });
    expect(mobileNoPhoto.columns).toBe(1);
    expect(mobileNoPhoto.textX).toBeCloseTo(mobileNoPhoto.infoX, 0);
    expect(mobileNoPhoto.textWidth / mobileNoPhoto.infoWidth).toBeGreaterThanOrEqual(0.9);
    await expect(reviews.locator("li a[href^='/es/libros/']")).toHaveCount(directoryCount);
  });

  test("keeps default grouped taxonomy labels for Publishers", async ({ page }) => {
    await page.goto("/es/editoriales/");

    const publisher = page.locator(".taxonomy-row").filter({ has: page.getByRole("link", { name: "Acantilado" }) });
    await expect(publisher).toContainText("(2 libros)");
    await expect(page.locator(".taxonomy-list-grouped h2.taxonomy-list-grouped__section-header").first()).toBeVisible();
  });

  test("English index preserves its real empty state and does not invent English author routes", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.goto("/en/authors/");
    if (captures) await page.screenshot({ path: `${captures}/index-en-1440-dark.png`, fullPage: true });

    await expect(page.locator("[data-editor-authors-index]")).toBeVisible();
    await expect(page.locator(".editor-authors-index__header p")).toHaveCount(0);
    await expect(page.locator("[data-editor-authors-empty]")).toContainText("No authors available at the moment.");
    await expect(page.locator("[data-editor-authors-index] a[href*='/en/authors/']")).toHaveCount(0);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", "https://fjp.es/en/authors/");
    await expect(page.locator('link[rel="alternate"][hreflang="es"]')).toHaveAttribute(
      "href",
      "https://fjp.es/es/autores/",
    );
    await expect(page.locator('link[rel="alternate"][hreflang="en"]')).toHaveAttribute(
      "href",
      "https://fjp.es/en/authors/",
    );
    await expect(page.locator(".language-switcher")).toHaveAttribute("href", "/es/autores");
    await page.setViewportSize({ width: 320, height: 844 });
    if (captures) await page.screenshot({ path: `${captures}/index-en-320-dark.png`, fullPage: true });
  });
});
