import { test, expect } from "./fixtures";

// Pagination contract against the real .paginator markup. The previous
// suite selected .pagination, which no template renders, and guarded
// every assertion behind a count check, so it passed empty.
test.describe("pagination", () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() =>
      localStorage.setItem(
        "fjp-consent",
        JSON.stringify({ version: 1, analytics: false, videos: false, expiresAt: Date.now() + 86400000 }),
      ),
    );
  });

  test("books index paginates with current page marked and next link", async ({ page }) => {
    await page.goto("/es/libros/");
    const paginator = page.locator(".paginator");
    await expect(paginator).toBeVisible();
    await expect(paginator.locator(".paginator__page--current")).toHaveText("1");
    await expect(paginator.locator(".paginator__button--prev")).toHaveAttribute("aria-disabled", "true");
    await paginator.locator(".paginator__button--next").click();
    await expect(page).toHaveURL(/\/es\/libros\/pagina\/2\/?$/);
    await expect(page.locator(".paginator__page--current")).toHaveText("2");
  });

  test("page 2 links back to page 1 without a pagina/1 URL", async ({ page }) => {
    await page.goto("/es/libros/pagina/2/");
    const prev = page.locator(".paginator__button--prev");
    await expect(prev).toHaveAttribute("href", /\/es\/libros\/?$/);
    const hrefs = await page
      .locator(".paginator a")
      .evaluateAll((anchors) => anchors.map((a) => a.getAttribute("href")));
    expect(hrefs.some((href) => /pagina\/1\/?$/.test(href ?? ""))).toBe(false);
  });

  test("last page disables next", async ({ page }) => {
    await page.goto("/es/libros/");
    const last = page.locator(".paginator__button--last");
    await last.click();
    await expect(page.locator(".paginator__button--next")).toHaveAttribute("aria-disabled", "true");
    await expect(page.locator(".paginator__button--last")).toHaveCount(0);
  });

  test("out-of-range and malformed pages are 404 documents", async ({ page }) => {
    for (const path of ["/es/libros/pagina/999/", "/es/libros/pagina/0/", "/es/libros/pagina/abc/"]) {
      const response = await page.goto(path);
      expect(response?.status(), path).toBe(404);
    }
  });

  test("tutorials and posts paginate in both languages", async ({ page }) => {
    for (const path of ["/es/tutoriales/", "/en/tutorials/", "/es/publicaciones/", "/en/posts/"]) {
      await page.goto(path);
      await expect(page.locator(".paginator"), path).toBeVisible();
      await expect(page.locator(".paginator__page--current")).toHaveText("1");
    }
  });
});
