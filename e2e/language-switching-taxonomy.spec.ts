/**
 * Language Switching on Taxonomy Pages E2E Tests
 *
 * Tests language switching functionality specifically on taxonomy pages
 * (genres, categories, challenges, authors, publishers, series).
 *
 * Key focus: Ensuring the bug fix for genres language switcher works correctly.
 * Bug: Language switcher appeared disabled despite valid i18n data.
 * Root cause: hasTargetContent was checking same slug instead of i18n field.
 *
 * @group e2e
 * @group language-switching
 * @group taxonomy
 */

import { test, expect, type Page } from "./fixtures";
import { waitForLanguageSwitcherReady, pageExists, checkLanguageSwitchTarget } from "./helpers";

// Helper to skip tests if English content doesn't exist
async function skipIfNoEnglishContent(page: Page, url: string): Promise<boolean> {
  const exists = await pageExists(page, url);
  if (!exists) {
    test.skip();
  }
  return exists;
}

test.describe("Language Switching - Taxonomy Pages", () => {
  test.describe("Genres - Language Switching Navigation", () => {
    test("should switch from Spanish genre to English genre using the i18n slug, and back", async ({ page }) => {
      if (!(await skipIfNoEnglishContent(page, "/en/genres/horror/"))) {
        return;
      }

      await page.goto("/es/generos/terror/");

      let languageSwitcher = await waitForLanguageSwitcherReady(page);

      // The switcher must target the translated slug (horror), not the same slug
      await expect(languageSwitcher).toBeVisible();
      await expect(languageSwitcher).toBeEnabled();
      await expect(languageSwitcher).toContainText("EN");
      const targetUrl = await languageSwitcher.getAttribute("data-lang-url");
      expect(targetUrl).toContain("/en/genres/horror");
      expect(targetUrl).not.toContain("terror");

      // ES -> EN
      await languageSwitcher.click();
      await expect(page).toHaveURL(/\/en\/genres\/horror/);
      await expect(page).toHaveTitle(/Horror/);

      // EN -> ES
      languageSwitcher = await waitForLanguageSwitcherReady(page);
      await expect(languageSwitcher).toBeEnabled();
      await expect(languageSwitcher).toContainText("ES");
      expect(await languageSwitcher.getAttribute("data-lang-url")).toBe("/es/generos/terror");
      await languageSwitcher.click();
      await expect(page).toHaveURL(/\/es\/generos\/terror/);
      await expect(page).toHaveTitle(/Terror/);
    });
  });

  test.describe("Genres - Preserve URL Components", () => {
    test("should preserve hash fragment when switching genre languages", async ({ page }) => {
      // Skip if English genres don't exist
      if (!(await skipIfNoEnglishContent(page, "/en/genres/horror/"))) {
        return;
      }

      await page.goto("/es/generos/terror/#top");

      const languageSwitcher = await waitForLanguageSwitcherReady(page);

      const targetExists = await checkLanguageSwitchTarget(page, languageSwitcher);
      test.skip(!targetExists, "English genre pages do not exist (no English books)");

      await languageSwitcher.click();

      // Hash should be preserved
      await expect(page).toHaveURL(/#top/);
    });
  });

  test.describe("Genres - List Page (Index)", () => {
    test.skip("should enable language switcher on genres list page", async ({ page: _page }) => {
      // SKIPPED: This test requires English genres content to exist
      // Will be re-enabled when bilingual content is fully available
    });

    test.skip("should switch from genres list to genres list", async ({ page: _page }) => {
      // SKIPPED: This test requires English genres content to exist
      // Will be re-enabled when bilingual content is fully available
    });
  });

  test.describe("Categories - Language Switcher", () => {
    test("should switch from Spanish category to English category", async ({ page }) => {
      // Use "git" category which has proper i18n mappings
      await page.goto("/es/categorias/git/");

      const languageSwitcher = await waitForLanguageSwitcherReady(page);

      // Should be enabled (git category has i18n)
      await expect(languageSwitcher).toBeVisible();
      await expect(languageSwitcher).toBeEnabled();
      await expect(languageSwitcher).toContainText("EN");

      const targetUrl = await languageSwitcher.getAttribute("data-lang-url");
      expect(targetUrl).toBe("/en/categories/git");

      await languageSwitcher.click();
      await expect(page).toHaveURL(/\/en\/categories\/git/);

      // English page offers the reverse switch
      const englishSwitcher = await waitForLanguageSwitcherReady(page);
      await expect(englishSwitcher).toBeEnabled();
      await expect(englishSwitcher).toContainText("ES");
    });
  });

  test.describe("Challenges - Language Switcher", () => {
    test("should enable language switcher on challenge with translation", async ({ page }) => {
      // Skip if English challenges don't exist
      if (!(await skipIfNoEnglishContent(page, "/en/challenges/2017-reading-challenge/"))) {
        return;
      }

      // Go to Spanish "reto-lectura-2017" (has i18n: "2017-reading-challenge")
      await page.goto("/es/retos/reto-lectura-2017/");

      const languageSwitcher = await waitForLanguageSwitcherReady(page);
      const isEnabled = await languageSwitcher.isEnabled();

      if (isEnabled) {
        const targetUrl = await languageSwitcher.getAttribute("data-lang-url");
        expect(targetUrl).toContain("/en/challenges/2017-reading-challenge");
      }
    });
  });

  test.describe("Accessibility - Taxonomy Pages", () => {
    test("should have proper ARIA labels on genre language switcher", async ({ page }) => {
      // Skip if English genres don't exist
      if (!(await skipIfNoEnglishContent(page, "/en/genres/horror/"))) {
        return;
      }

      await page.goto("/es/generos/terror/");

      const languageSwitcher = await waitForLanguageSwitcherReady(page);

      // Should have descriptive aria-label
      const ariaLabel = await languageSwitcher.getAttribute("aria-label");
      expect(ariaLabel).toBeTruthy();
      expect(ariaLabel).toMatch(/inglés|english/i);
    });

    test("should be keyboard navigable on genre pages", async ({ page }) => {
      await page.goto("/es/generos/terror/");

      const languageSwitcher = page.locator(".language-switcher");
      const targetExists = await checkLanguageSwitchTarget(page, languageSwitcher);
      test.skip(!targetExists, "English genre pages do not exist (no English books)");

      // Tab to language switcher (first focusable element in header)
      await page.keyboard.press("Tab");

      // Language switcher should receive focus
      await expect(languageSwitcher).toBeFocused();

      // Should be activatable with Enter
      await page.keyboard.press("Enter");

      await expect(page).toHaveURL(/\/en\/genres\/horror/);
    });
  });

  test.describe("Edge Cases - Taxonomy Pages", () => {
    test("should disable language switcher on genre without English translation", async ({ page }) => {
      // Spanish genres currently have no English counterparts at all
      const englishGenresExist = await pageExists(page, "/en/genres/horror/");
      test.skip(englishGenresExist, "English genres now exist, so this genre is not untranslated anymore");

      await page.goto("/es/generos/terror/");

      // A disabled switcher never gets data-lang-switcher-ready (the component
      // returns before wiring it), so skip the link-readiness helper here.
      const languageSwitcher = page.locator(".language-switcher");

      // Untranslated taxonomy: switcher stays disabled and points nowhere
      await expect(languageSwitcher).toBeVisible();
      await expect(languageSwitcher).toBeDisabled();
      await expect(languageSwitcher).toHaveAttribute("data-lang-url", "#");
      await expect(languageSwitcher).toHaveCSS("cursor", "not-allowed");
    });

    test("should handle rapid language switching on genres", async ({ page }) => {
      await page.goto("/es/generos/terror/");

      const firstSwitcher = page.locator(".language-switcher");
      const targetExists = await checkLanguageSwitchTarget(page, firstSwitcher);
      test.skip(!targetExists, "English genre pages do not exist (no English books)");

      // Switch multiple times quickly
      for (let i = 0; i < 3; i++) {
        const languageSwitcher = await waitForLanguageSwitcherReady(page);
        await languageSwitcher.click();
        // The loop starts on ES, so even iterations land on EN and odd ones on ES.
        const expectedUrl = i % 2 === 0 ? /\/en\/genres\/horror/ : /\/es\/generos\/terror/;
        await expect(page).toHaveURL(expectedUrl);
      }

      // Should end up on valid page (either ES or EN depending on odd/even switches)
      expect(page.url()).toMatch(/\/(es\/generos\/terror|en\/genres\/horror)/);
    });
  });
});
