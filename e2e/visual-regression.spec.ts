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

test.describe("static pages", () => {
  for (const viewport of Object.keys(VIEWPORTS) as ViewportKey[]) {
    test(`404 ${viewport}`, async ({ page }) => {
      await openPage(page, "/this-page-does-not-exist", viewport, "dark");
      // The countdown text changes every second; mask only that line.
      await expect(page).toHaveScreenshot(`404-${viewport}.png`, {
        ...fullPage,
        mask: [page.locator("#redirect-text")],
      });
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

test.describe("stable content pages", () => {
  const pages = [
    ["book-detail-stable", STABLE_CONTENT.books.es.url],
    ["tutorial-detail-stable", STABLE_CONTENT.tutorials.es.url],
    ["post-detail-stable", STABLE_CONTENT.posts.es.url],
  ] as const;

  for (const [name, url] of pages) {
    test(`${name} desktop light`, async ({ page }) => {
      await openPage(page, url, "desktop", "light");
      await expect(page).toHaveScreenshot(`${name}-desktop-light.png`, fullPage);
    });

    test(`${name} desktop dark`, async ({ page }) => {
      await openPage(page, url, "desktop", "dark");
      await expect(page).toHaveScreenshot(`${name}-desktop-dark.png`, fullPage);
    });
  }

  test("book-detail-stable mobile light", async ({ page }) => {
    await openPage(page, STABLE_CONTENT.books.es.url, "mobile", "light");
    await expect(page).toHaveScreenshot("book-detail-stable-mobile-light.png", fullPage);
  });

  test("post-detail-stable mobile light", async ({ page }) => {
    await openPage(page, STABLE_CONTENT.posts.es.url, "mobile", "light");
    await expect(page).toHaveScreenshot("post-detail-stable-mobile-light.png", fullPage);
  });
});

test.describe("shell chrome", () => {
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
      await page.locator("#search-toggle").click();
      await expect(page.locator(".pagefind-ui__search-input")).toBeVisible();
      // The modal overlays the homepage, whose latest-publications
      // section changes with every new post.
      await expect(page.locator(".search-modal")).toHaveScreenshot(`${name}.png`, {
        ...element,
        mask: [page.locator(".buffer-doc__section").first()],
      });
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

test.describe("listing chrome", () => {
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
    await expect(pagination).toHaveScreenshot("pagination-desktop-light.png", element);
  });
});
