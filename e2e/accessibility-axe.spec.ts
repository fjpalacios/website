import AxeBuilder from "@axe-core/playwright";

import { test, expect } from "./fixtures";

// One axe pass per page kind and theme. Re-scanning the same template
// through every taxonomy twin proved the same markup repeatedly;
// keyboard, focus and target behaviour lives in
// accessibility-extended.spec.ts.
const PAGES = [
  "/es/",
  "/en/",
  "/es/libros/",
  "/es/libros/pagina/2/",
  "/es/libros/apocalipsis-de-stephen-king/",
  "/es/tutoriales/",
  "/es/tutoriales/primeros-pasos-con-git/",
  "/es/publicaciones/",
  "/es/autores/",
  "/es/autores/stephen-king/",
  "/es/categorias/",
  "/es/generos/terror/",
  "/es/editoriales/penguin-random-house/",
  "/es/series/",
  "/es/retos/reto-lectura-2017/",
  "/es/cursos/",
  "/es/acerca-de/",
  "/es/feeds/",
];

for (const path of PAGES) {
  test(`no axe violations ${path}`, async ({ page }) => {
    await page.goto(path);
    const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
    expect(results.violations).toEqual([]);
  });
}

for (const theme of ["light", "dark"] as const) {
  test(`no axe violations home ${theme} with search open`, async ({ page }) => {
    await page.addInitScript((value) => localStorage.setItem("theme", value), theme);
    await page.goto("/es/");
    await page.locator("#search-toggle").click();
    await expect(page.locator(".search-modal")).toBeVisible();
    await expect(page.locator(".pagefind-ui__search-input")).toBeVisible();
    const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
    expect(results.violations).toEqual([]);
  });
}

test("mobile home has no axe violations and targets reach 44px", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 667 });
  await page.goto("/es/");
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
  expect(results.violations).toEqual([]);
  const small = await page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>("a[href], button, [role='button']")]
      .filter((el) => {
        const rect = el.getBoundingClientRect();
        const style = getComputedStyle(el);
        if (rect.width === 0 || rect.height === 0 || style.visibility === "hidden") return false;
        // Inline links inside prose are exempt from target sizing
        // (WCAG 2.5.8); chrome controls are not.
        if (el.closest(".prose, p")) return false;
        return rect.height < 44 || rect.width < 24;
      })
      .map(
        (el) =>
          `${el.tagName}.${el.className} ${el.textContent?.trim().slice(0, 40)} ${Math.round(el.getBoundingClientRect().width)}x${Math.round(el.getBoundingClientRect().height)}`,
      ),
  );
  expect(small).toEqual([]);
});
