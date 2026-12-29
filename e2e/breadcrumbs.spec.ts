import { expect, test, type Page } from "./fixtures";

/**
 * Every page publishes its trail through the same breadcrumb molecule,
 * so one selector covers book detail and tutorial reading alike.
 */
const BREADCRUMB_NAV = "nav.breadcrumbs";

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

  test("aligns About breadcrumbs and matches Tutorial breadcrumb link states", async ({ page }) => {
    const aboutNav = BREADCRUMB_NAV;
    const tutorialNav = BREADCRUMB_NAV;
    const bookNav = BREADCRUMB_NAV;
    const inspect = async (route: string, selector: string, width: number) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(route, { waitUntil: "domcontentloaded" });
      await page.evaluate(() => document.fonts.ready);
      return page.locator(selector).evaluate((nav) => {
        const link = nav.querySelector("a");
        if (!link) throw new Error("Breadcrumb link not found");
        const range = document.createRange();
        range.selectNodeContents(link);
        const textRect = range.getBoundingClientRect();
        const style = getComputedStyle(link);
        return {
          top: textRect.top,
          lineHeight: style.lineHeight,
          bodyLeadingRatio: (() => {
            const about = document.querySelector(".about-page");
            if (!about) return null;
            const bodyStyle = getComputedStyle(about);
            return Number.parseFloat(bodyStyle.lineHeight) / Number.parseFloat(bodyStyle.fontSize);
          })(),
          idleColor: style.color,
        };
      });
    };

    for (const width of [1920, 320]) {
      const about = await inspect("/es/acerca-de/", aboutNav, width);
      const tutorial = await inspect("/es/tutoriales/llamar-a-otros-servicios", tutorialNav, width);
      expect(Math.abs(about.top - tutorial.top)).toBeLessThan(1);
      expect(about.lineHeight).toBe(tutorial.lineHeight);
      expect(about.bodyLeadingRatio).toBeCloseTo(1.38, 2);
    }

    await page.setViewportSize({ width: 1920, height: 900 });
    await page.goto("/es/tutoriales/llamar-a-otros-servicios", { waitUntil: "domcontentloaded" });
    const tutorialLinks = page.locator(tutorialNav).locator("a");
    const tutorialLink = tutorialLinks.first();
    const tutorialIdleColor = await tutorialLink.evaluate((link) => getComputedStyle(link).color);
    await tutorialLink.hover();
    const tutorialHoverStyle = await tutorialLink.evaluate((link) => {
      const style = getComputedStyle(link);
      return {
        color: style.color,
        backgroundColor: style.backgroundColor,
        textDecorationLine: style.textDecorationLine,
        textUnderlineOffset: style.textUnderlineOffset,
      };
    });
    await page.mouse.move(0, 0);
    await page.keyboard.press("Tab");
    await tutorialLink.focus();
    await expect(tutorialLink).toHaveCSS("outline-style", "solid");
    await expect(tutorialLink).toHaveCSS("outline-width", "2px");
    await expect(tutorialLink).toHaveCSS("outline-offset", "2px");

    await page.mouse.move(0, 0);
    await page.goto("/es/libros/el-amante-japones-de-isabel-allende", { waitUntil: "domcontentloaded" });
    const bookLinks = page.locator(bookNav).locator("a");
    await expect(bookLinks).toHaveCount(2);
    for (const link of await bookLinks.all()) {
      await expect(link).toHaveCSS("color", tutorialIdleColor);
      await expect(link).toHaveCSS("text-decoration-line", "none");
      await link.hover();
      await expect(link).toHaveCSS("color", tutorialHoverStyle.color);
      await expect(link).toHaveCSS("text-decoration-line", tutorialHoverStyle.textDecorationLine);
      await expect.soft(link).toHaveCSS("background-color", tutorialHoverStyle.backgroundColor);
      await expect.soft(link).toHaveCSS("text-underline-offset", tutorialHoverStyle.textUnderlineOffset);
      await page.mouse.move(0, 0);
      await page.keyboard.press("Tab");
      await link.focus();
      await expect(link).toHaveCSS("outline-style", "solid");
      await expect(link).toHaveCSS("outline-width", "2px");
      await expect(link).toHaveCSS("outline-offset", "2px");
      await expect(link).toBeFocused();
      expect(await link.evaluate((element) => element.matches(":focus-visible"))).toBe(true);
    }

    await page.goto("/es/acerca-de/", { waitUntil: "domcontentloaded" });
    const aboutLink = page.locator(aboutNav).locator("a").first();
    await aboutLink.hover();
    await expect(aboutLink).toHaveCSS("color", tutorialHoverStyle.color);
    await expect(aboutLink).toHaveCSS("text-decoration-line", tutorialHoverStyle.textDecorationLine);
    await expect.soft(aboutLink).toHaveCSS("background-color", tutorialHoverStyle.backgroundColor);
    await expect.soft(aboutLink).toHaveCSS("text-underline-offset", tutorialHoverStyle.textUnderlineOffset);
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

  test.describe("Section Pages", () => {
    // Feeds and privacy are top-level sections like about: home is the
    // linked ancestor and the section itself closes the trail.
    const sections = [
      { path: "/es/feeds/", home: "Inicio", homeHref: "/es/", current: "Feeds RSS", label: "migas de pan" },
      { path: "/en/feeds/", home: "Home", homeHref: "/en/", current: "RSS Feeds", label: "breadcrumb" },
      {
        path: "/es/privacidad/",
        home: "Inicio",
        homeHref: "/es/",
        current: "Política de privacidad",
        label: "migas de pan",
      },
      { path: "/en/privacy/", home: "Home", homeHref: "/en/", current: "Privacy policy", label: "breadcrumb" },
    ] as const;

    for (const section of sections) {
      test(`shows the section trail on ${section.path}`, async ({ page }) => {
        await page.goto(section.path);
        const breadcrumbs = page.locator(BREADCRUMB_NAV);
        await expect(breadcrumbs).toHaveCount(1);
        await expect(breadcrumbs).toBeVisible();
        await expect(breadcrumbs).toHaveAttribute("aria-label", section.label);

        const home = breadcrumbs.locator("a");
        await expect(home).toHaveCount(1);
        await expect(home).toHaveText(section.home);
        await expect(home).toHaveAttribute("href", section.homeHref);
        const homeBox = await home.boundingBox();
        expect(homeBox?.height).toBeGreaterThanOrEqual(44);

        const separator = breadcrumbs.locator('span[aria-hidden="true"]');
        await expect(separator).toHaveCount(1);
        await expect(separator).toHaveText("/");

        const current = breadcrumbs.locator('[aria-current="page"]');
        await expect(current).toHaveCount(1);
        await expect(current).toHaveText(section.current);
        await expect(current).not.toHaveAttribute("href", /.+/);

        // The trail sits above the page title, aligned with it.
        const [crumbBox, titleBox] = await Promise.all([
          breadcrumbs.boundingBox(),
          page.locator("main h1").boundingBox(),
        ]);
        expect(crumbBox).not.toBeNull();
        expect(titleBox).not.toBeNull();
        expect((crumbBox?.y ?? 0) + (crumbBox?.height ?? 0)).toBeLessThanOrEqual(titleBox?.y ?? 0);
        expect(Math.abs((crumbBox?.x ?? 0) - (titleBox?.x ?? 0))).toBeLessThanOrEqual(1);
      });
    }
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
