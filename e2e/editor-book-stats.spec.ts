/**
 * Book statistics (editor-native) - contract tests.
 *
 * One spec for both languages: structure, exact row alignment
 * (bars and figures share the same x per section), decorative bars,
 * disabled language selector and no hreflang while EN has no books.
 */
import { test, expect, type Page } from "./fixtures";

const ES_URL = "/es/libros/estadisticas/";
const EN_URL = "/en/books/stats/";

async function rowGeometry(page: Page, listIndex: number) {
  return page.evaluate((index) => {
    const list = document.querySelectorAll(".editor-book-stats__rows")[index];
    const rows = [...list.querySelectorAll(".stat-row")];
    return rows.map((row) => {
      const bar = row.querySelector(".stat-row__bar")!.getBoundingClientRect();
      const count = row.querySelector(".stat-row__count")!.getBoundingClientRect();
      const pct = row.querySelector(".stat-row__count-pct")!.getBoundingClientRect();
      return { barX: bar.x, barWidth: bar.width, countX: count.x, pctRight: pct.right };
    });
  }, listIndex);
}

test.describe("book statistics ES", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto(ES_URL);
  });

  test("visible H1, frontmatter totals and sections", async ({ page }) => {
    await expect(page.locator("h1")).toBeVisible();
    await expect(page.locator("h1")).toContainText("Estadísticas de libros");
    const frontmatter = page.locator(".frontmatter");
    await expect(frontmatter).toContainText("143");
    await expect(frontmatter).toContainText("100");
    expect(await page.locator(".editor-book-stats__section").count()).toBeGreaterThanOrEqual(6);
    expect(await page.locator(".stat-row").count()).toBeGreaterThan(20);
  });

  test("score distribution sums to the total and bars are decorative", async ({ page }) => {
    const counts = await page
      .locator(".editor-book-stats__section")
      .first()
      .locator(".stat-row__count-value")
      .allTextContents();
    expect(counts.map(Number)).toEqual([37, 35, 34, 27, 7, 3]);
    expect(counts.reduce((sum, value) => sum + Number(value), 0)).toBe(143);
    expect(await page.locator('[role="progressbar"]').count()).toBe(0);
    const bars = page.locator(".stat-row__bar, .editor-book-stats__bar");
    const hiddenBars = await page
      .locator('.stat-row__bar[aria-hidden="true"], .editor-book-stats__bar[aria-hidden="true"]')
      .count();
    expect(hiddenBars).toBe(await bars.count());
  });

  test("rows are aligned: same bar x/width and figure x per section", async ({ page }) => {
    for (const listIndex of [0, 1, 2, 3, 4, 5]) {
      const geometry = await rowGeometry(page, listIndex);
      expect(geometry.length).toBeGreaterThan(1);
      for (const row of geometry) {
        expect(Math.abs(row.barX - geometry[0].barX)).toBeLessThanOrEqual(1);
        expect(Math.abs(row.barWidth - geometry[0].barWidth)).toBeLessThanOrEqual(1);
        expect(Math.abs(row.countX - geometry[0].countX)).toBeLessThanOrEqual(1);
        expect(Math.abs(row.pctRight - geometry[0].pctRight)).toBeLessThanOrEqual(1);
      }
    }
  });

  test("no hreflang while EN has no books", async ({ page }) => {
    expect(await page.locator('link[rel="alternate"][hreflang]').count()).toBe(0);
  });

  test("no horizontal overflow and wide bars at 375/768/1280", async ({ page }) => {
    for (const width of [375, 768, 1280]) {
      await page.setViewportSize({ width, height: 900 });
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow).toBeLessThanOrEqual(0);
      const minBar = await page.evaluate(() =>
        Math.min(
          ...[...document.querySelectorAll(".stat-row__bar, .editor-book-stats__bar")].map(
            (bar) => bar.getBoundingClientRect().width,
          ),
        ),
      );
      expect(minBar).toBeGreaterThan(40);
    }
  });
});

test.describe("book statistics EN", () => {
  test("empty state, noindex, disabled selector, no hreflang", async ({ page }) => {
    await page.goto(EN_URL);
    await expect(page.locator(".editor-book-stats__empty")).toBeVisible();
    await expect(page.locator('.editor-book-stats__empty a[href="/es/libros/estadisticas/"]')).toBeVisible();
    const robots = await page.locator('meta[name="robots"]').getAttribute("content");
    expect(robots).toContain("noindex");
    expect(await page.locator('link[rel="alternate"][hreflang]').count()).toBe(0);
    // EN -> ES has content, so the selector stays enabled here;
    // it is the ES -> EN direction that must be disabled.
    await expect(page.locator('a.language-switcher[href="/es/libros/estadisticas"]')).toBeVisible();
    await page.goto(ES_URL);
    const switcher = page.locator("a.language-switcher, button.language-switcher").first();
    const disabled =
      (await switcher.getAttribute("aria-disabled")) === "true" ||
      (await switcher.evaluate((el) => el.hasAttribute("disabled") || el.classList.contains("is-disabled")));
    expect(disabled).toBe(true);
  });
});
