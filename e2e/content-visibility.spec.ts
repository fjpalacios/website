import { expect, test, type Page } from "@playwright/test";

/**
 * Content-visibility contract for the long lists.
 *
 * The shelf, the taxonomy directories, the book stats and the course
 * lesson lists are long enough that rendering every row up front is
 * work the reader never sees. Their rows carry
 * `content-visibility: auto`, so the browser skips the off-screen
 * rows' contents until they approach the viewport. These tests pin
 * the promises that makes safe: off-screen contents really are
 * skipped, the last row renders when scrolled to (and stays
 * clickable), and the scrollbar still reports the full height once
 * every row has been rendered.
 *
 * The probe reads a row's first child, not the row itself: the row
 * keeps its placeholder box while skipped — it is the contents that
 * lose theirs.
 */

const SHELF_URL = "/es/libros/estanteria/";
const AUTHORS_URL = "/es/autores/";
const STATS_URL = "/es/libros/estadisticas/";
const COURSE_URL = "/es/cursos/domina-git-desde-cero/";

/** Rows whose contents the browser has actually rendered (not skipped). */
async function renderedCount(page: Page, selector: string): Promise<number> {
  return page.evaluate((sel) => {
    return [...document.querySelectorAll<HTMLElement>(sel)].filter((el) => {
      const child = el.firstElementChild;
      return child ? child.checkVisibility({ contentVisibilityAuto: true }) : false;
    }).length;
  }, selector);
}

async function rowRendered(page: Page, selector: string, position: "first" | "last"): Promise<boolean> {
  return page.evaluate(
    ([sel, pos]) => {
      const rows = [...document.querySelectorAll<HTMLElement>(sel)];
      const row = pos === "first" ? rows[0] : rows[rows.length - 1];
      const child = row?.firstElementChild;
      return child ? child.checkVisibility({ contentVisibilityAuto: true }) : false;
    },
    [selector, position] as const,
  );
}

async function scrollHeightOfList(page: Page, selector: string): Promise<number> {
  return page.evaluate((sel) => {
    const first = document.querySelector<HTMLElement>(sel);
    let scroller: HTMLElement | null = first ?? null;
    while (scroller && !(scroller.scrollHeight > scroller.clientHeight + 4)) {
      scroller = scroller.parentElement;
    }
    return scroller ? scroller.scrollHeight : -1;
  }, selector);
}

async function scrollListToBottom(page: Page, selector: string): Promise<void> {
  await page.evaluate(async (sel) => {
    const first = document.querySelector<HTMLElement>(sel);
    let scroller: HTMLElement | null = first ?? null;
    while (scroller && !(scroller.scrollHeight > scroller.clientHeight + 4)) {
      scroller = scroller.parentElement;
    }
    if (!scroller) return;
    const step = scroller.clientHeight;
    for (let y = 0; y <= scroller.scrollHeight; y += step) {
      scroller.scrollTop = y;
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
    scroller.scrollTop = scroller.scrollHeight;
    await new Promise((resolve) => setTimeout(resolve, 300));
  }, selector);
}

test.describe("content-visibility on long lists", () => {
  test("shelf rows below the fold stay unrendered until scrolled into view", async ({ page }) => {
    await page.goto(SHELF_URL);
    const rows = page.locator(".shelf-book-row");
    const total = await rows.count();
    expect(total).toBeGreaterThan(100);

    const firstRowStyle = await rows.first().evaluate((el) => {
      const style = getComputedStyle(el);
      return { visibility: style.contentVisibility, intrinsic: style.containIntrinsicSize };
    });
    expect(firstRowStyle.visibility).toBe("auto");
    expect(firstRowStyle.intrinsic).toContain("px");

    const rendered = await renderedCount(page, ".shelf-book-row");
    expect(rendered).toBeGreaterThan(0);
    expect(rendered).toBeLessThan(total);
    expect(await rowRendered(page, ".shelf-book-row", "last")).toBe(false);

    await scrollListToBottom(page, ".shelf-book-row");
    expect(await rowRendered(page, ".shelf-book-row", "last")).toBe(true);
    const heightAfterFirstPass = await scrollHeightOfList(page, ".shelf-book-row");
    await scrollListToBottom(page, ".shelf-book-row");
    const heightAfterSecondPass = await scrollHeightOfList(page, ".shelf-book-row");
    expect(Math.abs(heightAfterSecondPass - heightAfterFirstPass)).toBeLessThanOrEqual(2);
  });

  test("a shelf row far below the fold still opens its review when clicked", async ({ page }) => {
    await page.goto(SHELF_URL);
    const link = page.locator("a.shelf-book-row__book--link").last();
    const href = await link.getAttribute("href");
    expect(href).toBeTruthy();
    await link.click();
    await expect(page).toHaveURL(new RegExp(`${href}$`));
  });

  test("authors directory cells are skipped below the fold and render on scroll", async ({ page }) => {
    await page.goto(AUTHORS_URL);
    const cells = page.locator(".taxonomy-row");
    const total = await cells.count();
    expect(total).toBeGreaterThan(50);

    const rendered = await renderedCount(page, ".taxonomy-row");
    expect(rendered).toBeGreaterThan(0);
    expect(rendered).toBeLessThan(total);
    expect(await rowRendered(page, ".taxonomy-row", "last")).toBe(false);

    await scrollListToBottom(page, ".taxonomy-row");
    expect(await rowRendered(page, ".taxonomy-row", "last")).toBe(true);
  });

  test("stats and course lesson rows carry the same treatment", async ({ page }) => {
    await page.goto(STATS_URL);
    const statVisibility = await page
      .locator(".stat-row")
      .first()
      .evaluate((el) => getComputedStyle(el).contentVisibility);
    expect(statVisibility).toBe("auto");

    await page.goto(COURSE_URL);
    const lessonVisibility = await page
      .locator(".course-lesson-row")
      .first()
      .evaluate((el) => getComputedStyle(el).contentVisibility);
    expect(lessonVisibility).toBe("auto");
  });

  test.describe("mobile viewport", () => {
    test.use({ viewport: { width: 375, height: 667 } });

    test("shelf rows are skipped and render on scroll at 375px", async ({ page }) => {
      await page.goto(SHELF_URL);
      const total = await page.locator(".shelf-book-row").count();
      const rendered = await renderedCount(page, ".shelf-book-row");
      expect(rendered).toBeGreaterThan(0);
      expect(rendered).toBeLessThan(total);
      expect(await rowRendered(page, ".shelf-book-row", "last")).toBe(false);

      await scrollListToBottom(page, ".shelf-book-row");
      expect(await rowRendered(page, ".shelf-book-row", "last")).toBe(true);
    });
  });
});
