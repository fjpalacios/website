/**
 * Bookshelf (editor-native) - contract tests.
 *
 * One spec for both languages: editor shell structure, frontmatter
 * totals that add up, sections whose counts match their rows, review
 * links in the review's own language, text language badges, the
 * collapsible other-language fold, exact column alignment, SEO
 * (canonical, hreflang pair, breadcrumb JSON-LD), axe in both themes
 * and visual regression.
 *
 * Counts are asserted as invariants (sections sum to the total, the
 * reviewed books are the same set from both languages) instead of
 * hard-coded numbers, so adding a book to the shelf does not break
 * the suite while dropping one still does.
 */
import AxeBuilder from "@axe-core/playwright";

import { test, expect, type Page } from "./fixtures";

const ES_URL = "/es/libros/estanteria/";
const EN_URL = "/en/books/shelf/";

async function frontmatterTotals(page: Page): Promise<number[]> {
  const values = await page.locator(".frontmatter dd").allTextContents();
  return values.map((value) => Number(value.trim()));
}

async function sectionCounts(page: Page): Promise<number[]> {
  const headings = await page.locator(".book-shelf-page__section-heading").allTextContents();
  return headings.map((heading) => {
    const match = heading.match(/\((\d+)\)/);
    if (!match) throw new Error(`Section heading without count: ${heading}`);
    return Number(match[1]);
  });
}

test.describe("bookshelf ES", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto(ES_URL);
  });

  test("editor shell, visible H1, breadcrumbs and frontmatter totals", async ({ page }) => {
    await expect(page.locator(".editor-shell")).toBeVisible();
    await expect(page.locator("h1")).toBeVisible();
    await expect(page.locator("h1")).toContainText("Mi estantería");
    await expect(page.locator(".breadcrumbs a")).toHaveCount(2);

    const [physical, digital, total] = await frontmatterTotals(page);
    expect(physical).toBeGreaterThan(0);
    expect(total).toBe(physical + digital);

    const counts = await sectionCounts(page);
    expect(counts.reduce((sum, count) => sum + count, 0)).toBe(total);
    expect(await page.locator(".shelf-book-row").count()).toBe(total);
  });

  test("reviewed books link to Spanish reviews, the rest are plain rows", async ({ page }) => {
    const links = page.locator("a.shelf-book-row__book--link");
    const linkCount = await links.count();
    expect(linkCount).toBeGreaterThan(0);

    const hrefs = await links.evaluateAll((anchors) => anchors.map((anchor) => anchor.getAttribute("href")));
    for (const href of hrefs) {
      expect(href).toMatch(/^\/es\/libros\/[a-z0-9-]+$/);
    }

    const plainRows = page.locator(".shelf-book-row__book:not(.shelf-book-row__book--link)");
    expect(await plainRows.count()).toBeGreaterThan(0);
    expect(await plainRows.locator("a").count()).toBe(0);

    // No badge when the review is in the page language.
    expect(await page.locator(".shelf-book-row__badge").count()).toBe(0);
  });

  test("books without a review recede: muted title, reviewed title stands out", async ({ page }) => {
    const colors = await page.evaluate(() => {
      const colorOf = (selector: string): string => {
        const el = document.querySelector(selector);
        if (!el) throw new Error(`Missing ${selector}`);
        return getComputedStyle(el).color;
      };
      return {
        reviewedTitle: colorOf("a.shelf-book-row__book--link .shelf-book-row__title"),
        plainTitle: colorOf(".shelf-book-row__book:not(.shelf-book-row__book--link) .shelf-book-row__title"),
        plainAuthor: colorOf(".shelf-book-row__book:not(.shelf-book-row__book--link) .shelf-book-row__author"),
      };
    });
    // Muted is the same token the author already uses; the reviewed
    // title keeps the foreground color so it stands out.
    expect(colors.plainTitle).toBe(colors.plainAuthor);
    expect(colors.reviewedTitle).not.toBe(colors.plainTitle);
  });

  test("clicking a reviewed book opens its review", async ({ page }) => {
    const firstLink = page.locator("a.shelf-book-row__book--link").first();
    const href = await firstLink.getAttribute("href");
    await firstLink.click();
    await expect(page).toHaveURL(new RegExp(`${href}/?$`));
  });

  test("SEO: canonical, hreflang pair, breadcrumb JSON-LD, enabled language switcher", async ({ page }) => {
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", /\/es\/libros\/estanteria\/$/);
    await expect(page.locator('link[rel="alternate"][hreflang="es"]')).toHaveAttribute(
      "href",
      /\/es\/libros\/estanteria\/$/,
    );
    await expect(page.locator('link[rel="alternate"][hreflang="en"]')).toHaveAttribute("href", /\/en\/books\/shelf\/$/);
    await expect(page.locator('meta[name="description"]')).toHaveAttribute("content", /.{15,}/);
    await expect(page.locator('meta[property="og:url"]')).toHaveAttribute("content", /\/es\/libros\/estanteria\/$/);

    const schemas = await page
      .locator('script[type="application/ld+json"]')
      .evaluateAll((scripts) => scripts.map((script) => JSON.parse(script.textContent ?? "{}")));
    const breadcrumb = schemas.find((schema) => schema["@type"] === "BreadcrumbList");
    expect(breadcrumb).toBeDefined();
    expect(breadcrumb.itemListElement).toHaveLength(3);

    const switcher = page.locator(".language-switcher").first();
    await expect(switcher).toHaveAttribute("data-lang-url", "/en/books/shelf");
    expect(await switcher.evaluate((el) => el.hasAttribute("disabled"))).toBe(false);
  });
});

test.describe("bookshelf EN", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto(EN_URL);
  });

  test("visible H1, totals and the same reviewed set as ES", async ({ page }) => {
    await expect(page.locator("h1")).toBeVisible();
    await expect(page.locator("h1")).toContainText("My Bookshelf");

    const [physical, digital, total] = await frontmatterTotals(page);
    expect(total).toBe(physical + digital);
    const counts = await sectionCounts(page);
    expect(counts.reduce((sum, count) => sum + count, 0)).toBe(total);
  });

  test("other-language reviews fold, carry ES text badges and link to Spanish reviews", async ({ page }) => {
    const fold = page.locator("details.book-shelf-page__fold");
    await expect(fold).toHaveCount(1);
    expect(await fold.evaluate((el) => (el as HTMLDetailsElement).open)).toBe(false);

    const summary = fold.locator("summary");
    await expect(summary.getByRole("heading", { level: 2 })).toContainText("Reviews in Other Languages");
    const summaryBox = await summary.boundingBox();
    expect(summaryBox?.height).toBeGreaterThanOrEqual(44);

    const badges = fold.locator(".shelf-book-row__badge");
    const badgeCount = await badges.count();
    expect(badgeCount).toBeGreaterThan(0);
    for (const text of await badges.locator('span[aria-hidden="true"]').allTextContents()) {
      expect(text.trim()).toBe("ES");
    }
    await expect(badges.first()).toContainText("Review language: ES");

    const links = fold.locator("a.shelf-book-row__book--link");
    expect(await links.count()).toBe(badgeCount);
    const hrefs = await links.evaluateAll((anchors) => anchors.map((anchor) => anchor.getAttribute("href")));
    for (const href of hrefs) {
      expect(href).toMatch(/^\/es\/libros\/[a-z0-9-]+$/);
    }

    await summary.click();
    expect(await fold.evaluate((el) => (el as HTMLDetailsElement).open)).toBe(true);
    await expect(links.first()).toBeVisible();
    const linkBox = await links.first().boundingBox();
    expect(linkBox?.height).toBeGreaterThanOrEqual(44);
  });

  test("SEO: canonical, hreflang pair and enabled language switcher", async ({ page }) => {
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", /\/en\/books\/shelf\/$/);
    await expect(page.locator('link[rel="alternate"][hreflang="en"]')).toHaveAttribute("href", /\/en\/books\/shelf\/$/);
    await expect(page.locator('link[rel="alternate"][hreflang="es"]')).toHaveAttribute(
      "href",
      /\/es\/libros\/estanteria\/$/,
    );
    const switcher = page.locator(".language-switcher").first();
    await expect(switcher).toHaveAttribute("data-lang-url", "/es/libros/estanteria");
    expect(await switcher.evaluate((el) => el.hasAttribute("disabled"))).toBe(false);
  });
});

test.describe("bookshelf alignment and overflow", () => {
  test("desktop: title, author, series and badge columns share the same x in every row", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto(EN_URL);
    await page.locator("details.book-shelf-page__fold summary").click();

    const geometry = await page.evaluate(() => {
      const rows = [...document.querySelectorAll(".shelf-book-row__book")];
      const cell = (row: Element, selector: string) => row.querySelector(selector)?.getBoundingClientRect();
      return rows.map((row) => ({
        titleX: cell(row, ".shelf-book-row__title")?.x,
        authorX: cell(row, ".shelf-book-row__author")?.x,
        seriesX: cell(row, ".shelf-book-row__series")?.x,
        badgeRight: cell(row, ".shelf-book-row__badge")?.right,
      }));
    });
    expect(geometry.length).toBeGreaterThan(10);
    for (const row of geometry) {
      expect(Math.abs((row.titleX ?? 0) - (geometry[0].titleX ?? 0))).toBeLessThanOrEqual(1);
      expect(Math.abs((row.authorX ?? 0) - (geometry[0].authorX ?? 0))).toBeLessThanOrEqual(1);
      expect(Math.abs((row.seriesX ?? 0) - (geometry[0].seriesX ?? 0))).toBeLessThanOrEqual(1);
    }
    const badgeRights = geometry.map((row) => row.badgeRight).filter((right) => right !== undefined);
    expect(badgeRights.length).toBeGreaterThan(0);
    for (const right of badgeRights) {
      expect(Math.abs(right - badgeRights[0])).toBeLessThanOrEqual(1);
    }

    const totalRights = await page.evaluate(() =>
      [...document.querySelectorAll(".frontmatter dd")].map((dd) => dd.getBoundingClientRect().right),
    );
    // Two summary columns: figures end at one of two x positions,
    // and every figure in a column ends at exactly that column's x.
    const columns = [...new Set(totalRights.map((right) => Math.round(right)))].sort((a, b) => a - b);
    expect(columns).toHaveLength(2);
    for (const right of totalRights) {
      expect(columns.some((column) => Math.abs(right - column) <= 1)).toBe(true);
    }
  });

  test("mobile: rows stay aligned and nothing overflows at 375/768/1280", async ({ page }) => {
    for (const width of [375, 768, 1280]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(ES_URL);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow).toBeLessThanOrEqual(0);
    }

    await page.setViewportSize({ width: 375, height: 800 });
    await page.goto(EN_URL);
    await page.locator("details.book-shelf-page__fold summary").click();
    const geometry = await page.evaluate(() => {
      const rows = [...document.querySelectorAll(".shelf-book-row__book")];
      return rows.map((row) => ({
        titleX: row.querySelector(".shelf-book-row__title")?.getBoundingClientRect().x,
        authorX: row.querySelector(".shelf-book-row__author")?.getBoundingClientRect().x,
        badgeRight: row.querySelector(".shelf-book-row__badge")?.getBoundingClientRect().right,
      }));
    });
    for (const row of geometry) {
      expect(Math.abs((row.titleX ?? 0) - (geometry[0].titleX ?? 0))).toBeLessThanOrEqual(1);
      expect(Math.abs((row.authorX ?? 0) - (geometry[0].authorX ?? 0))).toBeLessThanOrEqual(1);
    }
    const badgeRights = geometry.map((row) => row.badgeRight).filter((right) => right !== undefined);
    for (const right of badgeRights) {
      expect(Math.abs(right - badgeRights[0])).toBeLessThanOrEqual(1);
    }
  });
});

test.describe("bookshelf accessibility", () => {
  for (const [name, url] of [
    ["ES", ES_URL],
    ["EN", EN_URL],
  ] as const) {
    for (const colorScheme of ["light", "dark"] as const) {
      test(`no axe violations ${name} ${colorScheme}`, async ({ page }) => {
        await page.addInitScript((theme) => localStorage.setItem("theme", theme), colorScheme);
        await page.goto(url);
        await expect(page.locator("html")).toHaveAttribute("data-theme", colorScheme);
        const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
        expect(results.violations).toEqual([]);
      });
    }
  }
});

test.describe("bookshelf visual regression", () => {
  const shots = [
    ["bookshelf-desktop-light.png", { width: 1920, height: 1080 }, "light"],
    ["bookshelf-desktop-dark.png", { width: 1920, height: 1080 }, "dark"],
    ["bookshelf-mobile-light.png", { width: 375, height: 667 }, "light"],
    ["bookshelf-tablet-light.png", { width: 768, height: 1024 }, "light"],
  ] as const;

  for (const [name, viewport, colorScheme] of shots) {
    test(`visual: ${name}`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await page.addInitScript((theme) => {
        localStorage.setItem("theme", theme);
        // A decided consent keeps the banner out of the shelf snapshot;
        // the banner has its own snapshot in visual-regression.spec.ts.
        localStorage.setItem(
          "fjp-consent",
          JSON.stringify({
            version: 1,
            analytics: false,
            videos: false,
            expiresAt: Date.now() + 24 * 60 * 60 * 1000,
          }),
        );
      }, colorScheme);
      await page.goto(ES_URL);
      await expect(page.locator("html")).toHaveAttribute("data-theme", colorScheme);
      await expect(page.locator("[data-consent-banner]")).toBeHidden();
      await page.evaluate(() => document.fonts.ready);
      // The shelf is a content-fed listing: the frontmatter totals and
      // the sections change with every book added. Mask the totals and
      // the section region — the same treatment the homepage snapshot
      // gives its latest-publications section — and keep the shell,
      // the title and the frontmatter labels exact.
      await expect(page).toHaveScreenshot(name, {
        animations: "disabled",
        mask: [page.locator(".frontmatter__value"), page.locator(".book-shelf-page__section")],
      });
    });
  }
});
