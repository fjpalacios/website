import { expect, test, type Page } from "./fixtures";

// Heading outline contract over the generated HTML. The full build is
// audited by hand when this changes; these routes pin one representative
// of each shape that can break the outline: the consent banner that sits
// before the h1 in the DOM, the grouped taxonomy indexes (letters under
// the h1, and under a screen-reader h2 on the authors index), and MDX
// bodies whose first heading must be the section level, and the CV, whose
// sidebar sections are h2 in a rail that renders left of the h1.
const ROUTES = [
  "/es/",
  "/es/categorias/",
  "/en/categories/",
  "/es/generos/",
  "/es/editoriales/",
  "/es/series/",
  "/es/retos/",
  "/es/autores/",
  "/es/publicaciones/presentacion-curso-nodejs-para-backend/",
  "/es/tutoriales/como-instalar-git-linux-macos-windows/",
  "/es/libros/1984-de-george-orwell/",
  "/es/cv/",
  "/en/cv/",
] as const;

async function headingLevels(page: Page): Promise<number[]> {
  return page.evaluate(() =>
    [...document.querySelectorAll("h1, h2, h3, h4, h5, h6")].map((heading) => Number(heading.tagName.slice(1))),
  );
}

test.describe("heading hierarchy", () => {
  for (const route of ROUTES) {
    test(`${route} opens with its only h1 and never skips a level`, async ({ page }) => {
      await page.goto(route);

      const levels = await headingLevels(page);
      expect(levels.length).toBeGreaterThan(0);
      expect(levels[0]).toBe(1);
      expect(levels.filter((level) => level === 1)).toHaveLength(1);
      for (let index = 1; index < levels.length; index += 1) {
        expect(levels[index], `h${levels[index - 1]} -> h${levels[index]} at heading ${index}`).toBeLessThanOrEqual(
          levels[index - 1] + 1,
        );
      }

      // The banner precedes the h1 in the DOM, so its title is a
      // labelled paragraph, never a heading in the outline.
      await expect(page.locator("#consent-title")).toHaveCount(1);
      const consentTitleTag = await page.evaluate(() => document.querySelector("#consent-title")?.tagName);
      expect(consentTitleTag).toBe("P");
      await expect(page.locator("[data-consent-banner]")).toHaveAttribute("aria-labelledby", "consent-title");
    });
  }

  test("taxonomy letters sit one level below the heading that introduces them", async ({ page }) => {
    await page.goto("/es/categorias/");
    const categoryLetters = page.locator(".taxonomy-list-grouped__section-header");
    expect(await categoryLetters.count()).toBeGreaterThan(0);
    expect(await categoryLetters.first().evaluate((element) => element.tagName)).toBe("H2");

    // The authors index introduces the directory with a screen-reader
    // h2, so its letters stay h3.
    await page.goto("/es/autores/");
    const authorLetters = page.locator(".taxonomy-list-grouped__section-header");
    expect(await authorLetters.count()).toBeGreaterThan(0);
    expect(await authorLetters.first().evaluate((element) => element.tagName)).toBe("H3");
  });
});
