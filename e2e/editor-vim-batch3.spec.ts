import { expect, test, type Page } from "./fixtures";

async function openHome(page: Page): Promise<void> {
  await page.addInitScript(() => {
    localStorage.setItem("theme", "dark");
    localStorage.setItem(
      "fjp-consent",
      JSON.stringify({ version: 1, analytics: false, videos: false, expiresAt: Date.now() + 24 * 60 * 60 * 1000 }),
    );
  });
  await page.goto("/es/");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.locator("#shell-buffer").focus();
}

async function ex(page: Page, command: string): Promise<void> {
  await page.keyboard.type(`:${command}`);
  await page.keyboard.press("Enter");
}

test.describe("Vim batch three", () => {
  test(":help opens tagged help and refuses unknown tags with E149", async ({ page }) => {
    await openHome(page);
    await ex(page, "help folds");
    const panel = page.locator("[data-vim-panel]");
    await expect(panel).toHaveAttribute("data-visible", "true");
    await expect(page.locator("[data-vim-panel-title]")).toHaveText(":help folds");
    await expect(page.locator("[data-vim-panel-output]")).toContainText("zc");
    await page.keyboard.press("Escape");
    await expect(panel).toHaveAttribute("data-visible", "false");

    await ex(page, "help nowhere");
    await expect(page.locator("[data-editor-message]")).toHaveText("E149: Sorry, no help for nowhere");
  });

  test(":terminal answers whoami and neofetch from the page itself", async ({ page }) => {
    await openHome(page);
    await ex(page, "terminal");
    const panel = page.locator("[data-vim-panel]");
    await expect(panel).toHaveAttribute("data-mode", "terminal");
    const input = page.locator("[data-vim-terminal-input]");
    await expect(input).toBeFocused();
    await input.fill("whoami");
    await page.keyboard.press("Enter");
    await expect(page.locator("[data-vim-panel-output]")).toContainText("fjpalacios");
    await input.fill("neofetch");
    await page.keyboard.press("Enter");
    await expect(page.locator("[data-vim-panel-output]")).toContainText("Buffers open:");
    await input.fill("exit");
    await page.keyboard.press("Enter");
    await expect(panel).toHaveAttribute("data-visible", "false");
  });

  test(":registers lists what was yanked, newest first", async ({ page }) => {
    await openHome(page);
    const heading = page.locator("#shell-buffer h2, #shell-buffer h1").first();
    await heading.dblclick();
    await page.keyboard.press("Control+c");
    await ex(page, "registers");
    const panel = page.locator("[data-vim-panel]");
    await expect(panel).toHaveAttribute("data-visible", "true");
    await expect(page.locator("[data-vim-panel-output]")).toContainText('"0');
  });

  test("folds close and open the books-by-year section with zM/zR and zc/zo", async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem("theme", "dark");
      localStorage.setItem(
        "fjp-consent",
        JSON.stringify({ version: 1, analytics: false, videos: false, expiresAt: Date.now() + 24 * 60 * 60 * 1000 }),
      );
    });
    await page.goto("/es/libros/estadisticas/");
    await page.locator("#shell-buffer").focus();
    const rows = page.locator(".editor-book-stats__rows").first();
    await expect(rows).toBeVisible();
    await page.keyboard.type("zM");
    await expect(rows).toBeHidden();
    await page.keyboard.type("zR");
    await expect(rows).toBeVisible();
    await page.keyboard.type("zc");
    await expect(rows).toBeHidden();
    await page.keyboard.type("zo");
    await expect(rows).toBeVisible();
  });

  test("folds follow the reading position after scrolling, not an earlier click", async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem("theme", "dark");
      localStorage.setItem(
        "fjp-consent",
        JSON.stringify({ version: 1, analytics: false, videos: false, expiresAt: Date.now() + 24 * 60 * 60 * 1000 }),
      );
    });
    await page.goto("/es/tutoriales/python-repl-interprete-interactivo/");
    await page.locator("#shell-buffer").focus();
    // A click early in the article leaves the DOM caret there; the
    // folds must still act on the section being read after scrolling.
    await page.locator("#shell-buffer p").nth(3).click();
    const first = page.locator("#shell-buffer h2", { hasText: "¿Qué es el REPL?" });
    const target = page.locator("#shell-buffer h2", { hasText: "Funciones de ayuda integradas" });
    await target.evaluate((el) => el.scrollIntoView({ block: "start" }));
    await page.keyboard.press("z");
    await page.keyboard.press("c");
    await expect(target).toHaveAttribute("data-fold-closed", "true");
    await expect(first).not.toHaveAttribute("data-fold-closed", "true");
    await page.keyboard.press("z");
    await page.keyboard.press("o");
    await expect(target).toHaveAttribute("data-fold-closed", "false");
  });

  test("zo reopens a closed fold whose heading is on screen, not the section at the reading line", async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem("theme", "dark");
      localStorage.setItem(
        "fjp-consent",
        JSON.stringify({ version: 1, analytics: false, videos: false, expiresAt: Date.now() + 24 * 60 * 60 * 1000 }),
      );
    });
    await page.goto("/es/libros/la-princesa-de-hielo-camilla-lackberg");
    await page.locator("#shell-buffer").focus();
    const autora = page.locator("#shell-buffer h2", { hasText: "La autora" });
    const resena = page.locator("#shell-buffer h2", { hasText: "Reseña" });
    const resenaBody = resena.locator("xpath=following-sibling::*[1]");
    // Close Reseña from its own reading position.
    await resena.evaluate((el) => el.scrollIntoView({ block: "start" }));
    await page.keyboard.press("z");
    await page.keyboard.press("c");
    await expect(resena).toHaveAttribute("data-fold-closed", "true");
    await expect(resenaBody).toBeHidden();
    // Scroll back up: La autora owns the reading line again and the
    // closed Reseña heading sits mid-window. zo must reopen the fold
    // the reader can see, and the message must report that real change.
    await autora.evaluate((el) => el.scrollIntoView({ block: "start" }));
    await page.keyboard.press("z");
    await page.keyboard.press("o");
    await expect(resena).toHaveAttribute("data-fold-closed", "false");
    await expect(resenaBody).toBeVisible();
    await expect(page.locator("[data-editor-message]")).toHaveText("1 fold opened");
    // With nothing closed in view, zo changes nothing and says so.
    await autora.evaluate((el) => el.scrollIntoView({ block: "start" }));
    await page.keyboard.press("z");
    await page.keyboard.press("o");
    await expect(page.locator("[data-editor-message]")).toHaveText("Fold already open");
  });

  test("zM and zR work with a real Shift keypress between z and the letter", async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem("theme", "dark");
      localStorage.setItem(
        "fjp-consent",
        JSON.stringify({ version: 1, analytics: false, videos: false, expiresAt: Date.now() + 24 * 60 * 60 * 1000 }),
      );
    });
    await page.goto("/es/libros/estadisticas/");
    await page.locator("#shell-buffer").focus();
    const rows = page.locator(".editor-book-stats__rows").first();
    await expect(rows).toBeVisible();
    // A physical keyboard sends a Shift keydown before M or R; the
    // pending z sequence has to survive it.
    await page.keyboard.press("z");
    await page.keyboard.down("Shift");
    await page.keyboard.press("M");
    await page.keyboard.up("Shift");
    await expect(rows).toBeHidden();
    await page.keyboard.press("z");
    await page.keyboard.down("Shift");
    await page.keyboard.press("R");
    await page.keyboard.up("Shift");
    await expect(rows).toBeVisible();
  });

  test("marks jump across buffers and back", async ({ page }) => {
    await openHome(page);
    await page.keyboard.type("ma");
    await expect(page.locator("[data-editor-message]")).toHaveText("Mark 'a' set");
    await ex(page, "e libros");
    await expect(page).toHaveURL(/\/es\/libros\/?$/);
    await page.locator("#shell-buffer").focus();
    await page.keyboard.type("'a");
    await expect(page).toHaveURL(/\/es\/?$/);
  });

  test("quickfix walks the last search with :cnext and lists it with :copen", async ({ page }) => {
    await openHome(page);
    await page.locator("#search-toggle").click();
    const input = page.locator(".pagefind-ui__search-input");
    await expect(input).toBeVisible();
    await input.fill("Orwell");
    const firstResult = page.locator(".pagefind-ui__result-link").first();
    await expect(firstResult).toBeVisible({ timeout: 10000 });
    const firstHref = await firstResult.getAttribute("href");
    expect(firstHref).toBeTruthy();
    await page.keyboard.press("Escape");
    await page.locator("#shell-buffer").focus();

    await ex(page, "copen");
    await expect(page.locator("[data-vim-panel-output]")).toContainText("Orwell");
    await page.keyboard.press("Escape");
    await page.locator("#shell-buffer").focus();
    await ex(page, "cnext");
    await expect(page).toHaveURL(new RegExp(`${firstHref?.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`));
  });

  test("the jumplist walks back and forward with Ctrl-o and Ctrl-i", async ({ page }) => {
    await openHome(page);
    await ex(page, "e libros");
    await expect(page).toHaveURL(/\/es\/libros\/?$/);
    // The jumplist entry lands on page-load, which can trail the URL
    // while the view transition settles.
    await expect.poll(() => page.evaluate(() => sessionStorage.getItem("editor-jumplist"))).toContain("/es/libros");
    await page.locator("#shell-buffer").focus();
    await page.keyboard.press("Control+o");
    await expect(page).toHaveURL(/\/es\/?$/);
    await page.locator("#shell-buffer").focus();
    await page.keyboard.press("Control+i");
    await expect(page).toHaveURL(/\/es\/libros\/?$/);
    await ex(page, "jumps");
    await expect(page.locator("[data-vim-panel-output]")).toContainText("/es/libros");
  });

  test("qa records ex commands and @a replays them", async ({ page }) => {
    await openHome(page);
    await page.keyboard.type("qa");
    await expect(page.locator("[data-editor-message]")).toHaveText("recording @a");
    await ex(page, "colorscheme fjp-light");
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    await page.locator("#shell-buffer").focus();
    await page.keyboard.press("q");
    await ex(page, "colorscheme fjp-dark");
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await page.locator("#shell-buffer").focus();
    await page.keyboard.type("@a");
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  });
});
