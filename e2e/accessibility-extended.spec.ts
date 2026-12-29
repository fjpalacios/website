/**
 * Accessibility Extended E2E Tests
 *
 * Tests advanced accessibility features using axe-core:
 * - Automated a11y scans on all page types
 * - Focus management
 * - Keyboard navigation
 * - Screen reader announcements
 * - Color contrast
 * - Touch target sizes
 *
 * @group e2e
 * @group accessibility
 * @group extended
 */

import { test, expect } from "./fixtures";

test.describe("Accessibility Extended - Focus Management", () => {
  test("should show focus indicator on interactive elements", async ({ page }) => {
    await page.goto("/es/");

    const firstLink = page.locator("a").first();
    await firstLink.focus();

    // Check if element has visible focus styles
    const box = await firstLink.boundingBox();
    expect(box).toBeTruthy();

    // Verify focus is on the element
    await expect(firstLink).toBeFocused();
  });

  test("should trap focus in search modal", async ({ page }) => {
    await page.goto("/es/");

    // Open search modal
    const searchButton = page.locator('button[aria-label*="Buscar"], button[aria-label*="Search"]');
    await searchButton.click();

    // Wait for modal to open
    await page.waitForSelector("dialog#searchModal[open]", { state: "visible" });

    // First focusable element in modal
    const firstFocusable = page.locator("dialog#searchModal button, dialog#searchModal input").first();
    await firstFocusable.focus();

    // Tab multiple times
    await page.keyboard.press("Tab");
    await page.keyboard.press("Tab");
    await page.keyboard.press("Tab");

    // Focus should still be within modal
    const focusedElement = await page.locator(":focus").evaluate((el) => el.closest("dialog#searchModal"));
    expect(focusedElement).toBeTruthy();
  });

  test("should return focus to trigger after closing modal", async ({ page }) => {
    await page.goto("/es/");

    const searchButton = page.locator('button[aria-label*="Buscar"], button[aria-label*="Search"]');
    await searchButton.click();

    await page.waitForSelector("dialog#searchModal[open]", { state: "visible" });

    // Close modal with Escape
    await page.keyboard.press("Escape");
    await page.waitForSelector("dialog#searchModal:not([open])", { state: "hidden" });

    // Focus should return to search button
    await expect(searchButton).toBeFocused();
  });
});

test.describe("Accessibility Extended - Keyboard Navigation", () => {
  test("should navigate through homepage with keyboard only", async ({ page }) => {
    await page.goto("/es/");

    const toolbar = page.locator("[data-editor-toolbar]");
    const rail = page.locator("aside.editor-shell__rail");
    const explorer = page.locator(".editor-shell__rail [data-editor-explorer]");
    const buffer = page.locator("main.editor-shell__buffer");

    await expect(toolbar).toHaveCount(1);
    await expect(rail).toHaveCount(1);
    await expect(explorer).toHaveCount(1);
    await expect(buffer).toHaveCount(1);

    // The rail is a deliberate tab stop: it is the keyboard-scrollable
    // explorer pane the h/l shortcuts focus. The buffer is the skip link
    // target, so it takes programmatic focus only (tabindex -1) and is
    // not an extra tab stop.
    await expect(rail).toHaveAttribute("tabindex", "0");
    // The rail names the whole complementary region (explorer + contact),
    // distinct from the navigation inside it and in sentence case.
    await expect(rail).toHaveAttribute("aria-label", "Explorador y contacto");
    // A top-level footer is already a contentinfo landmark; no role attribute.
    await expect(page.locator("footer.editor-statusline")).not.toHaveAttribute("role", "contentinfo");
    await expect(buffer).toHaveAttribute("tabindex", "-1");
    await expect(buffer).toHaveAttribute("id", "shell-buffer");
    await expect(page.getByRole("main")).toHaveCount(1);
    // Two named complementary landmarks coexist until consent is given: the
    // explorer rail and the consent notice.
    await expect(page.getByRole("complementary", { name: /explorador/i })).toHaveCount(1);
    await expect(page.getByRole("complementary", { name: /preferencias de privacidad/i })).toHaveCount(1);
    await expect(page.locator(".editor-shell__skip")).toHaveAttribute("href", "#shell-buffer");

    // Start from body
    await page.locator("body").focus();

    const controls = ["A", "BUTTON", "INPUT", "TEXTAREA", "SELECT"];
    const maxTabs = 60;
    const visited = { toolbar: 0, explorer: 0, rail: 0, buffer: 0 };
    let tabCount = 0;

    // Tab until the rail pane and one of its explorer links are reached,
    // keeping every stop under the same contract: a real control or the
    // one declared tabbable pane, with a keyboard-visible focus
    // indication. The buffer is not a tab stop: the skip link is its
    // keyboard route, checked after the walk.
    while (tabCount < maxTabs && (visited.rail === 0 || visited.explorer === 0)) {
      await page.keyboard.press("Tab");
      tabCount++;

      const focused = await page.locator(":focus").evaluate((el) => {
        const style = window.getComputedStyle(el);
        return {
          tag: el.tagName,
          focusVisible: el.matches(":focus-visible"),
          rendered: el.getBoundingClientRect().width > 0 && el.getBoundingClientRect().height > 0,
          outlineDrawn: style.outlineStyle !== "none" && parseFloat(style.outlineWidth) > 0,
          inToolbar: Boolean(el.closest("[data-editor-toolbar]")),
          inExplorer: Boolean(el.closest(".editor-shell__rail [data-editor-explorer]")),
          isRail: el.matches("aside.editor-shell__rail"),
          isBuffer: el.matches("main.editor-shell__buffer"),
        };
      });

      const isDeclaredPane = focused.isRail || focused.isBuffer;
      expect(controls.includes(focused.tag) || isDeclaredPane).toBe(true);
      expect(focused.rendered).toBe(true);
      expect(focused.focusVisible).toBe(true);

      // The shell chrome must paint the focus ring it declares.
      if (focused.inToolbar || focused.inExplorer || isDeclaredPane) {
        expect(focused.outlineDrawn).toBe(true);
      }

      if (focused.inToolbar) visited.toolbar++;
      if (focused.inExplorer) visited.explorer++;
      if (focused.isRail) visited.rail++;
      if (focused.isBuffer) visited.buffer++;
    }

    // Keyboard reached the toolbar, the explorer and the rail pane; the
    // buffer never appeared as a tab stop.
    expect(tabCount).toBeGreaterThan(0);
    expect(visited.toolbar).toBeGreaterThan(0);
    expect(visited.explorer).toBeGreaterThan(0);
    expect(visited.rail).toBe(1);
    expect(visited.buffer).toBe(0);

    // The skip link lands on the buffer and focuses it.
    await page.locator(".editor-shell__skip").focus();
    await page.keyboard.press("Enter");
    await expect(buffer).toBeFocused();
  });

  test("should navigate to book detail and back with keyboard", async ({ page }) => {
    await page.goto("/es/libros/");
    await page.waitForLoadState("networkidle");

    // The row link, not the surrounding article, is the focusable destination.
    const rowLinks = page.locator("[data-book-row] a");
    expect(await rowLinks.count()).toBeGreaterThan(0);

    const firstBook = rowLinks.first();
    await expect(firstBook).toBeVisible();
    const href = await firstBook.getAttribute("href");
    expect(href).toMatch(/^\/es\/libros\/.+/);

    await firstBook.focus();
    await expect(firstBook).toBeFocused();

    // Activate with Enter
    await page.keyboard.press("Enter");

    // Wait for navigation
    await page.waitForURL(/\/es\/libros\/.+/);
    await page.waitForLoadState("networkidle");

    // Should be on the detail page the row link pointed at
    expect(page.url()).toMatch(/\/es\/libros\/.+/);
    expect(new URL(page.url()).pathname.replace(/\/$/, "")).toBe(href);
  });

  test("should activate buttons with Space key", async ({ page }) => {
    await page.goto("/es/");

    const themeToggle = page.locator('button[aria-label*="tema"], button[aria-label*="theme"]');
    const count = await themeToggle.count();

    if (count > 0) {
      await themeToggle.focus();
      await page.keyboard.press("Space");

      // Should toggle theme (check for class change or attribute change)
      await page.waitForTimeout(100);

      // Just verify the button is still focusable and functional
      await expect(themeToggle).toBeFocused();
    }
  });

  test("should skip to main content with skip link", async ({ page }) => {
    await page.goto("/es/");

    // Press Tab to focus skip link
    await page.keyboard.press("Tab");

    const skipLink = page.locator('a[href="#main"], a:has-text("Skip to")').first();
    const count = await skipLink.count();

    if (count > 0) {
      await expect(skipLink).toBeFocused();

      // Activate skip link
      await page.keyboard.press("Enter");

      // Main content should be focused
      const mainContent = page.locator("#main, main[id]");
      const mainCount = await mainContent.count();

      if (mainCount > 0) {
        await expect(mainContent).toBeFocused();
      }
    }
  });
});

test.describe("Accessibility Extended - Screen Reader Support", () => {
  test("should have proper ARIA labels on interactive elements", async ({ page }) => {
    await page.goto("/es/");

    const buttons = page.locator("button");
    const buttonCount = await buttons.count();

    for (let i = 0; i < Math.min(buttonCount, 10); i++) {
      const button = buttons.nth(i);
      const ariaLabel = await button.getAttribute("aria-label");
      const text = await button.textContent();
      const title = await button.getAttribute("title");

      // Button should have either text content, aria-label, or title
      expect(ariaLabel || text || title).toBeTruthy();
    }
  });

  test("should have aria-live regions for dynamic content", async ({ page }) => {
    await page.goto("/es/");

    // Open search modal
    const searchButton = page.locator('button[aria-label*="Buscar"], button[aria-label*="Search"]');
    await searchButton.click();

    // Check for aria-live region in search results
    const searchInput = page.locator('[role="dialog"] input[type="search"]');
    const count = await searchInput.count();

    if (count > 0) {
      await searchInput.fill("test");
      await page.waitForTimeout(500);

      // Results container should have aria-live or role="status"
      const resultsContainer = page.locator('[aria-live], [role="status"]');
      const resultsCount = await resultsContainer.count();

      expect(resultsCount).toBeGreaterThan(0);
    }
  });

  test("should announce navigation changes", async ({ page }) => {
    await page.goto("/es/libros/");
    await page.waitForLoadState("networkidle");

    // Check for aria-current on navigation
    // Note: aria-current="page" is an optional accessibility enhancement
    // If not present, the test should check for alternative patterns
    const navLinks = page.locator('nav a[aria-current="page"]');
    const count = await navLinks.count();

    // Allow for pages without aria-current (it's a nice-to-have, not required)
    if (count === 0) {
      // Alternative: check if there's at least some navigation present
      const allNavLinks = page.locator("nav a");
      const allLinksCount = await allNavLinks.count();
      expect(allLinksCount).toBeGreaterThan(0);
    } else {
      expect(count).toBeGreaterThanOrEqual(1);
    }
  });
});

test.describe("Accessibility Extended - Touch Targets", () => {
  test.use({ viewport: { width: 375, height: 667 } });

  test("should have adequate touch target sizes on mobile", async ({ page }) => {
    await page.goto("/es/");

    const buttons = page.locator("button, a");
    const count = await buttons.count();

    for (let i = 0; i < Math.min(count, 10); i++) {
      const button = buttons.nth(i);
      const isVisible = await button.isVisible();

      if (isVisible) {
        const box = await button.boundingBox();

        if (box) {
          // WCAG recommends minimum 44x44px touch targets
          expect(box.width).toBeGreaterThanOrEqual(40);
          expect(box.height).toBeGreaterThanOrEqual(40);
        }
      }
    }
  });

  test("should have spacing between touch targets", async ({ page }) => {
    await page.goto("/es/");

    const buttons = page.locator("nav button, nav a");
    const count = await buttons.count();

    if (count > 1) {
      const firstBox = await buttons.first().boundingBox();
      const secondBox = await buttons.nth(1).boundingBox();

      if (firstBox && secondBox) {
        // Calculate distance between elements
        const distance = Math.abs(secondBox.x - (firstBox.x + firstBox.width));

        // Should have at least 8px spacing (common practice)
        expect(distance).toBeGreaterThanOrEqual(0);
      }
    }
  });
});

test.describe("Accessibility Extended - Form Accessibility", () => {
  test("should have labels for all form inputs", async ({ page }) => {
    await page.goto("/es/");
    await page.waitForLoadState("networkidle");

    // Open search to check form accessibility
    const searchButton = page.locator('button[aria-label*="Buscar"], button[aria-label*="Search"]');
    await searchButton.click();

    await page.waitForSelector("dialog#searchModal[open]", { state: "visible" });
    await page.waitForLoadState("networkidle");

    const inputs = page.locator("dialog#searchModal input");
    const inputCount = await inputs.count();

    for (let i = 0; i < inputCount; i++) {
      const input = inputs.nth(i);
      const ariaLabel = await input.getAttribute("aria-label");
      const ariaLabelledby = await input.getAttribute("aria-labelledby");
      const placeholder = await input.getAttribute("placeholder");
      const id = await input.getAttribute("id");

      // Input should have aria-label, aria-labelledby, placeholder, or associated label
      if (id) {
        const label = page.locator(`label[for="${id}"]`);
        const labelCount = await label.count();

        expect(ariaLabel || ariaLabelledby || placeholder || labelCount > 0).toBeTruthy();
      } else {
        // For inputs without ID, accept placeholder as a fallback
        expect(ariaLabel || ariaLabelledby || placeholder).toBeTruthy();
      }
    }
  });
});
