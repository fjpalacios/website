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
});
