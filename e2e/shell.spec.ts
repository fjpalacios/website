import { expect, test } from "@playwright/test";

const HOME = { es: "/es/", en: "/en/" } as const;

for (const lang of ["es", "en"] as const) {
  test.describe(`${lang} shell`, () => {
    test.beforeEach(async ({ page }) => {
      const response = await page.goto(HOME[lang]);
      expect(response?.status()).toBe(200);
      await page.evaluate(() => document.fonts.ready);
    });

    test("opens the four-job summary and links to the complete CV experience buffer", async ({ page }) => {
      const summary = page.locator("#home-experience-summary");
      const detail = page.locator("#home-experience-buffer");
      await expect(summary).toBeVisible();
      await expect(summary.locator(".cv__timeline > li")).toHaveCount(4);
      await expect(summary.locator(".cv__previous")).toBeVisible();
      await expect(detail.locator(".cv__timeline > li")).toHaveCount(7);
      await expect(detail).toBeHidden();
      await expect(page.locator("main [id]")).toHaveCount(
        await page.locator("main [id]").evaluateAll((ids) => new Set(ids.map((element) => element.id)).size),
      );
      await expect(page.locator("main")).toHaveCount(1);
      const experienceTab = page.getByRole("link", { name: lang === "es" ? "experiencia.md" : "experience.md" });
      await expect(experienceTab).toBeVisible();
      await experienceTab.click();
      await expect(page).toHaveURL(/#home-experience-buffer$/);
      await expect(detail).toBeVisible();
      await page.goBack();
      await expect(page).not.toHaveURL(/#home-experience-buffer$/);
      await page.goForward();
      await expect(page).toHaveURL(/#home-experience-buffer$/);
      await expect(detail).toBeVisible();
      await expect(page.locator(".shell__experience-tab")).toHaveAttribute("aria-current", "location");
      await expect(page.locator(".cv__status-file--detail")).toHaveText(
        lang === "es" ? "experiencia.md" : "experience.md",
      );
      const detailPath = new URL(page.url()).pathname;
      await page.locator(".shell__home-tab").click();
      await expect(page).toHaveURL(/#home-summary-buffer$/);
      expect(new URL(page.url()).pathname).toBe(detailPath);
      await expect(page.locator(".home-summary-buffer")).toBeVisible();
      await expect(detail).toBeHidden();
    });

    test("language switch is a native link without JavaScript", async ({ browser }) => {
      const context = await browser.newContext({ javaScriptEnabled: false });
      const page = await context.newPage();
      await page.setViewportSize({ width: 320, height: 800 });
      await page.goto(HOME[lang]);
      const otherLang = lang === "es" ? "en" : "es";
      const switcher = page.locator(".language-switcher");
      await expect(switcher).toHaveRole("link");
      await expect(switcher).toHaveAttribute("href", new RegExp(`^/${otherLang}/?$`));
      await expect(switcher).toHaveAccessibleName(new RegExp(`^${otherLang.toUpperCase()} — `));
      const targetSize = await switcher.boundingBox();
      expect(targetSize?.width).toBeGreaterThanOrEqual(44);
      expect(targetSize?.height).toBeGreaterThanOrEqual(44);
      await switcher.focus();
      await expect(switcher).toBeFocused();
      await page.keyboard.press("Enter");
      await expect(page).toHaveURL(new RegExp(`/${otherLang}/?$`));
      await context.close();
    });

    test("collapses the home explorer into a native mobile disclosure", async ({ browser }) => {
      const expectedHrefs =
        lang === "es"
          ? [
              "/es",
              "/es/acerca-de",
              "/es/publicaciones",
              "/es/tutoriales",
              "/es/libros",
              "/es/feeds",
              "/es/categorias",
              "/es/generos",
              "/es/editoriales",
              "/es/series",
              "/es/retos",
              "/es/autores",
              "/es/cursos",
              "/es/cv/",
            ]
          : ["/en", "/en/about", "/en/posts", "/en/tutorials", "/en/feeds", "/en/categories", "/en/courses", "/en/cv/"];
      const expectedContactHrefs = [
        "https://osm.org/go/b_qODpV--",
        "https://github.com/fjpalacios",
        "https://www.linkedin.com/in/fjpalacios/",
        "https://x.com/fjpalacios",
      ];
      const context = await browser.newContext({ viewport: { width: 320, height: 800 }, hasTouch: true });
      const page = await context.newPage();
      await page.goto(HOME[lang]);

      const mobileExplorer = page.locator("[data-editor-mobile-explorer]");
      const summary = mobileExplorer.locator("summary");
      const filename = lang === "es" ? "inicio.md" : "home.md";
      const explorerLabel = lang === "es" ? "Explorador" : "Explorer";
      await expect(summary).toHaveAccessibleName(
        new RegExp(`${explorerLabel}.*${filename}|${filename}.*${explorerLabel}`, "i"),
      );
      await expect(mobileExplorer).not.toHaveAttribute("open", "");
      const links = mobileExplorer.locator("nav a[href]");
      await expect(links).toHaveCount(expectedHrefs.length);
      for (const link of await links.all()) await expect(link).toBeHidden();
      const contacts = mobileExplorer.locator(".shell__contacts a");
      await expect(contacts).toHaveCount(7);
      for (const link of await contacts.all()) await expect(link).toBeHidden();
      await expect(page.locator(".shell__rail")).toBeHidden();
      await expect(page.getByRole("navigation", { name: explorerLabel, exact: true })).toHaveCount(0);
      await summary.focus();
      await page.keyboard.press("Tab");
      expect(await links.evaluateAll((items) => items.includes(document.activeElement as HTMLAnchorElement))).toBe(
        false,
      );
      await summary.tap();
      await expect(mobileExplorer).toHaveAttribute("open", "");
      for (const link of await links.all()) await expect(link).toBeVisible();
      await expect(page.getByRole("navigation", { name: explorerLabel, exact: true })).toHaveCount(1);
      expect(await links.evaluateAll((items) => items.map((item) => item.getAttribute("href")))).toEqual(expectedHrefs);
      expect(
        await contacts.evaluateAll((items) =>
          items.filter((item) => item.getClientRects().length > 0).map((item) => item.getAttribute("href")),
        ),
      ).toEqual(expectedContactHrefs);
      for (const link of await contacts.all()) {
        if (expectedContactHrefs.includes((await link.getAttribute("href")) ?? "")) await expect(link).toBeVisible();
        else await expect(link).toBeHidden();
      }
      await expect(page.locator(".shell__rail")).toBeHidden();
      await expect(links.first()).toHaveAttribute("aria-current", "page");
      await expect(page.locator("main[data-pagefind-body]")).toHaveCount(1);
      expect(await mobileExplorer.evaluate((element) => element.closest("[data-pagefind-ignore]") !== null)).toBe(true);
      const mobileLayout = await page.evaluate(() => {
        const workspace = document.querySelector<HTMLElement>(".shell__workspace")!;
        return {
          documentWidth: document.documentElement.scrollWidth,
          bodyWidth: document.body.scrollWidth,
          workspaceOverflow: getComputedStyle(workspace).overflowY,
          disclosureWidth: document.querySelector<HTMLElement>("[data-editor-mobile-explorer]")!.clientWidth,
          disclosureScrollWidth: document.querySelector<HTMLElement>("[data-editor-mobile-explorer]")!.scrollWidth,
          contactScrollWidth: document.querySelector<HTMLElement>("[data-editor-mobile-explorer] .shell__contacts")!
            .scrollWidth,
          windowScrollY: window.scrollY,
        };
      });
      expect(mobileLayout.documentWidth).toBeLessThanOrEqual(320);
      expect(mobileLayout.bodyWidth).toBeLessThanOrEqual(320);
      expect(mobileLayout.workspaceOverflow).toBe("auto");
      expect(mobileLayout.disclosureScrollWidth).toBe(mobileLayout.disclosureWidth);
      expect(mobileLayout.contactScrollWidth).toBeLessThanOrEqual(mobileLayout.disclosureWidth);
      expect(mobileLayout.windowScrollY).toBe(0);
      expect(await summary.evaluate((element) => element.getBoundingClientRect().height)).toBeGreaterThanOrEqual(44);
      await summary.tap();
      await expect(mobileExplorer).not.toHaveAttribute("open", "");
      for (const link of await links.all()) await expect(link).toBeHidden();
      for (const link of await contacts.all()) await expect(link).toBeHidden();

      await page.setViewportSize({ width: 768, height: 1024 });
      await summary.focus();
      await page.keyboard.press("Enter");
      await expect(mobileExplorer).toHaveAttribute("open", "");
      for (const link of await links.all()) await expect(link).toBeVisible();
      await expect(page.getByRole("navigation", { name: explorerLabel, exact: true })).toHaveCount(1);
      await expect(page.locator(".shell__rail")).toBeHidden();
      await links.nth(1).click();
      await expect(page).toHaveURL(new RegExp(`/${lang}/${lang === "es" ? "acerca-de" : "about"}/?$`));
      await expect(page.locator("main")).toHaveCount(1);
      const aboutPagefindBody = page.locator("[data-pagefind-body]");
      await expect(aboutPagefindBody).toHaveCount(1);
      await expect(aboutPagefindBody.locator("main")).toHaveCount(1);
      expect(await page.evaluate(() => document.body.scrollWidth)).toBeLessThanOrEqual(768);
      await context.close();
    });

    test("navigates mobile explorer destinations with JavaScript disabled", async ({ browser }) => {
      const context = await browser.newContext({
        javaScriptEnabled: false,
        viewport: { width: 320, height: 800 },
        hasTouch: true,
      });
      const page = await context.newPage();
      await page.goto(HOME[lang]);
      const disclosure = page.locator("[data-editor-mobile-explorer]");
      await disclosure.locator("summary").tap();
      await expect(disclosure).toHaveAttribute("open", "");
      await disclosure.getByRole("link").nth(1).click();
      await expect(page).toHaveURL(new RegExp(`/${lang}/${lang === "es" ? "acerca-de" : "about"}/?$`));
      await context.close();
    });

    test("exposes a single main landmark holding the page content", async ({ page }) => {
      await expect(page.locator("main")).toHaveCount(1);
      await expect(page.locator("main")).toHaveAttribute("data-pagefind-body", /.*/);
    });
  });
}
