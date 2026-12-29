import { expect, test, type Page } from "./fixtures";

// The terminal's error line is vocabulary only the extras chunk
// carries, so watching the scripts a visit fetches for it proves
// what that visit did — and did not — pay for.
const EXTRAS_MARKER = "command not found";

async function seed(page: Page): Promise<void> {
  await page.addInitScript(() => {
    localStorage.setItem("theme", "dark");
    localStorage.setItem(
      "fjp-consent",
      JSON.stringify({ version: 1, analytics: false, videos: false, expiresAt: Date.now() + 24 * 60 * 60 * 1000 }),
    );
  });
}

/** Counts the fetches of any script whose body carries the extras marker. */
function trackExtrasFetches(page: Page): () => number {
  let fetches = 0;
  page.on("response", async (response) => {
    if (response.request().resourceType() !== "script") return;
    const body = await response.text().catch(() => "");
    if (body.includes(EXTRAS_MARKER)) fetches += 1;
  });
  return () => fetches;
}

async function ex(page: Page, command: string): Promise<void> {
  await page.keyboard.type(`:${command}`);
  await page.keyboard.press("Enter");
}

test.describe("Vim extras, lazily loaded", () => {
  test("a passive visit never asks for the extras chunk, and core commands do not either", async ({ page }) => {
    const extrasFetches = trackExtrasFetches(page);
    await seed(page);
    await page.goto("/es/libros/estadisticas/");
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await page.locator("#shell-buffer").focus();

    // A core ex command runs end to end with the extras unloaded.
    await ex(page, "colorscheme fjp-light");
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    await page.waitForLoadState("networkidle");
    expect(extrasFetches()).toBe(0);
  });

  test("the first fold sequence loads the extras and still closes the folds", async ({ page }) => {
    const extrasFetches = trackExtrasFetches(page);
    await seed(page);
    await page.goto("/es/libros/estadisticas/");
    await page.locator("#shell-buffer").focus();

    await page.keyboard.type("zM");
    await expect(page.locator("h2[data-fold-closed='true']").first()).toBeAttached();
    await expect(page.locator("[data-editor-message]")).toHaveText("All folds closed");
    await expect.poll(extrasFetches).toBe(1);
  });

  test("an ex panel command loads the extras and opens the panel it asked for", async ({ page }) => {
    const extrasFetches = trackExtrasFetches(page);
    await seed(page);
    await page.goto("/es/");
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await page.locator("#shell-buffer").focus();

    await ex(page, "terminal");
    const panel = page.locator("[data-vim-panel]");
    await expect(panel).toHaveAttribute("data-visible", "true");
    await expect(panel).toHaveAttribute("data-mode", "terminal");
    await expect.poll(extrasFetches).toBe(1);
  });

  test("a failed chunk load reports on the message line and the next gesture retries", async ({ page }) => {
    await page.route("**/_astro/*.js", async (route) => {
      const response = await route.fetch();
      const body = await response.body();
      if (body.includes(EXTRAS_MARKER)) await route.abort();
      else await route.fulfill({ response });
    });
    await seed(page);
    await page.goto("/es/libros/estadisticas/");
    await page.locator("#shell-buffer").focus();

    await page.keyboard.type("zM");
    await expect(page.locator("[data-editor-message]")).toContainText("extras de Vim");
    await expect(page.locator("h2[data-fold-closed='true']")).toHaveCount(0);

    await page.unroute("**/_astro/*.js");
    await page.keyboard.type("zM");
    await expect(page.locator("h2[data-fold-closed='true']").first()).toBeAttached();
    await expect(page.locator("[data-editor-message]")).toHaveText("All folds closed");
  });

  test("the extras survive client navigation and are fetched only once", async ({ page }) => {
    const extrasFetches = trackExtrasFetches(page);
    await seed(page);
    await page.goto("/es/");
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await page.locator("#shell-buffer").focus();

    await ex(page, "terminal");
    await expect(page.locator("[data-vim-panel]")).toHaveAttribute("data-visible", "true");
    await page.locator("[data-vim-panel-close]").click();
    await expect(page.locator("[data-vim-panel]")).toHaveAttribute("data-visible", "false");

    await page.locator('aside[data-shell-rail] a[data-buffer-section="books"]').click();
    await expect(page).toHaveURL(/\/es\/libros\/?$/);
    await page.locator("#shell-buffer").focus();
    await ex(page, "registers");
    await expect(page.locator("[data-vim-panel]")).toHaveAttribute("data-visible", "true");
    await expect(page.locator("[data-vim-panel-title]")).toHaveText(":registers");
    expect(extrasFetches()).toBe(1);
  });

  test("the diff panel opens and closes without ever loading the extras", async ({ page }) => {
    const extrasFetches = trackExtrasFetches(page);
    await seed(page);
    await page.goto("/es/libros/1984-de-george-orwell");

    await page.locator(".frontmatter [data-git-changes-open]").click();
    const panel = page.locator("[data-vim-panel]");
    await expect(panel).toHaveAttribute("data-visible", "true");
    await expect(page.locator("[data-vim-panel-title]")).toHaveText(":diff");
    expect(extrasFetches()).toBe(0);

    await page.locator("[data-vim-panel-close]").click();
    await expect(panel).toHaveAttribute("data-visible", "false");
    expect(extrasFetches()).toBe(0);
  });
});
