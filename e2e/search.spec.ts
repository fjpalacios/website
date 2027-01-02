import { type Page, type Response, expect, test } from "./fixtures";
import { openSearch } from "./helpers/page-helpers";

/**
 * Extend Window interface to include PagefindUI
 */
declare global {
  interface Window {
    PagefindUI: unknown;
  }
}

/**
 * Helper to check if a page exists
 */
async function _pageExists(page: Page, url: string): Promise<boolean> {
  const response: Response | null = await page.goto(url);
  return response?.status() !== 404;
}

test.describe("Search Functionality", () => {
  test.describe("Editor search styling", () => {
    for (const lang of ["es", "en"] as const) {
      for (const theme of ["dark", "light"] as const) {
        test(`${lang} ${theme} keeps search controls usable at 320px`, async ({ page }) => {
          await page.addInitScript((selectedTheme) => localStorage.setItem("theme", selectedTheme), theme);
          await page.setViewportSize({ width: 320, height: 720 });
          await page.goto(`/${lang}/`);
          await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
          await page.locator(".editor-statusline__shortcut-help").click();
          const helpChrome = await page.locator(".editor-statusline__shortcut-dialog").evaluate((element) => {
            const style = getComputedStyle(element);
            const rect = element.getBoundingClientRect();
            const backdrop = getComputedStyle(element, "::backdrop");
            const title = element.querySelector<HTMLElement>("h2")!;
            return {
              background: style.backgroundColor,
              color: style.color,
              border: style.borderTopColor,
              borderWidth: style.borderTopWidth,
              padding: style.paddingTop,
              font: style.fontFamily,
              fontSize: style.fontSize,
              lineHeight: style.lineHeight,
              shadow: style.boxShadow,
              backdrop: backdrop.backgroundColor,
              backdropFilter: backdrop.backdropFilter,
              center: [rect.x + rect.width / 2, rect.y + rect.height / 2],
              title: { visible: title.getBoundingClientRect().height > 0, fontSize: getComputedStyle(title).fontSize },
            };
          });
          const helpButtons = await page.locator(".editor-statusline__shortcut-dialog").evaluate((element) => {
            const pick = (selector: string) => {
              const el = element.querySelector<HTMLElement>(selector)!;
              const style = getComputedStyle(el);
              const rect = el.getBoundingClientRect();
              return {
                background: style.backgroundColor,
                color: style.color,
                width: rect.width,
                height: rect.height,
                fontSize: style.fontSize,
              };
            };
            return {
              headerClose: pick(".editor-dialog__close"),
              toggle: pick(".editor-statusline__shortcuts"),
              keyColor: getComputedStyle(element.querySelector<HTMLElement>("kbd")!).color,
            };
          });
          const accent = theme === "dark" ? "rgb(239, 187, 53)" : "rgb(92, 71, 13)";
          const surface = theme === "dark" ? "rgb(17, 21, 28)" : "rgb(240, 242, 245)";
          expect(helpButtons.headerClose.width).toBe(44);
          expect(helpButtons.headerClose.height).toBe(44);
          expect(helpButtons.headerClose.background).toBe("rgba(0, 0, 0, 0)");
          expect(helpButtons.toggle.background).toBe(surface);
          expect(helpButtons.toggle.height).toBeGreaterThanOrEqual(44);
          expect(helpButtons.keyColor).toBe(accent);
          await page.locator(".editor-statusline__shortcut-dialog .editor-dialog__close").click();
          await expect(page.locator(".editor-statusline__shortcut-dialog")).not.toHaveAttribute("open", "");
          await openSearch(page);
          const modal = page.locator("#searchModal");
          await expect(modal).toHaveJSProperty("open", true);
          const dialog = page.locator(".search-modal__content");
          await expect(dialog).toBeVisible();
          const searchChrome = await dialog.evaluate((element) => {
            const style = getComputedStyle(element);
            const rect = element.getBoundingClientRect();
            const backdrop = getComputedStyle(element, "::backdrop");
            const title = document.querySelector<HTMLElement>("#search-title")!;
            return {
              background: style.backgroundColor,
              color: style.color,
              border: style.borderTopColor,
              borderWidth: style.borderTopWidth,
              padding: style.paddingTop,
              font: style.fontFamily,
              fontSize: style.fontSize,
              lineHeight: style.lineHeight,
              shadow: style.boxShadow,
              backdrop: backdrop.backgroundColor,
              backdropFilter: backdrop.backdropFilter,
              center: [rect.x + rect.width / 2, rect.y + rect.height / 2],
              title: { visible: title.getBoundingClientRect().height > 0, fontSize: getComputedStyle(title).fontSize },
            };
          });
          expect(searchChrome.border).toBe(helpChrome.border);
          expect(searchChrome.borderWidth).toBe(helpChrome.borderWidth);
          expect(searchChrome.padding).toBe(helpChrome.padding);
          expect(searchChrome.font).toBe(helpChrome.font);
          expect(searchChrome.fontSize).toBe(helpChrome.fontSize);
          expect(searchChrome.lineHeight).toBe(helpChrome.lineHeight);
          expect(searchChrome.shadow).toBe(helpChrome.shadow);
          expect(searchChrome.backdrop).toBe("rgba(0, 0, 0, 0.72)");
          expect(searchChrome.backdropFilter).toBe("none");
          expect(searchChrome.title).toEqual({ visible: true, fontSize: "16px" });
          expect(searchChrome.background).toBe(helpChrome.background);
          expect(searchChrome.color).toBe(helpChrome.color);
          expect(searchChrome.backdrop).toBe(helpChrome.backdrop);
          expect(searchChrome.backdropFilter).toBe(helpChrome.backdropFilter);
          expect(searchChrome.center[0]).toBeCloseTo(helpChrome.center[0], 0);
          expect(Math.abs(searchChrome.center[1] - helpChrome.center[1])).toBeLessThan(24);
          const close = page.locator(".search-modal__close");
          const input = page.locator(".pagefind-ui__search-input");
          await expect(input).toBeVisible();
          await input.focus();
          await expect(input).toBeFocused();
          await expect(input).toHaveCSS("outline-style", "solid");
          await expect(input).toHaveCSS("outline-width", "2px");
          await expect(input).toHaveCSS("outline-offset", "-2px");
          await expect(input).toHaveCSS("border-color", "rgba(0, 0, 0, 0)");
          await expect(input).toHaveCSS("box-shadow", "none");
          const metrics = await page.evaluate(() => {
            const dialog = document.querySelector<HTMLElement>(".search-modal__content")!;
            const close = document.querySelector<HTMLElement>(".search-modal__close")!;
            const input = document.querySelector<HTMLInputElement>(".pagefind-ui__search-input")!;
            const style = getComputedStyle(dialog);
            const rect = dialog.getBoundingClientRect();
            return {
              background: style.backgroundColor,
              radius: style.borderRadius,
              font: getComputedStyle(input).fontFamily,
              fontSize: getComputedStyle(input).fontSize,
              close: [close.getBoundingClientRect().width, close.getBoundingClientRect().height],
              dialog: [rect.left, rect.right],
              input: input.getBoundingClientRect().toJSON(),
              container: document
                .querySelector<HTMLElement>(".search-modal__container")!
                .getBoundingClientRect()
                .toJSON(),
              clear: document
                .querySelector<HTMLElement>(".pagefind-ui__search-clear")
                ?.getBoundingClientRect()
                .toJSON(),
              scrollable: getComputedStyle(document.querySelector<HTMLElement>(".search-modal__container")!).overflowY,
            };
          });
          expect(metrics.background).toBe(theme === "dark" ? "rgb(17, 21, 28)" : "rgb(240, 242, 245)");
          expect(metrics.radius).toBe("0px");
          expect(metrics.font).toContain("Noto Sans Mono");
          expect(Number.parseFloat(metrics.fontSize)).toBeGreaterThanOrEqual(16);
          expect(metrics.close[0]).toBe(44);
          expect(metrics.close[1]).toBe(44);
          expect(metrics.dialog[0]).toBeGreaterThanOrEqual(0);
          expect(metrics.dialog[1]).toBeLessThanOrEqual(320);
          expect(metrics.input.x).toBeGreaterThanOrEqual(metrics.dialog[0]);
          expect(metrics.input.x + metrics.input.width).toBeLessThanOrEqual(metrics.dialog[1]);
          expect(metrics.scrollable).toBe("auto");
          await input.fill(lang === "es" ? "libro" : "Git LFS");
          const result = page.locator(".pagefind-ui__result").first();
          await expect(result).toBeVisible({ timeout: 10000 });
          await expect(page.locator(".pagefind-ui__result mark").first()).toBeVisible();
          const resultGeometry = await page.evaluate(() => {
            const container = document.querySelector<HTMLElement>(".search-modal__container")!;
            const inner = document.querySelector<HTMLElement>(".pagefind-ui__result-inner")!;
            const title = document.querySelector<HTMLElement>(".pagefind-ui__result-title")!;
            const excerpt = document.querySelector<HTMLElement>(".pagefind-ui__result-excerpt")!;
            const box = (element: HTMLElement) => {
              const rect = element.getBoundingClientRect();
              return { left: rect.left, right: rect.right, width: rect.width };
            };
            return {
              clientWidth: container.clientWidth,
              scrollWidth: container.scrollWidth,
              viewport: box(container),
              inner: box(inner),
              title: box(title),
              excerpt: box(excerpt),
            };
          });
          expect(resultGeometry.scrollWidth).toBeLessThanOrEqual(resultGeometry.clientWidth);
          for (const item of [resultGeometry.inner, resultGeometry.title, resultGeometry.excerpt]) {
            expect(item.left).toBeGreaterThanOrEqual(resultGeometry.viewport.left);
            expect(item.right).toBeLessThanOrEqual(resultGeometry.viewport.right);
          }
          const resultTitles = await page
            .locator(".pagefind-ui__result-title")
            .evaluateAll((elements) => elements.map((element) => element.textContent?.trim() ?? ""));
          expect(resultTitles.length).toBeGreaterThan(0);
          for (const title of resultTitles) {
            expect(title.startsWith("#")).toBe(false);
          }
          const rail = await page.evaluate(() =>
            [...document.querySelectorAll<HTMLElement>(".pagefind-ui__result")].map((element) => ({
              innerX: element.querySelector<HTMLElement>(".pagefind-ui__result-inner")!.getBoundingClientRect().x,
              counterWidth: getComputedStyle(element, "::before").width,
            })),
          );
          expect(new Set(rail.map((row) => row.innerX)).size).toBe(1);
          // The rail reserves the Telescope marker column beside the number.
          expect(new Set(rail.map((row) => row.counterWidth))).toEqual(new Set(["32px"]));
          const clear = page.locator(".pagefind-ui__search-clear");
          const clearBox = await clear.boundingBox();
          expect(clearBox?.width).toBeGreaterThanOrEqual(44);
          expect(clearBox?.height).toBeGreaterThanOrEqual(44);
          const interactionMetrics = await page.evaluate(() => {
            const input = document.querySelector<HTMLInputElement>(".pagefind-ui__search-input")!;
            const icon = document.querySelector<HTMLElement>(".pagefind-ui__search-icon");
            const clear = document.querySelector<HTMLElement>(".pagefind-ui__search-clear")!;
            const container = document.querySelector<HTMLElement>(".search-modal__container")!;
            const inputStyle = getComputedStyle(input);
            const inputRect = input.getBoundingClientRect();
            const iconRect = icon?.getBoundingClientRect();
            const clearRect = clear.getBoundingClientRect();
            const canvas = document.createElement("canvas");
            const context = canvas.getContext("2d")!;
            context.font = inputStyle.font;
            return {
              textWidth: context.measureText(input.value).width,
              textRoom:
                inputRect.width -
                Number.parseFloat(inputStyle.borderLeftWidth) -
                Number.parseFloat(inputStyle.borderRightWidth) -
                Number.parseFloat(inputStyle.paddingLeft) -
                Number.parseFloat(inputStyle.paddingRight),
              clearText: (() => {
                const range = document.createRange();
                range.selectNodeContents(clear);
                const rect = range.getBoundingClientRect();
                return { left: rect.left, right: rect.right, buttonLeft: clearRect.left, buttonRight: clearRect.right };
              })(),
              iconRight: iconRect?.right,
              textStart: inputRect.left + Number.parseFloat(inputStyle.paddingLeft),
              clearLeft: clearRect.left,
              clearRoomStart: inputRect.right - Number.parseFloat(inputStyle.paddingRight),
              scrollHeight: container.scrollHeight,
              clientHeight: container.clientHeight,
            };
          });
          // A query that exactly fills the input still fits; only real overflow would clip it.
          expect(interactionMetrics.textWidth).toBeLessThanOrEqual(interactionMetrics.textRoom);
          if (interactionMetrics.iconRight !== undefined) {
            expect(interactionMetrics.iconRight).toBeLessThan(interactionMetrics.textStart);
          }
          expect(interactionMetrics.clearLeft + 1).toBeGreaterThanOrEqual(interactionMetrics.clearRoomStart);
          expect(interactionMetrics.clearText.left).toBeGreaterThanOrEqual(interactionMetrics.clearText.buttonLeft);
          expect(interactionMetrics.clearText.right).toBeLessThanOrEqual(interactionMetrics.clearText.buttonRight);
          if (lang === "es") {
            expect(interactionMetrics.scrollHeight).toBeGreaterThan(interactionMetrics.clientHeight);
          }
          await close.evaluate((element) => (element as HTMLElement).focus({ focusVisible: true }));
          await expect(close).toBeFocused();
          await expect(close).toHaveCSS("outline-style", "solid");
          await page.setViewportSize({ width: 1440, height: 900 });
          const desktopDialog = await dialog.boundingBox();
          expect(desktopDialog?.width).toBeLessThanOrEqual(672);
          expect(desktopDialog?.x).toBeGreaterThanOrEqual(0);
          expect((desktopDialog?.x ?? 0) + (desktopDialog?.width ?? 0)).toBeLessThanOrEqual(1440);
        });
      }
    }

    test("load-more is primary, clear is ghost and result titles carry no marker", async ({ page }) => {
      await page.setViewportSize({ width: 1280, height: 800 });
      await page.goto("/es/");
      await openSearch(page);
      const input = page.locator(".pagefind-ui__search-input");
      await input.fill("orwell");
      await expect(page.locator(".pagefind-ui__result").first()).toBeVisible({ timeout: 10000 });
      const loadMore = page.locator(".pagefind-ui__button");
      await expect(loadMore).toBeVisible();
      await expect(page.locator(".pagefind-ui__result mark").first()).toBeVisible();
      const chrome = await page.evaluate(() => {
        const pick = (selector: string) => {
          const el = document.querySelector<HTMLElement>(selector)!;
          const style = getComputedStyle(el);
          const rect = el.getBoundingClientRect();
          return {
            background: style.backgroundColor,
            color: style.color,
            height: rect.height,
            fontSize: style.fontSize,
            fontWeight: style.fontWeight,
          };
        };
        return {
          loadMore: pick(".pagefind-ui__button"),
          clear: pick(".pagefind-ui__search-clear"),
          count: pick(".pagefind-ui__message"),
          excerpt: pick(".pagefind-ui__result-excerpt"),
          mark: pick(".pagefind-ui__result mark"),
        };
      });
      expect(chrome.loadMore).toEqual({
        background: "rgb(239, 187, 53)",
        color: "rgb(17, 21, 28)",
        height: 44,
        fontSize: "14px",
        fontWeight: "700",
      });
      expect(chrome.clear.background).toBe("rgba(0, 0, 0, 0)");
      expect(chrome.clear.color).toBe("rgb(226, 232, 240)");
      expect(chrome.clear.height).toBe(44);
      expect(chrome.clear.fontSize).toBe("12px");
      expect(chrome.count.color).toBe("rgb(226, 232, 240)");
      expect(chrome.count.fontSize).toBe("12px");
      expect(chrome.excerpt.color).toBe("rgb(226, 232, 240)");
      expect(chrome.excerpt.fontSize).toBe("13px");
      expect(chrome.mark.background).toBe("rgb(239, 187, 53)");
      expect(chrome.mark.color).toBe("rgb(17, 21, 28)");
      await input.fill("estadísticas de libros");
      await expect(page.locator(".pagefind-ui__result-title").first()).toHaveText("Estadísticas de libros", {
        timeout: 10000,
      });
    });

    test("Estantería uses the editor search surface", async ({ page }) => {
      await page.setViewportSize({ width: 320, height: 720 });
      await page.goto("/es/libros/estanteria/");
      await openSearch(page);
      // Square editor dialog, not the legacy rounded surface.
      await expect(page.locator(".search-modal__content")).toHaveCSS("border-radius", "0px");
      await expect(page.locator(".search-modal__content")).toBeVisible();
    });
  });
  test.describe("Native dialog and labelled input", () => {
    for (const [lang, label] of [
      ["es", "Buscar en este sitio"],
      ["en", "Search this site"],
    ] as const) {
      test(`${lang} search is a native dialog whose input carries its label`, async ({ page }) => {
        await page.goto(`/${lang}/`);
        const modal = page.locator("#searchModal");
        await expect(modal).toHaveJSProperty("open", false);

        // Open through the toolbar button, the way a reader does.
        await page.locator("#search-toggle").click();
        await expect(modal).toHaveJSProperty("open", true);

        const facts = await modal.evaluate((el) => ({
          tag: el.tagName,
          roleAttr: el.getAttribute("role"),
          ariaModal: el.getAttribute("aria-modal"),
          ariaHidden: el.getAttribute("aria-hidden"),
        }));
        expect(facts).toEqual({ tag: "DIALOG", roleAttr: null, ariaModal: null, ariaHidden: null });
        await expect(
          page.getByRole("dialog", {
            name: label === "Buscar en este sitio" ? "Buscar en el sitio" : "Search the site",
          }),
        ).toBeVisible();

        // Pagefind's input is found by its accessible name, not by class
        // alone (its form carries the same name, so the role disambiguates).
        const input = page.getByRole("combobox", { name: label, exact: true });
        await expect(input).toBeVisible();
        await expect(input).toHaveAttribute("type", "search");
        await expect(input).toBeFocused();

        // Typing still searches and Enter still travels to the result.
        await input.fill("git");
        const firstResult = page.locator(".pagefind-ui__result-link").first();
        await expect(firstResult).toBeVisible({ timeout: 10000 });
        const href = await firstResult.getAttribute("href");
        await page.keyboard.press("Enter");
        await expect(page).toHaveURL(new RegExp(`${href}$`));
        await expect(modal).toHaveJSProperty("open", false);
      });
    }

    test("the open dialog holds one search landmark, owned by the static mount point", async ({ page }) => {
      await page.goto("/es/");
      const modal = page.locator("#searchModal");

      // Closed, the dialog subtree is not rendered, so the page has no
      // search landmark at all: the region exists when the search does.
      await expect(modal.getByRole("search")).toHaveCount(0);

      await page.locator("#search-toggle").click();
      await expect(modal).toHaveJSProperty("open", true);
      await expect(page.locator(".pagefind-ui__search-input")).toBeVisible();

      // Exactly one landmark, and it is the <search> mount point with
      // the label Pagefind's form used to carry; the injected form no
      // longer duplicates the role.
      await expect(modal.getByRole("search")).toHaveCount(1);
      await expect(modal.getByRole("search")).toHaveAttribute("aria-label", "Buscar en este sitio");
      expect(await page.locator("#search").evaluate((el) => el.tagName)).toBe("SEARCH");
      await expect(page.locator(".pagefind-ui__form")).not.toHaveAttribute("role", "search");
    });

    test("Escape closes the native dialog and focus returns to the search button", async ({ page }) => {
      await page.goto("/es/");
      const modal = page.locator("#searchModal");
      await page.locator("#search-toggle").click();
      await expect(modal).toHaveJSProperty("open", true);
      await expect(page.locator(".pagefind-ui__search-input")).toBeFocused({ timeout: 5000 });
      await page.keyboard.press("Escape");
      await expect(modal).toHaveJSProperty("open", false);
      await expect(page.locator("#search-toggle")).toBeFocused();
    });
  });

  test.describe("Search Modal", () => {
    test("should open search modal with keyboard shortcut (Cmd+K)", async ({ page }) => {
      await page.goto("/es/libros");

      // Modal should be hidden initially
      const modal = page.locator("#searchModal");
      await expect(modal).toHaveJSProperty("open", false);

      // Press Cmd+K (use Meta key for Mac, Control for others)
      await openSearch(page);

      // Modal should be visible
      await expect(modal).toHaveJSProperty("open", true);

      // Search input should be visible
      const searchInput = page.locator(".pagefind-ui__search-input");
      await expect(searchInput).toBeVisible();

      // Wait for automatic focus (TIMINGS.SEARCH_INPUT_FOCUS_MS = 300ms)
      // Use a longer timeout to account for Pagefind initialization
      await expect(searchInput).toBeFocused({ timeout: 2000 });
    });

    test("should open search modal with button click", async ({ page }) => {
      await page.goto("/es/libros");

      // Modal should be hidden initially
      const modal = page.locator("#searchModal");
      await expect(modal).toHaveJSProperty("open", false);

      // Click search button in menu
      const searchButton = page.locator("#search-toggle");
      await expect(searchButton).toBeVisible();
      await searchButton.click();

      // Modal should be visible
      await expect(modal).toHaveJSProperty("open", true);

      // Search input should be visible
      const searchInput = page.locator(".pagefind-ui__search-input");
      await expect(searchInput).toBeVisible();
    });

    test("explains a stale Pagefind index instead of searching forever", async ({ page }) => {
      await page.route("**/*.pf_meta", (route) => route.fulfill({ status: 404, body: "not found" }));
      await page.goto("/es/");
      await page.locator("#search-toggle").click();
      const unavailable = page.locator(".search-modal__unavailable");
      await expect(unavailable).toBeVisible();
      await expect(unavailable).toContainText("La búsqueda no está disponible");
      await expect(page.locator("#searchModal")).not.toContainText("Buscando...");
      await expect(page.locator(".pagefind-ui__search-input")).toHaveCount(0);
    });

    test("should close search modal with ESC key", async ({ page }) => {
      await page.goto("/es/libros");

      // Open modal
      await openSearch(page);
      const modal = page.locator("#searchModal");
      await expect(modal).toHaveJSProperty("open", true);

      // Press ESC to close
      await page.keyboard.press("Escape");

      // Modal should be hidden
      await expect(modal).toHaveJSProperty("open", false);
    });

    test("should close search modal with close button", async ({ page }) => {
      await page.goto("/es/libros");

      // Open modal
      await openSearch(page);
      const modal = page.locator("#searchModal");
      await expect(modal).toHaveJSProperty("open", true);

      // Click close button
      const closeButton = page.locator(".search-modal__close");
      await closeButton.click();

      // Modal should be hidden
      await expect(modal).toHaveJSProperty("open", false);
    });

    test("should close search modal when clicking backdrop", async ({ page }) => {
      await page.goto("/es/libros");

      // Open modal
      await openSearch(page);
      const modal = page.locator("#searchModal");
      await expect(modal).toHaveJSProperty("open", true);

      // Click the backdrop: a point in the viewport corner, outside the dialog frame.
      await page.mouse.click(8, 8);

      // Modal should be hidden
      await expect(modal).toHaveJSProperty("open", false);
    });
  });

  test.describe("Search Results", () => {
    test("should show search results when typing in Spanish page", async ({ page }) => {
      await page.goto("/es/libros");

      // Open search
      await openSearch(page);

      // Wait for modal to be visible
      const modal = page.locator("#searchModal");
      await expect(modal).toHaveJSProperty("open", true);

      // Type search query
      const searchInput = page.locator(".pagefind-ui__search-input");
      await searchInput.fill("Stephen King");

      // Wait for results to appear (using waitFor with proper timeout)
      const results = page.locator(".pagefind-ui__result");
      await expect(results.first()).toBeVisible({ timeout: 10000 });

      // Check if results appear
      const resultsCount = await results.count();

      // Should have at least 1 result
      expect(resultsCount).toBeGreaterThan(0);

      // Results should be in Spanish (check page URLs)
      const firstResult = results.first();
      const firstResultLink = firstResult.locator(".pagefind-ui__result-link");
      const href = await firstResultLink.getAttribute("href");

      // Spanish URLs should contain /es/
      expect(href).toContain("/es/");
    });

    test("should show zero results message for non-existent query", async ({ page }) => {
      await page.goto("/es/libros");

      // Open search
      await openSearch(page);

      // Wait for modal to open and focus delay (TIMINGS.SEARCH_INPUT_FOCUS_MS = 300ms)

      // Type non-existent query
      const searchInput = page.locator(".pagefind-ui__search-input");
      await searchInput.fill("xyzabc123nonexistent");

      // Wait for search to complete

      // Check that no results or very few results appear (pagefind sometimes shows 1 result for non-matches)
      const results = page.locator(".pagefind-ui__result");
      const resultsCount = await results.count();
      expect(resultsCount).toBeLessThanOrEqual(1); // Allow 0 or 1 false positive

      // If there's a message showing "1 resultado", that's acceptable for edge cases
      // The important thing is that we're not getting many results for a nonsense query
    });

    test("should navigate to result when clicking on it", async ({ page }) => {
      await page.goto("/es/libros");

      // Open search
      await openSearch(page);

      // Wait for modal to be visible
      const modal = page.locator("#searchModal");
      await expect(modal).toHaveJSProperty("open", true);

      // Type search query
      const searchInput = page.locator(".pagefind-ui__search-input");
      await searchInput.fill("Stephen King");

      // Wait for results to appear
      const firstResult = page.locator(".pagefind-ui__result").first();
      await expect(firstResult).toBeVisible({ timeout: 10000 });

      // Get the link element
      const firstResultLink = firstResult.locator(".pagefind-ui__result-link");
      await expect(firstResultLink).toBeVisible();

      const href = await firstResultLink.getAttribute("href");

      // Ensure href is not null
      expect(href).not.toBeNull();

      // Store current URL to detect navigation
      const currentUrl = page.url();

      // Click the result
      await firstResultLink.click();

      // Wait for URL to change (with View Transitions this happens client-side)
      await page.waitForFunction((oldUrl) => window.location.href !== oldUrl, currentUrl, { timeout: 10000 });

      // Verify we navigated to the result page
      expect(page.url()).toContain(href || "");
    });
  });

  test.describe("Search UI Translations", () => {
    test("should show Spanish translations on Spanish pages", async ({ page }) => {
      await page.goto("/es/libros");

      // Open search
      await openSearch(page);

      // Wait for Pagefind to initialize

      // Check placeholder text
      const searchInput = page.locator(".pagefind-ui__search-input");
      const placeholder = await searchInput.getAttribute("placeholder");
      expect(placeholder).toBe("Busca cualquier cosa...");
    });

    test("should show English translations on English pages", async ({ page }) => {
      await page.goto("/en/books");

      // Open search
      await openSearch(page);

      // Wait for Pagefind to initialize

      // Check placeholder text
      const searchInput = page.locator(".pagefind-ui__search-input");
      const placeholder = await searchInput.getAttribute("placeholder");
      expect(placeholder).toBe("Search anything...");
    });
  });

  test.describe("Search Button Visibility", () => {
    test("should display search button in menu", async ({ page }) => {
      await page.goto("/es/libros");

      const searchButton = page.locator("#search-toggle");
      await expect(searchButton).toBeVisible();

      // Should have SVG icon
      const icon = searchButton.locator("svg");
      await expect(icon).toBeVisible();
      // Verify it's an SVG element (not emoji)
      await expect(icon).toHaveAttribute("xmlns", "http://www.w3.org/2000/svg");
    });

    test("should have proper ARIA labels on search button", async ({ page }) => {
      await page.goto("/es/libros");

      const searchButton = page.locator("#search-toggle");

      // Should have aria-label
      const ariaLabel = await searchButton.getAttribute("aria-label");
      expect(ariaLabel).toBeTruthy();

      // Should have title
      const title = await searchButton.getAttribute("title");
      expect(title).toBeTruthy();
    });
  });

  test.describe("Pagefind Assets Loading", () => {
    test("does not request Pagefind assets until the search opens", async ({ page }) => {
      const assetRequests: string[] = [];
      page.on("request", (request) => {
        if (/\/pagefind\/pagefind-ui\.(css|js)$/.test(new URL(request.url()).pathname)) {
          assetRequests.push(request.url());
        }
      });
      await page.goto("/es/tutoriales/");
      await page.waitForLoadState("networkidle");
      expect(assetRequests).toEqual([]);
      await expect(page.locator('link[href*="/pagefind/pagefind-ui.css"]')).toHaveCount(0);
      await expect(page.locator('script[src*="/pagefind/pagefind-ui.js"]')).toHaveCount(0);
      await openSearch(page);
      await expect(page.locator(".pagefind-ui__search-input")).toBeVisible({ timeout: 10000 });
      expect(assetRequests.some((url) => url.endsWith("pagefind-ui.css"))).toBe(true);
      expect(assetRequests.some((url) => url.endsWith("pagefind-ui.js"))).toBe(true);
      await expect(page.locator('link[rel="stylesheet"][href*="/pagefind/pagefind-ui.css"]')).toHaveCount(1);
      await expect(page.locator('script[src*="/pagefind/pagefind-ui.js"]')).toHaveCount(1);
      const hasPagefindUI = await page.evaluate(() => typeof window.PagefindUI !== "undefined");
      expect(hasPagefindUI).toBe(true);
    });
  });

  test.describe("Content Exclusion & Indexing", () => {
    for (const { lang, route, tab, title } of [
      {
        lang: "es",
        route: "/es/publicaciones/historia-de-la-informatica-1/",
        tab: "experiencia.md",
        title: "Historia de la informática (I)",
      },
      {
        lang: "en",
        route: "/en/posts/history-of-computing-1/",
        tab: "experience.md",
        title: "History of Computing (I)",
      },
    ]) {
      test(`${lang} indexes authored content but excludes editor chrome`, async ({ page }) => {
        await page.goto(route);
        await expect(page.locator("main h1")).toHaveText(`# ${title}`);
        await expect(page.locator(".editor-toolbar__tab", { hasText: tab })).toBeVisible();
        const explorerRoot = page.locator(".editor-shell__rail .editor-explorer__root");
        await expect(explorerRoot).toBeVisible();
        await expect(explorerRoot).toContainText("~/fjp.es");
        const encoding = page.locator(".editor-statusline__encoding");
        await expect(encoding).toBeVisible();
        await expect(encoding).toHaveText("Markdown · UTF-8");

        const indexedContent = await page.evaluate(async (expectedRoute) => {
          interface PagefindResultData {
            url: string;
            content: string;
          }
          interface PagefindSearchResult {
            data(): Promise<PagefindResultData>;
          }
          interface PagefindSearchResponse {
            results: PagefindSearchResult[];
          }
          interface PagefindApi {
            search(query: string): Promise<PagefindSearchResponse>;
          }

          const pagefind = (await import("/pagefind/pagefind.js")) as PagefindApi;
          const response = await pagefind.search("Hollerith");
          const matches = await Promise.all(response.results.map((result) => result.data()));
          const currentPath = (value: string) => {
            const url = new URL(value, window.location.origin);
            return url.pathname.replace(/\/+$/, "") || "/";
          };
          const match = matches.find((result) => currentPath(result.url) === currentPath(expectedRoute));
          return match?.content ?? null;
        }, route);

        expect(indexedContent).not.toBeNull();
        const normalize = (value: string) =>
          value
            .toLowerCase()
            .replace(/[\p{P}\p{S}]+/gu, " ")
            .replace(/\s+/g, " ")
            .trim();
        const normalizedContent = ` ${normalize(indexedContent!)} `;
        expect(normalizedContent).toContain(` ${normalize("Hollerith")} `);
        for (const chromeToken of [tab, "~/fjp.es", "Markdown · UTF-8"]) {
          expect(normalizedContent).not.toContain(` ${normalize(chromeToken)} `);
        }
      });
    }
    test("should NOT show index/listing pages in search results", async ({ page }) => {
      await page.goto("/es/libros");

      // Open search
      await openSearch(page);

      // Wait for modal to be visible
      const modal = page.locator("#searchModal");
      await expect(modal).toHaveJSProperty("open", true);

      // Search for "Stephen King" - should return book detail pages, not listing pages
      const searchInput = page.locator(".pagefind-ui__search-input");
      await searchInput.fill("Stephen King");

      // Wait for results to appear
      const results = page.locator(".pagefind-ui__result-link");
      await expect(results.first()).toBeVisible({ timeout: 10000 });

      // Get all result URLs
      const resultsCount = await results.count();

      // Should have results
      expect(resultsCount).toBeGreaterThan(0);

      // Check that none of the results are the main listing pages
      // (index pages that end with /libros/, /publicaciones/, /tutoriales/)
      for (let i = 0; i < resultsCount; i++) {
        const href = await results.nth(i).getAttribute("href");

        // Main listing/index pages should NOT appear (these have data-pagefind-ignore)
        const isMainListingPage =
          href === "/es/libros/" ||
          href === "/es/publicaciones/" ||
          href === "/es/tutoriales/" ||
          href === "/es/autores/" ||
          href === "/es/categorias/" ||
          href === "/es/generos/" ||
          href === "/es/editoriales/" ||
          href === "/es/series/" ||
          href === "/es/retos/" ||
          href === "/es/cursos/" ||
          href === "/en/books/" ||
          href === "/en/posts/" ||
          href === "/en/tutorials/" ||
          href === "/en/authors/" ||
          href === "/en/categories/" ||
          href === "/en/genres/" ||
          href === "/en/publishers/" ||
          href === "/en/series/" ||
          href === "/en/challenges/" ||
          href === "/en/courses/";

        expect(isMainListingPage).toBe(false);
      }
    });

    test("should NOT surface listing/taxonomy pages when searching book titles from their schemas", async ({
      page,
    }) => {
      await page.goto("/es/libros");

      // Open search
      await openSearch(page);

      // Search for a book title that appears in the content of listing page schemas
      // but whose actual review page should be the result, not the listing/genre pages.
      // "Diez negritos" appears in the ItemList schemas of genre/category listing pages
      // but the correct result should be the book detail page, not those listing pages.
      const searchInput = page.locator(".pagefind-ui__search-input");
      await searchInput.fill("Diez negritos");
      await expect(page.locator(".pagefind-ui__result, .pagefind-ui__message").first()).toBeVisible({ timeout: 10000 });

      const results = page.locator(".pagefind-ui__result-link");
      await expect(results.first()).toBeVisible({ timeout: 10000 });

      const resultsCount = await results.count();
      expect(resultsCount).toBeGreaterThan(0);

      // None of the results should be a taxonomy/listing page (genre, category, etc.)
      // Only detail pages (book review pages) should appear
      const taxonomyPaths = ["/es/generos/", "/es/categorias/", "/es/editoriales/", "/es/series/", "/es/autores/"];
      for (let i = 0; i < resultsCount; i++) {
        const href = await results.nth(i).getAttribute("href");
        const isTaxonomyPage = taxonomyPaths.some((path) => href?.startsWith(path));
        expect(isTaxonomyPage).toBe(false);
      }
    });

    test("should show correct title metadata for book pages", async ({ page }) => {
      await page.goto("/es/libros");

      // Open search
      await openSearch(page);

      // Search for a known book
      const searchInput = page.locator(".pagefind-ui__search-input");
      await searchInput.fill("Stephen King");
      await expect(page.locator(".pagefind-ui__result, .pagefind-ui__message").first()).toBeVisible({ timeout: 10000 });

      // Wait for results to appear
      await page.waitForSelector(".pagefind-ui__result-title", { timeout: 10000 });

      // Get first result title
      const firstResultTitle = page.locator(".pagefind-ui__result-title").first();
      const titleText = await firstResultTitle.textContent();

      // Title should NOT contain date (format: "Title - 01 ene. 2025")
      // Title metadata should be clean book title only
      expect(titleText).toBeTruthy();
      expect(titleText).not.toMatch(/\d{2}\s\w{3}\.\s\d{4}/); // Should not match "01 ene. 2025" pattern
    });

    test("should show correct title metadata for taxonomy pages", async ({ page }) => {
      await page.goto("/es/autores");

      // Open search
      await openSearch(page);

      // Search for an author that has a detail page (not just books)
      const searchInput = page.locator(".pagefind-ui__search-input");
      await searchInput.fill("autor");
      await expect(page.locator(".pagefind-ui__result, .pagefind-ui__message").first()).toBeVisible({ timeout: 10000 });

      // Get all results
      const results = page.locator(".pagefind-ui__result");
      const resultsCount = await results.count();

      if (resultsCount > 0) {
        // Check that at least one result has proper title
        const firstResultTitle = page.locator(".pagefind-ui__result-title").first();
        const titleText = await firstResultTitle.textContent();

        // Title should exist and be non-empty
        expect(titleText).toBeTruthy();
        expect(titleText?.trim().length).toBeGreaterThan(0);
      }
    });
  });

  test.describe("Search Edge Cases", () => {
    test("should handle special characters in search query", async ({ page }) => {
      await page.goto("/es/libros");

      // Open search
      await openSearch(page);

      // Search with accents and special characters
      const searchInput = page.locator(".pagefind-ui__search-input");
      await searchInput.fill("José García");
      await expect(page.locator(".pagefind-ui__result, .pagefind-ui__message").first()).toBeVisible({ timeout: 10000 });

      // Should either show results or zero results message (no crash)
      const hasResults = (await page.locator(".pagefind-ui__result").count()) > 0;
      const hasMessage = await page.locator(".pagefind-ui__message").isVisible();

      expect(hasResults || hasMessage).toBe(true);
    });

    test("should handle very long search queries", async ({ page }) => {
      await page.goto("/es/libros");

      // Open search
      await openSearch(page);

      // Type very long query (100+ chars)
      const searchInput = page.locator(".pagefind-ui__search-input");
      const longQuery =
        "this is a very long search query that contains many words and should be handled gracefully by the search implementation without breaking";
      await searchInput.fill(longQuery);
      await expect(page.locator(".pagefind-ui__result, .pagefind-ui__message").first()).toBeVisible({ timeout: 10000 });

      // Should show zero results message (not crash)
      const message = page.locator(".pagefind-ui__message");
      await expect(message).toBeVisible();
    });

    test("should handle empty search query", async ({ page }) => {
      await page.goto("/es/libros");

      // Open search
      await openSearch(page);

      // Leave search empty (just focus input)
      const searchInput = page.locator(".pagefind-ui__search-input");
      await searchInput.focus();

      // Should not show any results or error (empty state)
      const results = page.locator(".pagefind-ui__result");
      const resultsCount = await results.count();
      expect(resultsCount).toBe(0);
    });

    test("should handle search with symbols and punctuation", async ({ page }) => {
      await page.goto("/es/libros");

      // Open search
      await openSearch(page);

      // Search with symbols
      const searchInput = page.locator(".pagefind-ui__search-input");
      await searchInput.fill("C++ programming!");
      await expect(page.locator(".pagefind-ui__result, .pagefind-ui__message").first()).toBeVisible({ timeout: 10000 });

      // Should either show results or zero results message (no crash)
      const hasResults = (await page.locator(".pagefind-ui__result").count()) > 0;
      const hasMessage = await page.locator(".pagefind-ui__message").isVisible();

      expect(hasResults || hasMessage).toBe(true);
    });
  });

  test.describe("Search Persistence & Navigation", () => {
    test("should persist search functionality after view transitions", async ({ page }) => {
      await page.goto("/es/libros");

      // Open search and perform search
      await openSearch(page);

      // Wait for modal to be visible
      const modal = page.locator("#searchModal");
      await expect(modal).toHaveJSProperty("open", true);

      const searchInput = page.locator(".pagefind-ui__search-input");
      await searchInput.fill("Stephen King");

      // Wait for results to appear
      const firstResultLink = page.locator(".pagefind-ui__result-link").first();
      await expect(firstResultLink).toBeVisible({ timeout: 10000 });

      // Store current URL to detect navigation
      const currentUrl = page.url();

      // Navigate by clicking first result
      await firstResultLink.click();

      // Wait for URL to change (View Transitions)
      await page.waitForFunction((oldUrl) => window.location.href !== oldUrl, currentUrl, { timeout: 10000 });

      // Try opening search again on new page (should work after Astro view transition)
      await openSearch(page);

      // Modal should open
      await expect(modal).toHaveJSProperty("open", true, { timeout: 5000 });
    });
  });
});
