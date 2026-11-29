import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";

/**
 * Book detail publishes its trail in `nav.editor-book__breadcrumbs` and the
 * tutorial reading page in `nav.editor-tutorial-masthead__breadcrumbs`. Both
 * render the same trail, so a case accepts either container instead of
 * depending on one page template's class name.
 */
const BREADCRUMB_NAV = "nav.editor-book__breadcrumbs, nav.editor-tutorial-masthead__breadcrumbs";

interface BreadcrumbTrail {
  home: string;
  homeHref: RegExp;
  section: string;
  sectionHref: RegExp;
  current: string;
}

/**
 * Asserts the full trail contract: home → section → current entry, in order,
 * with literal separators that assistive technology skips, exact link targets
 * and `aria-current` on the last, non-linked entry.
 */
async function expectBreadcrumbTrail(page: Page, trail: BreadcrumbTrail): Promise<void> {
  const breadcrumbs = page.locator(BREADCRUMB_NAV);
  await expect(breadcrumbs).toHaveCount(1);
  await expect(breadcrumbs).toBeVisible();

  const parts = breadcrumbs.locator("a, span");
  await expect(parts).toHaveCount(5);

  // Trail order: home, separator, section, separator, current page.
  await expect(parts.nth(0)).toHaveText(trail.home);
  await expect(parts.nth(0)).toHaveAttribute("href", trail.homeHref);
  await expect(parts.nth(2)).toHaveText(trail.section);
  await expect(parts.nth(2)).toHaveAttribute("href", trail.sectionHref);

  // Separators are literal slashes and hidden from assistive technology.
  await expect(parts.nth(1)).toHaveText("/");
  await expect(parts.nth(3)).toHaveText("/");
  await expect(parts.nth(1)).toHaveAttribute("aria-hidden", "true");
  await expect(parts.nth(3)).toHaveAttribute("aria-hidden", "true");

  // The current page closes the trail and is not a link.
  await expect(breadcrumbs.locator("a")).toHaveCount(2);
  await expect(parts.nth(4)).toHaveAttribute("aria-current", "page");
  await expect(parts.nth(4)).toHaveText(trail.current);
}

test.describe("Breadcrumbs", () => {
  test.describe("Book Detail Pages", () => {
    test("should display breadcrumbs on Spanish book detail page", async ({ page }) => {
      await page.goto("/es/libros/area-81-de-stephen-king");

      await expectBreadcrumbTrail(page, {
        home: "Inicio",
        homeHref: /^\/es\/$/,
        section: "Libros",
        sectionHref: /^\/es\/libros$/,
        current: "Área 81, de Stephen King",
      });
    });

    test("should display breadcrumbs on another Spanish book detail page", async ({ page }) => {
      await page.goto("/es/libros/1984-de-george-orwell");

      await expectBreadcrumbTrail(page, {
        home: "Inicio",
        homeHref: /^\/es\/$/,
        section: "Libros",
        sectionHref: /^\/es\/libros$/,
        current: "1984, de George Orwell",
      });
    });

    test("should have BreadcrumbList schema on book detail page", async ({ page }) => {
      await page.goto("/es/libros/area-81-de-stephen-king");

      // Get all script tags with type="application/ld+json"
      const scripts = await page.locator('script[type="application/ld+json"]').all();

      // Find the BreadcrumbList schema
      let breadcrumbSchema = null;
      for (const script of scripts) {
        const content = await script.textContent();
        if (content) {
          const json = JSON.parse(content);
          if (json["@type"] === "BreadcrumbList") {
            breadcrumbSchema = json;
            break;
          }
        }
      }

      expect(breadcrumbSchema).not.toBeNull();
      expect(breadcrumbSchema?.["@context"]).toBe("https://schema.org");
      expect(breadcrumbSchema?.itemListElement).toHaveLength(3);

      // Check first item (Home)
      expect(breadcrumbSchema?.itemListElement[0]["@type"]).toBe("ListItem");
      expect(breadcrumbSchema?.itemListElement[0].position).toBe(1);
      expect(breadcrumbSchema?.itemListElement[0].name).toBe("Inicio");
      expect(breadcrumbSchema?.itemListElement[0].item).toBe("https://fjp.es/es");

      // Check second item (Books)
      expect(breadcrumbSchema?.itemListElement[1]["@type"]).toBe("ListItem");
      expect(breadcrumbSchema?.itemListElement[1].position).toBe(2);
      expect(breadcrumbSchema?.itemListElement[1].name).toBe("Libros");
      expect(breadcrumbSchema?.itemListElement[1].item).toBe("https://fjp.es/es/libros");

      // Check third item (Current page - no item URL)
      expect(breadcrumbSchema?.itemListElement[2]["@type"]).toBe("ListItem");
      expect(breadcrumbSchema?.itemListElement[2].position).toBe(3);
      expect(breadcrumbSchema?.itemListElement[2].name).toContain("Área 81");
      expect(breadcrumbSchema?.itemListElement[2].item).toBeUndefined();
    });
  });

  test.describe("Tutorial Detail Pages", () => {
    test("should display breadcrumbs on Spanish tutorial detail page", async ({ page }) => {
      await page.goto("/es/tutoriales/que-es-git");

      await expectBreadcrumbTrail(page, {
        home: "Inicio",
        homeHref: /^\/es$/,
        section: "Tutoriales",
        sectionHref: /^\/es\/tutoriales$/,
        current: "¿Qué es Git?",
      });
    });

    test("should display breadcrumbs on English tutorial detail page", async ({ page }) => {
      await page.goto("/en/tutorials/what-is-git/");

      await expectBreadcrumbTrail(page, {
        home: "Home",
        homeHref: /^\/en$/,
        section: "Tutorials",
        sectionHref: /^\/en\/tutorials$/,
        current: "What is Git?",
      });
    });

    test("should have BreadcrumbList schema on tutorial detail page", async ({ page }) => {
      await page.goto("/es/tutoriales/que-es-git");

      // Get all script tags with type="application/ld+json"
      const scripts = await page.locator('script[type="application/ld+json"]').all();

      // Find the BreadcrumbList schema
      let breadcrumbSchema = null;
      for (const script of scripts) {
        const content = await script.textContent();
        if (content) {
          const json = JSON.parse(content);
          if (json["@type"] === "BreadcrumbList") {
            breadcrumbSchema = json;
            break;
          }
        }
      }

      expect(breadcrumbSchema).not.toBeNull();
      expect(breadcrumbSchema?.["@context"]).toBe("https://schema.org");
      expect(breadcrumbSchema?.itemListElement).toHaveLength(3);

      // Check first item (Home)
      expect(breadcrumbSchema?.itemListElement[0]["@type"]).toBe("ListItem");
      expect(breadcrumbSchema?.itemListElement[0].position).toBe(1);
      expect(breadcrumbSchema?.itemListElement[0].name).toBe("Inicio");

      // Check second item (Tutorials)
      expect(breadcrumbSchema?.itemListElement[1]["@type"]).toBe("ListItem");
      expect(breadcrumbSchema?.itemListElement[1].position).toBe(2);
      expect(breadcrumbSchema?.itemListElement[1].name).toBe("Tutoriales");

      // Check third item (Current page)
      expect(breadcrumbSchema?.itemListElement[2]["@type"]).toBe("ListItem");
      expect(breadcrumbSchema?.itemListElement[2].position).toBe(3);
      expect(breadcrumbSchema?.itemListElement[2].name).toBe("¿Qué es Git?");
    });
  });

  test.describe("Breadcrumb Navigation", () => {
    test("should navigate when clicking breadcrumb links", async ({ page }) => {
      await page.goto("/es/libros/area-81-de-stephen-king");

      // Click on "Libros" breadcrumb
      const breadcrumbs = page.locator(BREADCRUMB_NAV);
      const booksLink = breadcrumbs.locator('a[href="/es/libros"]');
      await expect(booksLink).toHaveCount(1);
      await expect(booksLink).toHaveText("Libros");

      await booksLink.click();
      await expect(page).toHaveURL(/\/es\/libros\/?$/);
      await expect(page).toHaveTitle(/Libros/);
    });

    test("should have correct aria-label for accessibility", async ({ page }) => {
      await page.goto("/es/libros/area-81-de-stephen-king");

      const breadcrumbsNav = page.locator(BREADCRUMB_NAV);
      await expect(breadcrumbsNav).toHaveCount(1);
      const ariaLabel = await breadcrumbsNav.getAttribute("aria-label");

      // Should have aria-label (either "breadcrumb" in EN or "migas de pan" in ES)
      expect(ariaLabel).toBeTruthy();
      expect(["breadcrumb", "migas de pan"]).toContain(ariaLabel);
    });
  });

  test.describe("Breadcrumb Separators", () => {
    test("should display arrow separators between breadcrumb items", async ({ page }) => {
      await page.goto("/es/libros/area-81-de-stephen-king");

      const breadcrumbs = page.locator(BREADCRUMB_NAV);
      await expect(breadcrumbs).toHaveCount(1);

      // Both separators are present and not exposed to assistive technology.
      const separators = breadcrumbs.locator('span[aria-hidden="true"]');
      await expect(separators).toHaveCount(2);
      await expect(separators.nth(0)).toHaveText("/");
      await expect(separators.nth(1)).toHaveText("/");

      // Only the two ancestors are links; the last entry is the current page.
      await expect(breadcrumbs.locator("a")).toHaveCount(2);
      const current = breadcrumbs.locator('[aria-current="page"]');
      await expect(current).toHaveCount(1);
      await expect(current).toHaveText("Área 81, de Stephen King");
    });
  });
});
