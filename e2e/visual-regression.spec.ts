import type { PageAssertionsToHaveScreenshotOptions } from "@playwright/test";

import { test, expect, type Page } from "./fixtures";
import { STABLE_CONTENT, VIEWPORTS, type ViewportKey } from "./helpers";

type Theme = "light" | "dark";

// The site defaults to dark and shows the consent banner until a choice is
// stored, so both are pinned before navigation: a snapshot named "light"
// must render light, and page snapshots must not be mostly banner. The
// banner gets its own snapshot below.
async function openPage(
  page: Page,
  url: string,
  viewport: ViewportKey,
  theme: Theme,
  consent: "decided" | "undecided" = "decided",
): Promise<void> {
  await page.setViewportSize(VIEWPORTS[viewport]);
  await page.addInitScript(
    ({ theme: pinnedTheme, consent: pinnedConsent }) => {
      localStorage.setItem("theme", pinnedTheme);
      if (pinnedConsent === "decided") {
        localStorage.setItem(
          "fjp-consent",
          JSON.stringify({
            version: 1,
            analytics: false,
            videos: false,
            expiresAt: Date.now() + 24 * 60 * 60 * 1000,
          }),
        );
      }
    },
    { theme, consent },
  );
  await page.goto(url);
  await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
  if (consent === "decided") {
    await expect(page.locator("[data-consent-banner]")).toBeHidden();
  }
  await page.evaluate(() => document.fonts.ready);
}

const fullPage = { fullPage: true, animations: "disabled" } as const;
const element = { animations: "disabled" } as const;

test.describe("visual: static pages", () => {
  for (const viewport of Object.keys(VIEWPORTS) as ViewportKey[]) {
    test(`404 ${viewport}`, async ({ page }) => {
      await openPage(page, "/this-page-does-not-exist", viewport, "dark");
      await expect(page).toHaveScreenshot(`404-${viewport}.png`, fullPage);
    });
  }

  test("about desktop light", async ({ page }) => {
    await openPage(page, "/es/acerca-de", "desktop", "light");
    await expect(page).toHaveScreenshot("about-desktop-light.png", fullPage);
  });

  test("about desktop dark", async ({ page }) => {
    await openPage(page, "/es/acerca-de", "desktop", "dark");
    await expect(page).toHaveScreenshot("about-desktop-dark.png", fullPage);
  });

  test("about mobile light", async ({ page }) => {
    await openPage(page, "/es/acerca-de", "mobile", "light");
    await expect(page).toHaveScreenshot("about-mobile-light.png", fullPage);
  });

  test("feeds desktop light", async ({ page }) => {
    await openPage(page, "/es/feeds", "desktop", "light");
    await expect(page).toHaveScreenshot("feeds-desktop-light.png", fullPage);
  });

  test("homepage desktop light", async ({ page }) => {
    await openPage(page, "/es", "desktop", "light");
    // The first buffer section lists the latest publications, which change
    // with every new post; mask that section and keep the rest exact.
    await expect(page).toHaveScreenshot("homepage-desktop-light.png", {
      animations: "disabled",
      mask: [page.locator(".buffer-doc__section").first()],
    });
  });
});

test.describe("visual: stable content pages", () => {
  const pages = [
    ["book-detail-stable", STABLE_CONTENT.books.es.url],
    ["tutorial-detail-stable", STABLE_CONTENT.tutorials.es.url],
    ["post-detail-stable", STABLE_CONTENT.posts.es.url],
  ] as const;

  // The frontmatter last-change row is rendered at build time from the
  // git history of the checkout: its date is whatever commit last touched
  // the file, so a squash merge rewrites it and the same content paints a
  // different row on the branch and on master. No snapshot can match both
  // contexts, so the row is masked — the same treatment the homepage gives
  // its latest-publications section — and the rest of the page stays exact.
  const stablePage = (page: Page): PageAssertionsToHaveScreenshotOptions => ({
    ...fullPage,
    mask: [page.locator("[data-git-changes]")],
  });

  for (const [name, url] of pages) {
    test(`${name} desktop light`, async ({ page }) => {
      await openPage(page, url, "desktop", "light");
      await expect(page).toHaveScreenshot(`${name}-desktop-light.png`, stablePage(page));
    });

    test(`${name} desktop dark`, async ({ page }) => {
      await openPage(page, url, "desktop", "dark");
      await expect(page).toHaveScreenshot(`${name}-desktop-dark.png`, stablePage(page));
    });
  }

  test("book-detail-stable mobile light", async ({ page }) => {
    await openPage(page, STABLE_CONTENT.books.es.url, "mobile", "light");
    await expect(page).toHaveScreenshot("book-detail-stable-mobile-light.png", stablePage(page));
  });

  test("post-detail-stable mobile light", async ({ page }) => {
    await openPage(page, STABLE_CONTENT.posts.es.url, "mobile", "light");
    await expect(page).toHaveScreenshot("post-detail-stable-mobile-light.png", stablePage(page));
  });
});

test.describe("visual: shell chrome", () => {
  test("toolbar desktop light", async ({ page }) => {
    await openPage(page, "/es", "desktop", "light");
    await expect(page.locator("[data-editor-toolbar]")).toHaveScreenshot("toolbar-desktop-light.png", element);
  });

  test("toolbar desktop dark", async ({ page }) => {
    await openPage(page, "/es", "desktop", "dark");
    await expect(page.locator("[data-editor-toolbar]")).toHaveScreenshot("toolbar-desktop-dark.png", element);
  });

  test("toolbar mobile light", async ({ page }) => {
    await openPage(page, "/es", "mobile", "light");
    await expect(page.locator("[data-editor-toolbar]")).toHaveScreenshot("toolbar-mobile-light.png", element);
  });

  test("statusline desktop light", async ({ page }) => {
    await openPage(page, "/es", "desktop", "light");
    await expect(page.locator("[data-editor-statusline]")).toHaveScreenshot("statusline-desktop-light.png", element);
  });

  test("statusline desktop dark", async ({ page }) => {
    await openPage(page, "/es", "desktop", "dark");
    await expect(page.locator("[data-editor-statusline]")).toHaveScreenshot("statusline-desktop-dark.png", element);
  });

  test("consent banner desktop light", async ({ page }) => {
    await openPage(page, "/es", "desktop", "light", "undecided");
    await expect(page.locator("[data-consent-banner]")).toHaveScreenshot("consent-banner-desktop-light.png", element);
  });

  for (const [name, viewport, theme] of [
    ["search-modal-desktop-light", "desktop", "light"],
    ["search-modal-desktop-dark", "desktop", "dark"],
    ["search-modal-mobile-light", "mobile", "light"],
  ] as const) {
    test(name, async ({ page }) => {
      await openPage(page, "/es", viewport, theme);
      // The dialog element alone is the snapshot, but the page behind
      // it still leaks into the shot: the element screenshot rounds
      // the dialog's fractional height up, and its last row shows the
      // page through the translucent backdrop. A mask cannot cover
      // that row — masking the homepage document painted its box over
      // the dialog itself — so the page document is hidden for this
      // shot instead: the dialog is the subject of the snapshot, and
      // nothing behind its backdrop is.
      await page.addStyleTag({ content: ".buffer-doc { visibility: hidden; }" });
      await page.locator("#search-toggle").click();
      await expect(page.locator(".pagefind-ui__search-input")).toBeVisible();
      await expect(page.locator(".search-modal__content")).toHaveScreenshot(`${name}.png`, element);
    });
  }

  test("theme toggle light", async ({ page }) => {
    await openPage(page, "/es", "desktop", "light");
    await expect(page.locator("#theme-toggle")).toHaveScreenshot("theme-toggle-light.png", element);
  });

  test("theme toggle dark", async ({ page }) => {
    await openPage(page, "/es", "desktop", "dark");
    await expect(page.locator("#theme-toggle")).toHaveScreenshot("theme-toggle-dark.png", element);
  });

  test("language switcher enabled", async ({ page }) => {
    await openPage(page, "/es", "desktop", "light");
    const switcher = page.locator(".language-switcher");
    await expect(switcher).toBeEnabled();
    await expect(switcher).toHaveScreenshot("language-switcher-enabled.png", element);
  });

  test("language switcher disabled", async ({ page }) => {
    await openPage(page, "/es/libros", "desktop", "light");
    const switcher = page.locator(".language-switcher");
    await expect(switcher).toBeDisabled();
    await expect(switcher).toHaveScreenshot("language-switcher-disabled.png", element);
  });
});

test.describe("visual: listing chrome", () => {
  test("books listing header desktop light", async ({ page }) => {
    await openPage(page, "/es/libros", "desktop", "light");
    await expect(page.locator(".editor-books-index__header")).toHaveScreenshot(
      "books-listing-header-desktop-light.png",
      element,
    );
  });

  test("pagination desktop light", async ({ page }) => {
    await openPage(page, "/es/libros", "desktop", "light");
    const pagination = page.locator(".paginator");
    await expect(pagination).toBeVisible();
    // The total page count is content-fed: it is printed in the info
    // line and in the last page link. Mask those two spots and keep
    // the rest of the paginator exact, so a new page of books does
    // not break the shot.
    await expect(pagination).toHaveScreenshot("pagination-desktop-light.png", {
      ...element,
      mask: [page.locator(".paginator__info"), page.locator(".paginator__pages .paginator__page").last()],
    });
  });
});
