/**
 * Print contract for editor-shell pages.
 *
 * Paper keeps the document and drops the chrome: statusline, toolbar actions,
 * explorer file list, skip link, shortcut dialog and consent notice have no
 * paper equivalent. The rail contacts print instead, mail/phone/web shown and
 * the X handle dropped, on the light paper palette.
 */

import { expect, test } from "./fixtures";

const TEST_URL = "/es/libros/estanteria/";

test.describe("Print Styles", () => {
  test("screen mode shows the editor chrome", async ({ page }) => {
    await page.goto(TEST_URL);

    await expect(page.locator("[data-editor-toolbar]")).toBeVisible();
    await expect(page.locator(".editor-toolbar__actions")).toBeVisible();
    await expect(page.locator(".editor-shell__rail .editor-explorer")).toBeVisible();
    await expect(page.locator("footer[data-editor-statusline]")).toBeVisible();
    await expect(page.locator("main.editor-shell__buffer")).toBeVisible();
  });

  test("print mode drops the chrome and keeps the document", async ({ page }) => {
    await page.goto(TEST_URL);
    await page.emulateMedia({ media: "print" });

    await expect(page.locator(".editor-shell__skip")).toBeHidden();
    await expect(page.locator(".editor-toolbar__actions")).toBeHidden();
    await expect(page.locator(".editor-shell__rail .editor-explorer")).toBeHidden();
    await expect(page.locator("footer[data-editor-statusline]")).toBeHidden();
    await expect(page.locator(".editor-statusline__shortcut-dialog")).toBeHidden();
    await expect(page.locator("[data-consent-banner]")).toBeHidden();

    await expect(page.locator("main.editor-shell__buffer")).toBeVisible();
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  });

  test("print mode shows mail, phone and web contacts and drops X", async ({ page }) => {
    await page.goto(TEST_URL);

    // On screen the print-only contact rows stay out of the rail.
    await expect(page.locator(".editor-shell__rail .editor-contacts__item--mail")).toBeHidden();
    await expect(page.locator(".editor-shell__rail .editor-contacts__item--phone")).toBeHidden();
    await expect(page.locator(".editor-shell__rail .editor-contacts__item--globe")).toBeHidden();
    await expect(page.locator(".editor-shell__rail .editor-contacts__item--x")).toBeVisible();

    await page.emulateMedia({ media: "print" });

    await expect(page.locator(".editor-shell__rail .editor-contacts__item--mail")).toBeVisible();
    await expect(page.locator(".editor-shell__rail .editor-contacts__item--phone")).toBeVisible();
    await expect(page.locator(".editor-shell__rail .editor-contacts__item--globe")).toBeVisible();
    await expect(page.locator(".editor-shell__rail .editor-contacts__item--x")).toBeHidden();
  });

  test("print mode uses the light paper palette", async ({ page }) => {
    await page.goto(TEST_URL);
    await page.emulateMedia({ media: "print" });

    const scheme = await page.evaluate(() => getComputedStyle(document.documentElement).colorScheme);
    expect(scheme).toBe("light");
    await expect(page.locator("main.editor-shell__buffer")).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  });
});
