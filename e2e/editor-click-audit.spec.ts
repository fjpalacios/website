import { expect, test, type Page } from "./fixtures";

/**
 * Dead-click audit: every mouse promise the shell makes, clicked
 * for real AFTER a client-side navigation. A binding made against
 * the first page's DOM dies when the ClientRouter swaps the buffer
 * — the panel close button did exactly that — while a full page
 * load (page.goto) keeps it alive, so no test here may reach its
 * target page with goto alone: it walks in through the UI, the way
 * a reader does.
 */

async function seedConsent(page: Page, videos = false): Promise<void> {
  await page.addInitScript((allowVideos: boolean) => {
    localStorage.setItem("theme", "dark");
    localStorage.setItem(
      "fjp-consent",
      JSON.stringify({
        version: 1,
        analytics: false,
        videos: allowVideos,
        expiresAt: Date.now() + 24 * 60 * 60 * 1000,
      }),
    );
  }, videos);
}

async function ex(page: Page, command: string): Promise<void> {
  await page.locator("#shell-buffer").focus();
  await page.keyboard.type(`:${command}`);
  await page.keyboard.press("Enter");
}

function explorerLink(page: Page, section: string) {
  return page.locator(`aside[data-shell-rail] a[data-buffer-section="${section}"]`);
}

// A URL read from the DOM goes into a RegExp below: every
// metacharacter — backslash included, or the escape itself breaks —
// must be escaped, or the pattern can silently match another URL.
function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

async function openPanel(page: Page, command: string, title: string | RegExp): Promise<void> {
  await ex(page, command);
  const panel = page.locator("[data-vim-panel]");
  await expect(panel).toHaveAttribute("data-visible", "true");
  await expect(page.locator("[data-vim-panel-title]")).toHaveText(title);
}

async function closePanelWithMouse(page: Page): Promise<void> {
  await page.locator("[data-vim-panel-close]").click();
  await expect(page.locator("[data-vim-panel]")).toHaveAttribute("data-visible", "false");
}

test.describe("Dead-click audit (after client-side navigation)", () => {
  test("the Vim panel close button closes the diff after walking in from the author", async ({ page }) => {
    await seedConsent(page);
    await page.goto("/es/autores/george-orwell");
    await page.locator('a[href="/es/libros/1984-de-george-orwell"]').first().click();
    await expect(page).toHaveURL(/\/es\/libros\/1984-de-george-orwell$/);

    await page.locator("[data-git-changes-open]").click();
    await expect(page.locator("[data-vim-panel]")).toHaveAttribute("data-visible", "true");
    await expect(page.locator("[data-vim-panel-title]")).toHaveText(":diff");

    await closePanelWithMouse(page);
  });

  test("the Vim panel close button closes registers, marks, jumps, help and terminal", async ({ page }) => {
    await seedConsent(page);
    await page.goto("/es/");
    // Arrive by router, not by load: the panel on this second page
    // is a fresh element, which is where the lost binding showed.
    await explorerLink(page, "tutorials").click();
    await expect(page).toHaveURL(/\/es\/tutoriales\/?$/);

    await openPanel(page, "registers", ":registers");
    await closePanelWithMouse(page);

    await openPanel(page, "marks", ":marks");
    await closePanelWithMouse(page);

    await openPanel(page, "jumps", ":jumps");
    await closePanelWithMouse(page);

    await openPanel(page, "help fjp.es", ":help fjp.es");
    await closePanelWithMouse(page);

    await openPanel(page, "terminal", ":terminal");
    await closePanelWithMouse(page);
  });

  test("the Vim panel close button closes the quickfix list", async ({ page }) => {
    await seedConsent(page);
    await page.goto("/es/");
    await explorerLink(page, "posts").click();
    await expect(page).toHaveURL(/\/es\/publicaciones\/?$/);

    // A real search first: the quickfix list is its result set.
    await page.locator("#search-toggle").click();
    const modal = page.locator("#searchModal");
    await expect(modal).toHaveAttribute("aria-hidden", "false");
    await page.locator(".pagefind-ui__search-input").fill("git");
    await expect(page.locator(".pagefind-ui__result").first()).toBeVisible();
    // The list is stored when Pagefind's answer settles through the
    // observer; closing before that would race the store, not the site.
    await expect.poll(() => page.evaluate(() => sessionStorage.getItem("editor-quickfix"))).toContain('"query":"git"');
    await page.keyboard.press("Escape");
    await expect(modal).toHaveAttribute("aria-hidden", "true");

    await openPanel(page, "copen", /:copen/);
    await closePanelWithMouse(page);
  });

  test("the panel terminal answers commands and exits after client-side navigation", async ({ page }) => {
    await seedConsent(page);
    await page.goto("/es/");
    await explorerLink(page, "tutorials").click();
    await expect(page).toHaveURL(/\/es\/tutoriales\/?$/);

    await openPanel(page, "terminal", ":terminal");
    const input = page.locator("[data-vim-terminal-input]");
    await input.click();
    await input.fill("whoami");
    await input.press("Enter");
    // A dead submit reloads the page instead of answering.
    await expect(page.locator("[data-vim-panel-output]")).toContainText("fjpalacios");
    await expect(page).toHaveURL(/\/es\/tutoriales\/?$/);

    await input.fill("exit");
    await input.press("Enter");
    await expect(page.locator("[data-vim-panel]")).toHaveAttribute("data-visible", "false");
  });

  test("bufferline tabs switch and close with the mouse after client-side navigation", async ({ page }) => {
    await seedConsent(page);
    await page.goto("/es/");
    await explorerLink(page, "tutorials").click();
    await expect(page).toHaveURL(/\/es\/tutoriales\/?$/);
    await explorerLink(page, "books").click();
    await expect(page).toHaveURL(/\/es\/libros\/?$/);

    const booksTab = page.locator('[data-buffer-tab="books"]');
    const tutorialsTab = page.locator('[data-buffer-tab="tutorials"]');
    await expect(booksTab).toBeVisible();
    await expect(tutorialsTab).toBeVisible();

    // A background tab answers its link.
    await tutorialsTab.locator("a").click();
    await expect(page).toHaveURL(/\/es\/tutoriales\/?$/);

    // The pinned home pair never offers a close button.
    await expect(page.locator('[data-close-buffer="home"]')).toHaveCount(0);
    await expect(page.locator('[data-close-buffer="experience"]')).toHaveCount(0);
    await expect(page.locator(".editor-toolbar__tab--home")).toBeVisible();
    await expect(page.locator(".editor-toolbar__tab--experience")).toBeVisible();

    // The × of a background tab closes it and announces the bdelete.
    await page.locator('[data-close-buffer="books"]').click();
    await expect(booksTab).toHaveCount(0);
    await expect(page.locator("[data-editor-message]")).toContainText(":bdelete libros.md");
  });

  test("search opens, a result travels and the mouse closes it, after client-side navigation", async ({ page }) => {
    await seedConsent(page);
    await page.goto("/es/");
    await explorerLink(page, "posts").click();
    await expect(page).toHaveURL(/\/es\/publicaciones\/?$/);

    const modal = page.locator("#searchModal");
    await page.locator("#search-toggle").click();
    await expect(modal).toHaveAttribute("aria-hidden", "false");
    await page.locator(".pagefind-ui__search-input").fill("git");
    const firstResult = page.locator(".pagefind-ui__result-link").first();
    await expect(firstResult).toBeVisible();
    const href = await firstResult.getAttribute("href");
    await firstResult.click();
    await expect(page).toHaveURL(new RegExp(`${escapeRegExp(href ?? "")}$`));
    await expect(modal).toHaveAttribute("aria-hidden", "true");

    // The × closes it.
    await page.locator("#search-toggle").click();
    await expect(modal).toHaveAttribute("aria-hidden", "false");
    await page.locator(".search-modal__close").click();
    await expect(modal).toHaveAttribute("aria-hidden", "true");

    // And so does the backdrop.
    await page.locator("#search-toggle").click();
    await expect(modal).toHaveAttribute("aria-hidden", "false");
    await page.locator(".search-modal__backdrop").click({ position: { x: 5, y: 5 } });
    await expect(modal).toHaveAttribute("aria-hidden", "true");
  });

  test("theme, shortcuts toggle, help dialog and language answer the mouse after navigation", async ({ page }) => {
    await seedConsent(page);
    await page.goto("/es/");
    await explorerLink(page, "books").click();
    await expect(page).toHaveURL(/\/es\/libros\/?$/);

    const root = page.locator("html");
    await expect(root).toHaveAttribute("data-theme", "dark");
    await page.locator("#theme-toggle").click();
    await expect(root).toHaveAttribute("data-theme", "light");
    await page.locator("#theme-toggle").click();
    await expect(root).toHaveAttribute("data-theme", "dark");

    // The shortcuts toggle lives in the help dialog's header: the
    // statusline button opens the dialog and the toggle answers
    // inside it, which is the only mouse path a reader has to it.
    await page.locator(".editor-statusline__shortcut-help").click();
    const dialog = page.locator(".editor-statusline__shortcut-dialog");
    await expect(dialog).toBeVisible();
    await expect(dialog).toHaveJSProperty("open", true);
    const shortcuts = page.locator(".editor-statusline__shortcuts");
    const pressedBefore = await shortcuts.getAttribute("aria-pressed");
    await shortcuts.click();
    await expect(shortcuts).not.toHaveAttribute("aria-pressed", pressedBefore ?? "");
    await shortcuts.click();
    await expect(shortcuts).toHaveAttribute("aria-pressed", pressedBefore ?? "");
    await dialog.locator(".editor-dialog__close").click();
    await expect(dialog).toHaveJSProperty("open", false);

    // The language switcher only arms where the other language has
    // content — the books index has none — so this leg starts from
    // home, whose tab is a router trip like any other.
    await page.locator(".editor-toolbar__tab--home").click();
    await expect(page).toHaveURL(/\/es\/?(#.*)?$/);
    await page.locator("[data-lang-switcher-ready]").click();
    await expect(page).toHaveURL(/\/en\/?(#.*)?$/);
  });

  test("consent configure and save answer the mouse after client-side navigation", async ({ page }) => {
    // No consent seed: the banner is up and must keep answering
    // after the router swaps the page under it.
    await page.goto("/es/");
    const banner = page.locator("[data-consent-banner]");
    await expect(banner).toBeVisible();

    await explorerLink(page, "tutorials").click();
    await expect(page).toHaveURL(/\/es\/tutoriales\/?$/);
    await expect(banner).toBeVisible();

    await page.locator("[data-consent-settings]").click();
    await expect(page.locator("[data-consent-panel]")).toBeVisible();
    await page.locator("[data-consent-save]").click();
    await expect(banner).toBeHidden();
    const stored = await page.evaluate(() => localStorage.getItem("fjp-consent"));
    expect(stored).not.toBeNull();
  });

  test("consent accept answers the mouse after client-side navigation", async ({ page }) => {
    await page.goto("/es/");
    await explorerLink(page, "books").click();
    await expect(page).toHaveURL(/\/es\/libros\/?$/);

    const banner = page.locator("[data-consent-banner]");
    await expect(banner).toBeVisible();
    await page.locator("[data-consent-accept]").click();
    await expect(banner).toBeHidden();
    const stored = await page.evaluate(() => localStorage.getItem("fjp-consent"));
    expect(stored).toContain('"analytics":true');
  });

  test("code copy and the long-block fold answer the mouse after client-side navigation", async ({ page, context }) => {
    await seedConsent(page);
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await page.goto("/es/");
    await explorerLink(page, "tutorials").click();
    await expect(page).toHaveURL(/\/es\/tutoriales\/?$/);
    await page.locator('a[href="/es/tutoriales/el-runtime-que-ya-traes"]').first().click();
    await expect(page).toHaveURL(/el-runtime-que-ya-traes\/?$/);

    const copyButton = page.locator(".code-copy-button").first();
    await expect(copyButton).toBeVisible();
    await copyButton.click();
    await expect(copyButton).toHaveClass(/copied/);
    await expect(page.locator("[data-editor-message]")).toContainText("yanked");

    const fold = page.locator(".code-fold-button").first();
    await expect(fold).toBeVisible();
    const block = page.locator("pre[data-folded]").first();
    await expect(block).toHaveAttribute("data-folded", "true");
    await fold.click();
    await expect(block).toHaveAttribute("data-folded", "false");
    await expect(fold).toHaveAttribute("aria-expanded", "true");
    await fold.click();
    await expect(block).toHaveAttribute("data-folded", "true");
  });

  test("paginator and the home view-all answer the mouse after client-side navigation", async ({ page }) => {
    await seedConsent(page);
    await page.goto("/es/");
    await page.getByRole("link", { name: /ver todas las publicaciones/i }).click();
    await expect(page).toHaveURL(/\/es\/publicaciones\/?$/);

    await explorerLink(page, "books").click();
    await expect(page).toHaveURL(/\/es\/libros\/?$/);
    await page.locator(".paginator__button--next").click();
    await expect(page).toHaveURL(/\/es\/libros\/pagina\/2\/?$/);
  });

  test("share links fire after client-side navigation", async ({ page }) => {
    await seedConsent(page);
    await page.goto("/es/");
    await explorerLink(page, "posts").click();
    await expect(page).toHaveURL(/\/es\/publicaciones\/?$/);
    // The publications feed mixes posts and tutorials; either
    // detail carries the Colabora share block.
    await page.locator(".publication-row a").first().click();
    await expect(page).toHaveURL(/\/es\/(publicaciones|tutoriales)\/[^/]+\/?$/);

    const shareLink = page.locator(".share a[href^='https://']").first();
    await expect(shareLink).toBeVisible();
    const target = new URL((await shareLink.getAttribute("href")) as string);
    const fired = page.waitForEvent("request", {
      predicate: (request) => request.url().startsWith(`${target.protocol}//${target.host}`),
      timeout: 5000,
    });
    await shareLink.click();
    await fired;
  });

  test("the YouTube facade plays after client-side navigation", async ({ page }) => {
    await seedConsent(page, true);
    await page.goto("/es/");
    // The books index paginates this book away; the author's page
    // lists it, which makes the walk two router trips deep.
    await explorerLink(page, "authors").click();
    await expect(page).toHaveURL(/\/es\/autores\/?$/);
    await page.locator('a[href="/es/autores/james-rhodes"]').first().click();
    await expect(page).toHaveURL(/james-rhodes\/?$/);
    await page.locator('a[href="/es/libros/instrumental-de-james-rhodes"]').first().click();
    await expect(page).toHaveURL(/instrumental-de-james-rhodes\/?$/);

    const play = page.locator(".youtube-embed__play").first();
    await expect(play).toBeVisible();
    await play.click();
    await expect(page.locator(".youtube-embed__iframe").first()).toBeAttached();
  });

  test("the CV buffer tabs answer the mouse after client-side navigation", async ({ page }) => {
    await seedConsent(page);
    await page.goto("/es/");
    // The CV is not a bufferline section: its explorer file carries
    // no data-buffer-section and is reached by its href.
    await page.locator('aside[data-shell-rail] a[href="/es/cv/"]').click();
    await expect(page).toHaveURL(/\/es\/cv\/?$/);

    const detailTab = page.locator(".editor-toolbar__tab--detail");
    await detailTab.click();
    await expect(detailTab).toHaveAttribute("aria-current", "location");
    const summaryTab = page.locator(".editor-toolbar__tab--buffer");
    await summaryTab.click();
    await expect(summaryTab).toHaveAttribute("aria-current", "location");
  });

  test("the mobile explorer opens and navigates", async ({ page }) => {
    await seedConsent(page);
    await page.setViewportSize({ width: 375, height: 667 });
    await page.goto("/es/");
    const explorer = page.locator("details[data-editor-mobile-explorer]");
    await expect(explorer).toBeVisible();
    await explorer.locator("summary").click();
    await expect(explorer).toHaveJSProperty("open", true);
    await explorer.locator('a[data-buffer-section="tutorials"]').click();
    await expect(page).toHaveURL(/\/es\/tutoriales\/?$/);
  });
});
