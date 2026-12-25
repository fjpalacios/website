/**
 * E2E Tests: Dev Server Routing (regression guard)
 *
 * Guards against astro issue #16949:
 * "dev server renders dynamic route with empty props {} after upgrading to
 * 6.4.0 (getStaticPaths regression)".
 *
 * The unified router at src/pages/[lang]/[...route].astro receives its
 * contentType / pageType / lang from getStaticPaths. When astro's dev server
 * fails to resolve the static path entry (e.g. astro 6.4.0 - 6.4.4), every
 * catch-all route renders the 404 fallback with contentType="" and pageType="".
 *
 * `astro build` is unaffected by the bug, so the regular e2e suite (which runs
 * against `astro preview` / built output) does NOT catch this regression.
 * This spec runs against `astro dev` only — see playwright.dev-server.config.ts.
 *
 * If you see this test failing with "404 - Template Not Found" or empty
 * contentType / pageType, astro has likely been bumped to a broken version.
 * Pin to the last known-good version in package.json and open an issue at
 * https://github.com/withastro/astro/issues/16949
 */

import { test, expect } from "./fixtures";

// ============================================================================
// REGRESSION GUARDS — astro 6.4.x dev server empty props bug
// ============================================================================

test.describe("Dev server - catch-all routing (regression #16949)", () => {
  test("ES books list does not render 404 fallback", async ({ page }) => {
    const response = await page.goto("/es/libros/");

    // Page must respond successfully (the bug returns 200 with 404 fallback HTML)
    expect(response?.status(), "HTTP status should be 200").toBe(200);

    // The router's 404 fallback shows this exact string when contentType is empty
    await expect(page.locator("body")).not.toContainText("404 - Template Not Found");
    await expect(page.locator("body")).not.toContainText('contentType=""');

    // Sanity check: real books list content should be present
    await expect(page).toHaveTitle(/Libros/);
  });

  test("EN tutorials list does not render 404 fallback", async ({ page }) => {
    const response = await page.goto("/en/tutorials/");

    expect(response?.status()).toBe(200);

    await expect(page.locator("body")).not.toContainText("404 - Template Not Found");
    await expect(page.locator("body")).not.toContainText('contentType=""');

    await expect(page).toHaveTitle(/Tutorials/);
  });

  test("ES static page (about) does not render 404 fallback", async ({ page }) => {
    const response = await page.goto("/es/acerca-de/");

    expect(response?.status()).toBe(200);

    await expect(page.locator("body")).not.toContainText("404 - Template Not Found");
    await expect(page.locator("body")).not.toContainText('contentType=""');
  });

  test("ES feeds page does not render 404 fallback", async ({ page }) => {
    const response = await page.goto("/es/feeds/");

    expect(response?.status()).toBe(200);

    await expect(page.locator("body")).not.toContainText("404 - Template Not Found");
    await expect(page.locator("body")).not.toContainText('contentType=""');
  });

  test("ES book detail page does not render 404 fallback", async ({ page }) => {
    const response = await page.goto("/es/libros/1984-de-george-orwell/");

    expect(response?.status()).toBe(200);

    await expect(page.locator("body")).not.toContainText("404 - Template Not Found");
    await expect(page.locator("body")).not.toContainText('contentType=""');
  });

  test("ES tutorial article body overrides legacy padding on direct and client navigation", async ({ page }) => {
    const verifyLegacyCascade = async (): Promise<void> => {
      const articleTitle = page.locator(".editor-shell main h1");
      await expect(articleTitle).toHaveCount(1);
      await expect(articleTitle).toContainText("Llamar a otros servicios");

      const layout = await page.locator(".editor-tutorial-reading__body").evaluate((body) => {
        const paragraph = body.querySelector("p");
        if (!paragraph) throw new Error("Tutorial article content is incomplete");

        const legacyStyle = document.createElement("style");
        legacyStyle.textContent = ".text-area { margin-bottom: 20px; padding: 0 20px; }";
        document.head.append(legacyStyle);

        const paragraphRect = paragraph.getBoundingClientRect();
        const titleRect = document.querySelector(".editor-shell main h1")!.getBoundingClientRect();
        const style = getComputedStyle(body);

        return {
          paddingLeft: style.paddingLeft,
          paddingRight: style.paddingRight,
          marginBottom: style.marginBottom,
          paragraphLeft: paragraphRect.left,
          titleLeft: titleRect.left,
          viewportWidth: document.documentElement.clientWidth,
          documentWidth: document.documentElement.scrollWidth,
        };
      });

      expect(layout.paddingLeft).toBe("0px");
      expect(layout.paddingRight).toBe("0px");
      expect(layout.marginBottom).toBe("20px");
      expect(layout.paragraphLeft).toBeCloseTo(layout.titleLeft, 1);
      expect(layout.documentWidth).toBeLessThanOrEqual(layout.viewportWidth);
    };

    for (const width of [320, 1216]) {
      await page.setViewportSize({ width, height: 900 });
      const response = await page.goto("/es/tutoriales/llamar-a-otros-servicios");
      expect(response?.status()).toBe(200);
      await verifyLegacyCascade();
    }

    await page.setViewportSize({ width: 1216, height: 900 });
    await page.goto("/es/tutoriales/");
    await page.evaluate(() => {
      Object.assign(window, { __tutorialPaddingNavigationProbe: true });
    });
    await page.locator('a[href*="llamar-a-otros-servicios"]').first().click();
    await expect(page).toHaveURL(/\/es\/tutoriales\/llamar-a-otros-servicios\/?$/);
    await expect(page).toHaveTitle(/Llamar a otros servicios/);
    expect(await page.evaluate(() => Reflect.get(window, "__tutorialPaddingNavigationProbe"))).toBe(true);
    await verifyLegacyCascade();
  });

  test("ES publication article body overrides legacy padding on direct and client navigation", async ({ page }) => {
    const verifyLegacyCascade = async (): Promise<void> => {
      const articleTitle = page.locator(".editor-shell main h1");
      await expect(articleTitle).toHaveCount(1);
      await expect(articleTitle).toContainText("Presentación del curso Node.js");

      const layout = await page.locator(".editor-publication-article__body").evaluate((body) => {
        const paragraph = body.querySelector("p");
        const masthead = document.querySelector(".editor-publication-masthead");
        if (!paragraph || !masthead) throw new Error("Publication article content is incomplete");

        const legacyStyle = document.createElement("style");
        legacyStyle.textContent = ".text-area { margin-bottom: 20px; padding: 0 20px; }";
        document.head.append(legacyStyle);

        const bodyRect = body.getBoundingClientRect();
        const paragraphRect = paragraph.getBoundingClientRect();
        const mastheadRect = masthead.getBoundingClientRect();
        const style = getComputedStyle(body);

        return {
          paddingLeft: style.paddingLeft,
          paddingRight: style.paddingRight,
          marginBottom: style.marginBottom,
          bodyLeft: bodyRect.left,
          paragraphLeft: paragraphRect.left,
          mastheadLeft: mastheadRect.left,
          viewportWidth: document.documentElement.clientWidth,
          documentWidth: document.documentElement.scrollWidth,
        };
      });

      expect(layout.paddingLeft).toBe("0px");
      expect(layout.paddingRight).toBe("0px");
      expect(layout.marginBottom).toBe("20px");
      expect(layout.paragraphLeft).toBeCloseTo(layout.bodyLeft, 1);
      expect(layout.bodyLeft).toBeCloseTo(layout.mastheadLeft, 1);
      expect(layout.documentWidth).toBeLessThanOrEqual(layout.viewportWidth);
    };

    for (const width of [320, 1216]) {
      await page.setViewportSize({ width, height: 900 });
      const response = await page.goto("/es/publicaciones/presentacion-curso-nodejs-para-backend");
      expect(response?.status()).toBe(200);
      await verifyLegacyCascade();
    }

    await page.setViewportSize({ width: 1216, height: 900 });
    await page.goto("/es/publicaciones/pagina/2/");
    await page.evaluate(() => {
      Object.assign(window, { __publicationPaddingNavigationProbe: true });
    });
    await page.locator('a[href*="presentacion-curso-nodejs-para-backend"]').first().click();
    await expect(page).toHaveURL(/\/es\/publicaciones\/presentacion-curso-nodejs-para-backend\/?$/);
    await expect(page).toHaveTitle(/Presentación del curso Node\.js/);
    expect(await page.evaluate(() => Reflect.get(window, "__publicationPaddingNavigationProbe"))).toBe(true);
    await verifyLegacyCascade();
  });
});
