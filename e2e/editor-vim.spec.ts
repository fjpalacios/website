import { expect, test, type Page } from "./fixtures";

async function openHome(page: Page, theme: "dark" | "light" = "dark"): Promise<void> {
  await page.addInitScript((pinnedTheme) => {
    localStorage.setItem("theme", pinnedTheme);
    localStorage.setItem(
      "fjp-consent",
      JSON.stringify({ version: 1, analytics: false, videos: false, expiresAt: Date.now() + 24 * 60 * 60 * 1000 }),
    );
  }, theme);
  await page.goto("/es/");
  await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
}

test.describe("Vim furniture", () => {
  test("search is a Telescope prompt with marker, counter and keyboard travel", async ({ page }) => {
    await openHome(page);
    await page.locator("#search-toggle").click();
    const input = page.locator(".pagefind-ui__search-input");
    await expect(input).toBeVisible();
    await expect(input).toBeFocused();

    await expect(page.locator(".search-modal__prompt")).toHaveText(">");
    await expect(page.locator(".search-modal__prompt")).toBeVisible();

    await input.fill("Orwell");
    const results = page.locator(".pagefind-ui__result");
    await expect(results.first()).toBeVisible({ timeout: 10000 });
    const loaded = await results.count();
    expect(loaded).toBeGreaterThan(1);
    // The counter denominator is Pagefind's reported total, which
    // can exceed the first loaded page of results.
    const total = Number.parseInt((await page.locator(".pagefind-ui__message").textContent()) ?? "", 10);
    expect(total).toBeGreaterThanOrEqual(loaded);
    await expect(page.locator("[data-search-counter]")).toHaveText(`1/${total}`);
    await expect(results.first()).toHaveAttribute("aria-selected", "true");
    await expect(results.first()).toHaveClass(/search-modal__result--selected/);
    await expect(input).toHaveAttribute("aria-activedescendant", "search-result-0");

    await page.keyboard.press("ArrowDown");
    await expect(page.locator("[data-search-counter]")).toHaveText(`2/${total}`);
    await expect(results.nth(1)).toHaveAttribute("aria-selected", "true");
    await expect(input).toBeFocused();

    // Ctrl-j/Ctrl-k are the pair the browser lets the page keep;
    // the hint promises those, never Ctrl-n/Ctrl-p.
    await expect(page.locator(".search-modal__telescope-hint")).toHaveText("Flechas/Ctrl-j/k · Enter · Esc");
    await page.keyboard.press("Control+k");
    await expect(page.locator("[data-search-counter]")).toHaveText(`1/${total}`);
    await expect(input).toBeFocused();
    await page.keyboard.press("Control+j");
    await expect(page.locator("[data-search-counter]")).toHaveText(`2/${total}`);
    await expect(input).toBeFocused();
    await page.keyboard.press("ArrowUp");
    await expect(page.locator("[data-search-counter]")).toHaveText(`1/${total}`);

    await page.keyboard.press("ArrowUp");
    await expect(page.locator("[data-search-counter]")).toHaveText(`${loaded}/${total}`);

    const selectedHref = await results
      .nth(loaded - 1)
      .locator(".pagefind-ui__result-link")
      .getAttribute("href");
    await page.keyboard.press("Enter");
    await expect.poll(() => new URL(page.url()).pathname).toBe(new URL(selectedHref!, page.url()).pathname);
  });

  test("Escape closes search and returns focus to the toggle", async ({ page }) => {
    await openHome(page);
    await page.locator("#search-toggle").click();
    const input = page.locator(".pagefind-ui__search-input");
    await expect(input).toBeFocused();
    await input.fill("Orwell");
    await expect(page.locator(".pagefind-ui__result").first()).toBeVisible({ timeout: 10000 });
    await page.keyboard.press("Escape");
    await expect(page.locator("#searchModal")).toHaveAttribute("aria-hidden", "true");
    await expect(page.locator("#search-toggle")).toBeFocused();
  });

  test("every buffer ends with tildes, and print drops them", async ({ page }) => {
    await openHome(page);
    for (const path of ["/es/", "/es/libros", "/es/acerca-de", "/es/no-existe-esta-pagina"]) {
      await page.goto(path);
      const eof = page.locator(".buffer-eof:visible");
      await expect(eof, path).toHaveCount(1);
      await expect(eof.locator("span")).toHaveText(["~", "~", "~"]);
      await expect(eof).toHaveAttribute("aria-hidden", "true");
    }
    await page.emulateMedia({ media: "print" });
    await expect(page.locator(".buffer-eof:visible")).toHaveCount(0);
    await page.emulateMedia({ media: "screen" });
    await page.goto("/es/cv/");
    await expect(page.locator(".buffer-eof:visible")).toHaveCount(1);
    await page.emulateMedia({ media: "print" });
    await expect(page.locator(".buffer-eof:visible")).toHaveCount(0);
  });

  test("the statusline mode wears its mode colour", async ({ page }) => {
    await openHome(page);
    const mode = page.locator(".editor-statusline__mode");
    await expect(mode).toHaveText("NORMAL");
    await expect(mode).toHaveAttribute("data-editor-mode", "normal");
    const background = (): Promise<string> => mode.evaluate((element) => getComputedStyle(element).backgroundColor);
    expect(await background()).toBe("rgb(239, 187, 53)");
    await mode.evaluate((element) => element.setAttribute("data-editor-mode", "insert"));
    expect(await background()).toBe("rgb(166, 226, 46)");
    await mode.evaluate((element) => element.setAttribute("data-editor-mode", "visual"));
    expect(await background()).toBe("rgb(199, 146, 234)");
  });

  test("the furniture fits a phone", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await openHome(page);
    await expect(page.locator(".buffer-eof:visible")).toHaveCount(1);
    await page.locator("#search-toggle").click();
    const input = page.locator(".pagefind-ui__search-input");
    await expect(input).toBeVisible();
    await input.fill("Orwell");
    await expect(page.locator(".pagefind-ui__result").first()).toBeVisible({ timeout: 10000 });
    await expect(page.locator("[data-search-counter]")).toBeVisible();
    const dialog = await page.locator(".search-modal__content").boundingBox();
    expect(dialog!.x).toBeGreaterThanOrEqual(0);
    expect(dialog!.x + dialog!.width).toBeLessThanOrEqual(390);
  });
});
