import { blockThirdParty, expect, test } from "./fixtures";

// Shell contract: one main landmark, skip link first, explorer and
// statusline out of the search index, fixed chrome with an
// independently scrolling buffer on desktop.

const VIEWPORTS = [
  { label: "mobile", width: 320, height: 800 },
  { label: "tablet", width: 768, height: 1024 },
  { label: "small desktop", width: 992, height: 900 },
  { label: "desktop", width: 1440, height: 900 },
] as const;

const TWO_PANE_FROM = 992;

const HOME = { es: "/es/", en: "/en/" } as const;
const SKIP_LINK = /saltar|skip/i;
const EXPLORER = /explor|explorer/i;
const STATUSLINE = /estado|status/i;

for (const lang of ["es", "en"] as const) {
  test.describe(`${lang} shell`, () => {
    test.beforeEach(async ({ page }) => {
      const response = await page.goto(HOME[lang]);
      expect(response?.status()).toBe(200);
      await page.evaluate(() => document.fonts.ready);
    });

    test("removes only the compact filename separator in both screen themes", async ({ page }) => {
      for (const theme of ["dark", "light"] as const) {
        await page.evaluate((preference) => localStorage.setItem("theme", preference), theme);
        await page.reload();
        await page.setViewportSize({ width: 320, height: 800 });
        const status = page.locator("footer[data-editor-statusline]");
        const filename = status.locator(".editor-statusline__status-file:visible");
        const borderStart = (locator: typeof filename): Promise<string> =>
          locator.evaluate((element) => getComputedStyle(element).borderInlineStartWidth);

        await expect(status.locator(".editor-statusline__branch")).toBeHidden();
        await expect(filename).toHaveCount(1);
        expect(await borderStart(filename)).toBe("0px");
        expect(await borderStart(status.locator(".editor-statusline__shortcut-help"))).toBe("1px");
        expect(await borderStart(status.locator(".editor-shell__language"))).toBe("1px");

        await page.locator(".editor-toolbar__tab--experience").click();
        await expect(filename).toHaveCount(1);
        expect(await borderStart(filename)).toBe("0px");

        await page.setViewportSize({ width: 1440, height: 900 });
        await expect(status.locator(".editor-statusline__branch")).toBeVisible();
        expect(await borderStart(filename)).toBe("1px");
        expect(await borderStart(status.locator(".editor-statusline__shortcut-help"))).toBe("1px");
        expect(await borderStart(status.locator(".editor-shell__language"))).toBe("1px");
      }
    });

    test("truncates the active home filename inside its text box on narrow screens", async ({ page }) => {
      await page.setViewportSize({ width: 320, height: 800 });
      const statusline = page.locator("footer[data-editor-statusline]");
      const activeFilename = statusline.locator(".editor-statusline__status-file:visible");
      const text = activeFilename.locator("span");
      await expect(activeFilename).toHaveCount(1);
      const summaryFilename = lang === "es" ? "inicio.md" : "home.md";
      await expect(text).toHaveText(summaryFilename);
      await text.evaluate((element) => {
        element.textContent = "an-extremely-long-home-filename-that-must-truncate.md";
      });
      const truncation = await text.evaluate((element) => ({
        display: getComputedStyle(element).display,
        overflow: getComputedStyle(element).textOverflow,
        clipped: element.scrollWidth > element.clientWidth,
      }));
      expect(truncation).toEqual({ display: "block", overflow: "ellipsis", clipped: true });
      expect(await text.textContent()).toBe("an-extremely-long-home-filename-that-must-truncate.md");
      await text.evaluate((element, filename) => {
        element.textContent = filename;
      }, summaryFilename);

      await page.locator(".editor-toolbar__tab--experience").click();
      await expect(statusline.locator(".editor-statusline__status-file:visible")).toHaveCount(1);
      await expect(statusline.locator(".editor-statusline__status-file--detail")).toHaveText(
        lang === "es" ? "experiencia.md" : "experience.md",
      );
      await page.addStyleTag({ content: ".editor-statusline, .editor-statusline * { font-size: 20px; }" });
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
      await page.locator(".editor-toolbar__tab--home").click();
      await expect(statusline.locator(".editor-statusline__status-file:visible")).toHaveCount(1);
      await expect(statusline.locator(".editor-statusline__status-file--summary")).toHaveText(summaryFilename);
    });

    test("opens the four-job summary and links to the complete CV experience buffer", async ({ page }) => {
      const summary = page.locator("#home-experience-summary");
      const detail = page.locator("#home-experience-buffer");
      await expect(summary).toBeVisible();
      await expect(summary.locator(".entry-list > .entry-row")).toHaveCount(4);
      await expect(summary.locator(".cv-experience__previous")).toBeVisible();
      await expect(detail.locator(".entry-list > .entry-row")).toHaveCount(7);
      await expect(detail).toBeHidden();
      await expect(page.locator("main [id]")).toHaveCount(
        await page.locator("main [id]").evaluateAll((ids) => new Set(ids.map((element) => element.id)).size),
      );
      await expect(page.locator("main")).toHaveCount(1);
      const experienceTab = page.locator(".editor-toolbar__tab--experience");
      const summaryTab = page.locator(".editor-toolbar__tab--home");
      await expect(experienceTab).toBeVisible();
      await page.evaluate(() => {
        (window as Window & { shellDocumentMarker?: string }).shellDocumentMarker = "same-document";
      });
      await experienceTab.click();
      await expect(page).toHaveURL(/#home-experience-buffer$/);
      await expect(detail).toBeVisible();
      await expect(experienceTab).toHaveAttribute("aria-current", "location");
      await expect(summaryTab).not.toHaveAttribute("aria-current", /.+/);
      await expect(page.locator(".editor-toolbar__tab[aria-current]")).toHaveCount(1);
      await summaryTab.focus();
      await page.keyboard.press("Enter");
      await expect(page).toHaveURL(/#home-summary-buffer$/);
      await expect(page.locator(".buffer-doc--summary")).toBeVisible();
      await expect(summaryTab).toHaveAttribute("aria-current", "location");
      await expect(experienceTab).not.toHaveAttribute("aria-current", /.+/);
      await expect(page.locator(".editor-toolbar__tab[aria-current]")).toHaveCount(1);
      expect(await page.evaluate(() => (window as Window & { shellDocumentMarker?: string }).shellDocumentMarker)).toBe(
        "same-document",
      );
      await experienceTab.click();
      await expect(page).toHaveURL(/#home-experience-buffer$/);
      await expect(experienceTab).toHaveAttribute("aria-current", "location");
      await expect(page.locator(".editor-toolbar__tab[aria-current]")).toHaveCount(1);
      await page.goBack();
      await expect(page).not.toHaveURL(/#home-experience-buffer$/);
      await expect(page.locator(".buffer-doc--summary")).toBeVisible();
      await expect(summaryTab).toHaveAttribute("aria-current", "location");
      await expect(page.locator(".editor-toolbar__tab[aria-current]")).toHaveCount(1);
      await page.goForward();
      await expect(page).toHaveURL(/#home-experience-buffer$/);
      await expect(detail).toBeVisible();
      await expect(experienceTab).toHaveAttribute("aria-current", "location");
      await expect(page.locator(".editor-toolbar__tab[aria-current]")).toHaveCount(1);
      expect(await page.evaluate(() => (window as Window & { shellDocumentMarker?: string }).shellDocumentMarker)).toBe(
        "same-document",
      );
      await expect(page.locator(".editor-statusline__status-file--detail")).toHaveText(
        lang === "es" ? "experiencia.md" : "experience.md",
      );
      const detailPath = new URL(page.url()).pathname;
      await page.locator(".editor-toolbar__tab--home").click();
      await expect(page).toHaveURL(/#home-summary-buffer$/);
      expect(new URL(page.url()).pathname).toBe(detailPath);
      await expect(page.locator(".buffer-doc--summary")).toBeVisible();
      await expect(detail).toBeHidden();

      await page.goto(`/${lang}/${lang === "es" ? "acerca-de" : "about"}`);
      await page.evaluate(() => {
        (window as Window & { shellDocumentMarker?: string }).shellDocumentMarker = "client-navigation";
      });
      await expect(experienceTab).toHaveAttribute("href", `${HOME[lang]}#home-experience-buffer`);
      await experienceTab.click();
      await expect(page).toHaveURL(new RegExp(`/${lang}/?#home-experience-buffer$`));
      await expect(page.locator("#home-experience-buffer")).toBeVisible();
      expect(await page.evaluate(() => (window as Window & { shellDocumentMarker?: string }).shellDocumentMarker)).toBe(
        "client-navigation",
      );
      await page.goto(`/${lang}/cv/`);
      await expect(page.locator(".editor-toolbar__tab--buffer")).not.toHaveAttribute("data-astro-reload", /.*/);
      await expect(page.locator(".editor-toolbar__tab--buffer")).toHaveAttribute("href", /#cv-/);
    });

    test("keeps every toolbar tab free of the whole-buffer pane ring", async ({ page }) => {
      const buffer = page.locator(".editor-shell__buffer");
      await expect(buffer).toHaveCSS("outline-style", "none");
      await page.locator(".editor-toolbar__tab--experience").click();
      await expect(page.locator("#home-experience-buffer")).toBeVisible();
      await expect(page.locator("#home-experience-buffer")).not.toBeFocused();
      await expect(buffer).toHaveCSS("outline-style", "none");
      await page.locator(".editor-toolbar__tab--home").click();
      await expect(page.locator("#home-summary-buffer")).toBeVisible();
      await expect(buffer).toHaveCSS("outline-style", "none");
      for (const href of await page
        .locator(".editor-toolbar__tab:not(.editor-toolbar__tab--home):not(.editor-toolbar__tab--experience)")
        .evaluateAll((tabs) => tabs.map((tab) => tab.getAttribute("href")))) {
        await page.goto(href!);
        await expect(page.locator(".editor-shell__buffer")).toHaveCSS("outline-style", "none");
      }
      await page.goto(`${HOME[lang]}#home-experience-buffer`);
      await expect(page.locator("#home-experience-buffer")).toBeVisible();
      await expect(page.locator("#home-experience-buffer")).not.toBeFocused();
      await expect(page.locator(".editor-shell__buffer")).toHaveCSS("outline-style", "none");
    });

    test("restores the experience buffer when returning from publications", async ({ page }) => {
      const summaryTab = page.locator(".editor-toolbar__tab--home");
      const experienceTab = page.locator(".editor-toolbar__tab--experience");
      const summary = page.locator(".buffer-doc--summary");
      const experience = page.locator("#home-experience-buffer");
      const activeTabs = page.locator(".editor-toolbar__tabs a[aria-current]");
      const publicationsTab = page.locator(
        `.editor-toolbar__tabs a[href*="/${lang === "es" ? "publicaciones" : "posts"}"]`,
      );
      const experienceUrl = new URL((await experienceTab.getAttribute("href")) ?? "", page.url()).href;

      await expect(summary).toBeVisible();
      await expect(summaryTab).toHaveAttribute("aria-current", "location");
      await expect(activeTabs).toHaveCount(1);
      await experienceTab.click();
      await expect(page).toHaveURL(experienceUrl);
      await expect(experience).toBeVisible();
      await expect(experienceTab).toHaveAttribute("aria-current", "location");
      await expect(activeTabs).toHaveCount(1);

      await publicationsTab.click();
      await expect(page).toHaveURL(new RegExp(`/${lang}/${lang === "es" ? "publicaciones" : "posts"}/?$`));
      await expect(page.locator("main h1")).toBeVisible();
      await expect(page.locator(".editor-shell")).toHaveAttribute("data-editor-pathname", new URL(page.url()).pathname);
      await expect(page.locator('.editor-toolbar__tabs a[aria-current="page"]')).toHaveCount(1);

      await page.goBack();
      await expect(page).toHaveURL(experienceUrl);
      await expect(experience).toBeVisible();
      await expect(summary).toBeHidden();
      await expect(experienceTab).toHaveAttribute("aria-current", "location");
      await expect(activeTabs).toHaveCount(1);

      await page.goForward();
      await expect(page).toHaveURL(new RegExp(`/${lang}/${lang === "es" ? "publicaciones" : "posts"}/?$`));
      await expect(page.locator("main h1")).toBeVisible();
      await expect(page.locator('.editor-toolbar__tabs a[aria-current="page"]')).toHaveCount(1);
      await expect(activeTabs).toHaveCount(1);
    });

    test("keeps the masthead anchored when switching buffers at mobile and desktop widths", async ({ page }) => {
      for (const viewport of [
        { width: 320, height: 740, scroller: ".editor-shell__workspace" },
        { width: 1440, height: 900, scroller: ".editor-shell__buffer" },
      ]) {
        await page.setViewportSize({ width: viewport.width, height: viewport.height });
        await page.goto(HOME[lang]);
        await page.evaluate(() => document.fonts.ready);
        const measure = () =>
          page.evaluate((scrollerSelector) => {
            const scroller = document.querySelector<HTMLElement>(scrollerSelector)!;
            // `.cv-header__name` is the document h1 in the primary buffer and a div in the embedded detail copy.
            const heading = [...document.querySelectorAll<HTMLElement>("main .cv-header__name")].find(
              (element) => element.getClientRects().length > 0,
            )!;
            const rail = document.querySelector<HTMLElement>(".editor-shell__rail")!;
            const main = document.querySelector<HTMLElement>("main")!;
            return {
              scrollTop: scroller.scrollTop,
              headingTop: heading.getBoundingClientRect().top,
              railTop: rail.getBoundingClientRect().top,
              mainTop: main.getBoundingClientRect().top,
            };
          }, viewport.scroller);
        const before = await measure();
        expect(before.scrollTop).toBe(0);
        await page.getByRole("link", { name: lang === "es" ? "experiencia.md" : "experience.md" }).click();
        await expect(page).toHaveURL(/#home-experience-buffer$/);
        const detail = await measure();
        expect(detail.scrollTop).toBe(0);
        expect(Math.abs(detail.headingTop - before.headingTop)).toBeLessThanOrEqual(2);
        expect(Math.abs(detail.railTop - before.railTop)).toBeLessThanOrEqual(2);
        expect(Math.abs(detail.mainTop - before.mainTop)).toBeLessThanOrEqual(2);
        await page.locator(".editor-toolbar__tab--home").click();
        await expect(page).toHaveURL(/#home-summary-buffer$/);
        const returned = await measure();
        expect(returned.scrollTop).toBe(0);
        expect(Math.abs(returned.headingTop - before.headingTop)).toBeLessThanOrEqual(2);
        expect(Math.abs(returned.railTop - before.railTop)).toBeLessThanOrEqual(2);
        expect(Math.abs(returned.mainTop - before.mainTop)).toBeLessThanOrEqual(2);
      }
    });

    test("shows the complete experience buffer with native fragments when JavaScript is disabled", async ({
      browser,
    }) => {
      const context = await browser.newContext({ javaScriptEnabled: false });
      const page = await context.newPage();
      await page.goto(`${HOME[lang]}#home-experience-buffer`);
      await expect(page.locator("#home-experience-buffer")).toBeVisible();
      await expect(page.locator(".buffer-doc--summary")).toBeHidden();
      await expect(page.locator("button.editor-statusline__shortcut-help")).toBeHidden();
      await page.goto(HOME[lang]);
      await page.getByRole("link", { name: lang === "es" ? "experiencia.md" : "experience.md" }).click();
      await expect(page).toHaveURL(/#home-experience-buffer$/);
      await expect(page.locator("#home-experience-buffer")).toBeVisible();
      await page.locator(".editor-toolbar__tab--home").click();
      await expect(page).toHaveURL(/#home-summary-buffer$/);
      await expect(page.locator(".buffer-doc--summary")).toBeVisible();
      await expect(page.locator("#home-experience-buffer")).toBeHidden();
      await context.close();
    });

    test("matches the CV's complete experience buffer, including detail text and links", async ({ page }) => {
      const experience = (selector: string) =>
        page
          .locator(selector)
          .locator(".entry-list > .entry-row")
          .evaluateAll((rows) =>
            rows.map((row) => ({
              text: row.textContent?.replace(/\s+/g, " ").trim(),
              link: row.querySelector(".entry-row__name-link")?.getAttribute("href") ?? null,
              stack: row.querySelector(".entry-row__stack")?.textContent?.trim() ?? null,
            })),
          );
      const home = await experience("#home-experience-buffer");
      const homeHistory = await page.locator("#home-experience-summary .cv-experience__previous").innerText();
      await page.goto(`/${lang}/cv/#cv-experience-buffer`);
      const cv = await experience("#cv-experience-buffer");
      expect(home.filter((job) => job.link)).toHaveLength(cv.filter((job) => job.link).length);
      expect(home.filter((job) => job.link).length).toBeGreaterThan(0);
      expect(home).toEqual(cv);
      expect(home.find((job) => job.text?.includes("Jepsi"))?.stack).toBeNull();
      expect(homeHistory).toBe(await page.locator(".cv__buffer-summary .cv-experience__previous").innerText());
    });

    test("shows optional buffer tabs only when the locale has matching explorer content", async ({ page }) => {
      const explorerFiles = await page
        .locator(".editor-shell__rail .editor-explorer__file--named")
        .evaluateAll((files) => files.map((file) => file.getAttribute("data-visual-filename")));
      const tabFiles = await page
        .locator(".editor-toolbar__tabs .editor-toolbar__tab")
        .evaluateAll((tabs) => tabs.map((tab) => tab.textContent?.trim() ?? ""));
      const optionalFiles =
        lang === "es" ? ["publicaciones.md", "libros.md", "tutoriales.md"] : ["posts.md", "books.md", "tutorials.md"];
      for (const filename of optionalFiles) {
        expect(tabFiles.includes(filename)).toBe(explorerFiles.includes(filename));
      }
      const alwaysFiles = lang === "es" ? ["inicio.md", "experiencia.md"] : ["home.md", "experience.md"];
      for (const filename of alwaysFiles) expect(tabFiles).toContain(filename);
      expect(tabFiles).not.toContain("cv.md");
      expect(explorerFiles.at(-1)).toBe("cv.md");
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

    test("keeps the language link at least 44px square at tablet and desktop widths", async ({ page }) => {
      const switcher = page.locator(".language-switcher");
      for (const width of [768, 1440]) {
        await page.setViewportSize({ width, height: 900 });
        const target = await switcher.boundingBox();
        expect(target?.width, `${width}px viewport target width`).toBeGreaterThanOrEqual(44);
        expect(target?.height, `${width}px viewport target height`).toBeGreaterThanOrEqual(44);
      }
    });

    test("preserves query, fragment and active buffer while switching both directions", async ({ page }) => {
      const otherLang = lang === "es" ? "en" : "es";
      await page.goto(`${HOME[lang]}?from=t7#home-experience-buffer`);
      const detail = page.locator("#home-experience-buffer");
      await expect(detail).toBeVisible();
      const switcher = page.locator(".language-switcher");
      await expect(switcher).toHaveRole("link");
      await expect(switcher).toHaveAccessibleName(/^(EN|ES) — /);
      await switcher.click();
      await expect(page).toHaveURL(new RegExp(`/${otherLang}/?\\?from=t7#home-experience-buffer$`));
      await expect(page.locator("#home-experience-buffer")).toBeVisible();
      await expect(page.locator(".editor-statusline__status-file--detail")).toHaveText(
        otherLang === "es" ? "experiencia.md" : "experience.md",
      );
      await page.locator(".language-switcher").click();
      await expect(page).toHaveURL(new RegExp(`/${lang}/?\\?from=t7#home-experience-buffer$`));
      await expect(page.locator(".editor-toolbar__tab--experience")).toHaveAttribute("aria-current", "location");
    });

    test("hides the language switcher with statusline chrome in print", async ({ page }) => {
      await page.emulateMedia({ media: "print" });
      await expect(page.locator("footer[data-editor-statusline]")).toBeHidden();
      await expect(page.locator(".language-switcher")).toBeHidden();
    });

    test("uses a native language link on About", async ({ page }) => {
      await page.goto(`/${lang}/${lang === "es" ? "acerca-de" : "about"}`);
      const switcher = page.locator(".editor-shell__language a");
      await expect(switcher).toHaveAttribute("href", lang === "es" ? "/en/about" : "/es/acerca-de");
      await expect(switcher).toHaveAttribute("data-lang-url");
    });

    test("keeps fragment selection and status across direct load and language switching", async ({ page }) => {
      await page.goto(`${HOME[lang]}#home-experience-buffer`);
      const detail = page.locator("#home-experience-buffer");
      await expect(detail).toBeVisible();
      await expect(page.locator(".editor-toolbar__tab--experience")).toHaveAttribute("aria-current", "location");
      await expect(page.locator(".editor-statusline__status-file--detail")).toHaveText(
        lang === "es" ? "experiencia.md" : "experience.md",
      );
      const switcher = page.locator(".language-switcher");
      await expect(switcher).toHaveAttribute("data-lang-switcher-ready", "true");
      await switcher.click();
      const otherLang = lang === "es" ? "en" : "es";
      await expect(page).toHaveURL(new RegExp(`/${otherLang}/?#home-experience-buffer$`));
      await expect(page.locator(".editor-toolbar__tab--experience")).toHaveAttribute("aria-current", "location");
      await expect(page.locator(".editor-statusline__status-file--detail")).toHaveText(
        otherLang === "es" ? "experiencia.md" : "experience.md",
      );
      const help = page.getByRole("button", { name: otherLang === "es" ? "?: Ayuda" : "?: Help", exact: true });
      await help.click();
      const shortcut = page
        .getByRole("dialog", {
          name: otherLang === "es" ? "Atajos de teclado" : "Keyboard shortcuts",
        })
        .locator(".editor-statusline__shortcuts");
      await expect(shortcut).toHaveAttribute("aria-pressed", "true");
      await page.keyboard.press("Escape");
      const detailUrl = page.url();
      await page.keyboard.press("g");
      await page.keyboard.press("b");
      await expect(page).toHaveURL(detailUrl);
      await expect(detail).toBeVisible();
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
              "/es/privacidad",
              "/es/cv/",
            ]
          : [
              "/en",
              "/en/about",
              "/en/posts",
              "/en/tutorials",
              "/en/feeds",
              "/en/categories",
              "/en/courses",
              "/en/privacy",
              "/en/cv/",
            ];
      const expectedContactHrefs = [
        "https://osm.org/go/b_qODpV--",
        "https://github.com/fjpalacios",
        "https://www.linkedin.com/in/fjpalacios/",
        "https://x.com/fjpalacios",
      ];
      const context = await browser.newContext({ viewport: { width: 320, height: 800 }, hasTouch: true });
      await blockThirdParty(context);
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
      const contacts = mobileExplorer.locator(".editor-contacts a");
      await expect(contacts).toHaveCount(7);
      for (const link of await contacts.all()) await expect(link).toBeHidden();
      await expect(page.locator(".editor-shell__rail")).toBeHidden();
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
      await expect(page.locator(".editor-shell__rail")).toBeHidden();
      await expect(links.first()).toHaveAttribute("aria-current", "page");
      await expect(page.locator("main[data-pagefind-body]")).toHaveCount(1);
      expect(await mobileExplorer.evaluate((element) => element.closest("[data-pagefind-ignore]") !== null)).toBe(true);
      const mobileLayout = await page.evaluate(() => {
        const workspace = document.querySelector<HTMLElement>(".editor-shell__workspace")!;
        return {
          documentWidth: document.documentElement.scrollWidth,
          bodyWidth: document.body.scrollWidth,
          workspaceOverflow: getComputedStyle(workspace).overflowY,
          disclosureWidth: document.querySelector<HTMLElement>("[data-editor-mobile-explorer]")!.clientWidth,
          disclosureScrollWidth: document.querySelector<HTMLElement>("[data-editor-mobile-explorer]")!.scrollWidth,
          contactScrollWidth: document.querySelector<HTMLElement>("[data-editor-mobile-explorer] .editor-contacts")!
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
      await expect(page.locator(".editor-shell__rail")).toBeHidden();
      await links.nth(1).click();
      await expect(page).toHaveURL(new RegExp(`/${lang}/${lang === "es" ? "acerca-de" : "about"}/?$`));
      await expect(page.locator("main")).toHaveCount(1);
      const aboutPagefindBody = page.locator("main[data-pagefind-body]");
      await expect(aboutPagefindBody).toHaveCount(1);
      await expect(page.locator("main")).toHaveCount(1);
      await expect(aboutPagefindBody.locator(".about-page")).toHaveCount(1);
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

    test("offers a skip link as the first thing the keyboard reaches", async ({ page }) => {
      await page.keyboard.press("Tab");
      const active = await page.evaluate(() => {
        const element = document.activeElement;
        if (!(element instanceof HTMLAnchorElement)) return null;
        const target = element.getAttribute("href") ?? "";
        return { text: element.textContent?.trim() ?? "", target, isVisible: element.offsetHeight > 0 };
      });
      expect(active).not.toBeNull();
      expect(active!.text).toMatch(SKIP_LINK);
      expect(active!.isVisible).toBe(true);
      const target = await page.evaluate(
        (selector) => document.querySelector(selector)?.tagName.toLowerCase() ?? null,
        active!.target,
      );
      expect(target).toBe("main");
    });

    test("exposes a single main landmark holding the page content", async ({ page }) => {
      await expect(page.locator("main")).toHaveCount(1);
      await expect(page.locator("main")).toHaveAttribute("data-pagefind-body", /.*/);
    });

    test("frames the content with an explorer and a statusline kept out of the search index", async ({ page }) => {
      const explorer = page.getByRole("navigation", { name: EXPLORER });
      await expect(explorer).toHaveCount(1);
      expect(await explorer.getByRole("link").count()).toBeGreaterThanOrEqual(5);
      await expect(page.getByRole("contentinfo", { name: STATUSLINE })).toHaveCount(1);

      const chrome = await page.evaluate(() => {
        const regions = Array.from(
          document.querySelectorAll(
            'nav[aria-label*="xplor" i], nav[aria-label*="explor" i], footer.editor-statusline',
          ),
        );
        return regions.map((region) => ({
          ignored: region.closest("[data-pagefind-ignore]") !== null,
          insideMain: region.closest("main") !== null,
        }));
      });
      expect(chrome.length).toBeGreaterThanOrEqual(2);
      for (const region of chrome) {
        expect(region.ignored).toBe(true);
        expect(region.insideMain).toBe(false);
      }
    });

    test("uses the CV masthead and first-section rhythm", async ({ page }) => {
      for (const width of [1910, 320]) {
        await page.setViewportSize({ width, height: 928 });
        const measure = async (path: string, fragment: string) => {
          await page.goto(`${path}${fragment}`);
          await page.evaluate(() => document.fonts.ready);
          return page.evaluate(() => {
            const main = document.querySelector("main")!;
            // `.cv-header__name` is the document h1 here and a div in the embedded detail copy.
            const h1 = [...main.querySelectorAll<HTMLElement>(".cv-header__name")].find(
              (heading) => heading.getClientRects().length > 0,
            )!;
            const masthead = h1.closest("header")!;
            const kicker = masthead.querySelector<HTMLElement>(":scope > p")!;
            const firstSection = [...main.querySelectorAll<HTMLElement>("h2")].find(
              (heading) => heading.getClientRects().length > 0,
            )!;
            const style = getComputedStyle(h1);
            const mastheadStyle = getComputedStyle(masthead);
            const firstStyle = getComputedStyle(firstSection);
            return {
              h1Font: style.fontSize,
              h1Line: style.lineHeight,
              h1Bottom: h1.getBoundingClientRect().bottom,
              hasKicker: kicker instanceof HTMLElement,
              kickerBottom: kicker.getBoundingClientRect().bottom,
              sectionTop: firstSection.getBoundingClientRect().top,
              h2Font: firstStyle.fontSize,
              mastheadHeight: masthead.getBoundingClientRect().height,
              border: mastheadStyle.borderBottomWidth,
              borderStyle: mastheadStyle.borderBottomStyle,
              gap: firstSection.getBoundingClientRect().top - masthead.getBoundingClientRect().bottom,
              h1MarginBottom: parseFloat(style.marginBottom),
            };
          });
        };

        for (const fragment of ["#home-summary-buffer", "#home-experience-buffer"]) {
          const home = await measure(HOME[lang], fragment);
          const reference = await measure(`/${lang}/cv/`, "#cv-buffer");
          expect.soft(home.hasKicker, "semantic masthead kicker exists").toBe(true);
          expect.soft(home.h1Font, "H1 font size matches CV").toBe(reference.h1Font);
          expect.soft(home.h1Line, "H1 line height matches CV").toBe(reference.h1Line);
          expect.soft(home.h2Font, "primary H2 size matches CV").toBe(reference.h2Font);
          expect.soft(home.border, "the masthead owns a 1px divider").toBe("1px");
          expect.soft(home.borderStyle).toBe("solid");
          expect.soft(home.mastheadHeight, "masthead height matches CV").toBe(reference.mastheadHeight);
          if (width === 1910) {
            expect
              .soft(home.sectionTop - home.h1Bottom, "first section starts at the CV rhythm")
              .toBe(reference.sectionTop - reference.h1Bottom);
            expect.soft(home.gap, "space after the masthead divider").toBe(reference.gap);
            expect.soft(home.h1MarginBottom, "H1 does not fake the masthead gap").toBe(6);
          } else {
            expect
              .soft(home.sectionTop - home.kickerBottom, "mobile first-section position is relative to kicker")
              .toBe(reference.sectionTop - reference.kickerBottom);
          }
        }
      }
    });

    test("matches the CV shell instead of approximating it", async ({ page }) => {
      await page.setViewportSize({ width: 1440, height: 900 });

      await page.goto(`/${lang}/cv/`);
      await page.evaluate(() => document.fonts.ready);
      const reference = await page.evaluate(() => {
        const rail = document.querySelector(".cv__sidebar") as HTMLElement;
        const title = document.querySelector(".cv-experience__section-title") as HTMLElement;
        const secondaryTitle = document.querySelector(".cv__work .cv-entry-list__title") as HTMLElement;
        const aboutTitle = document.querySelector(".cv__about-section .cv__section-title") as HTMLElement;
        return {
          rail: rail.offsetWidth,
          titleSize: getComputedStyle(title).fontSize,
          secondaryTitleSize: getComputedStyle(secondaryTitle).fontSize,
          aboutTitleSize: getComputedStyle(aboutTitle).fontSize,
          shortcuts: [...document.querySelectorAll(".editor-statusline__shortcut-dialog kbd")].map((key) =>
            key.textContent?.trim(),
          ),
          tabs: document.querySelectorAll(".editor-toolbar__tabs a").length,
        };
      });
      expect(reference.shortcuts.length).toBeGreaterThanOrEqual(5);
      expect(reference.tabs).toBeGreaterThanOrEqual(2);

      await page.goto(HOME[lang]);
      await page.evaluate(() => document.fonts.ready);
      const shell = await page.evaluate(() => {
        const rail = document.querySelector("[data-shell-rail]") as HTMLElement;
        const explorer = document.querySelector('nav[aria-label*="xplor" i]') as HTMLElement;
        const titles = [...document.querySelectorAll("main .buffer-doc--summary h2")] as HTMLElement[];
        const tabs = document.querySelector('nav[aria-label*="fer" i]');
        return {
          rail: rail.offsetWidth,
          explorer: explorer.offsetWidth,
          row: Math.round(
            (document.querySelector("[data-shell-rail] .editor-explorer__file") as HTMLElement).getBoundingClientRect()
              .height,
          ),
          headings: [...document.querySelectorAll("main .buffer-doc--summary h2")].map((heading) => {
            const style = getComputedStyle(heading);
            const marker = heading.querySelector(":scope > span[aria-hidden='true']")?.textContent?.trim();
            return {
              marked: marker === "##",
              spaced: /^##\s\S/.test((heading.textContent ?? "").trim()),
              padding: style.paddingBottom,
              border: style.borderBottomWidth,
            };
          }),
          legacyFrames: [...document.querySelectorAll("main *")].filter((element) => {
            const style = getComputedStyle(element);
            const hasLegacyBorder = parseFloat(style.borderTopWidth) >= 2;
            // The Button atom's ruled surface is the system, not a
            // legacy frame; code and figures carry their own ground.
            const hasLegacyBackground =
              style.backgroundColor !== "rgba(0, 0, 0, 0)" &&
              element.closest("figure, pre, code, .button, [data-editor-cursor]") === null;
            return hasLegacyBorder || hasLegacyBackground;
          }).length,
          titleSizes: titles.map((title) => getComputedStyle(title).fontSize),
          aboutTitleSize: getComputedStyle(
            document.querySelector("main .buffer-doc > .buffer-doc__section:last-child > h2")!,
          ).fontSize,
          shortcuts: [...document.querySelectorAll(".editor-statusline__shortcut-dialog kbd")].map((key) =>
            key.textContent?.trim(),
          ),
          tabs: tabs ? tabs.querySelectorAll("a").length : 0,
          currentTabs: tabs ? tabs.querySelectorAll("a[aria-current]").length : 0,
        };
      });

      expect(shell.rail, "explorer rail width").toBe(reference.rail);
      expect(shell.headings, "all eight section headings are checked").toHaveLength(8);
      expect(shell.titleSizes).toHaveLength(8);
      for (const size of shell.titleSizes)
        expect(size, "every section title shares one size").toBe(reference.titleSize);
      expect(reference.secondaryTitleSize, "CV entry sections share the experience title size").toBe(
        reference.titleSize,
      );
      expect(shell.aboutTitleSize, "About heading matches CV About").toBe(reference.aboutTitleSize);
      expect(shell.shortcuts, "Help entries match the CV without the removed gb shortcut").toEqual(reference.shortcuts);
      expect(shell.tabs, "buffer tabs").toBeGreaterThanOrEqual(reference.tabs);
      expect(shell.currentTabs, "one active tab").toBe(1);
      expect(shell.row, "explorer row height").toBe(24);
      for (const heading of shell.headings) {
        expect(heading.marked, "decorative marker is present").toBe(true);
        expect(heading.spaced, "marker separated from the title").toBe(true);
        expect(heading.padding, "no invented padding under the title").toBe("0px");
        expect(heading.border, "no invented rule under the title").toBe("0px");
      }
      expect(shell.legacyFrames, "legacy frames inside the buffer").toBe(0);
    });

    test("reads as the CV: masthead, Markdown levels, highlighted first entries and two-column appendix", async ({
      page,
    }) => {
      await page.setViewportSize({ width: 1440, height: 900 });

      const masthead = await page.evaluate(() => {
        const heading = document.querySelector("main h1");
        const subtitle = document.querySelector("main .buffer-doc--summary header > p");
        return { name: heading?.textContent?.trim() ?? "", subtitle: subtitle?.textContent?.trim() ?? "" };
      });
      expect(masthead.name).toBe("Francisco Javier Palacios Pérez");
      expect(masthead.subtitle).toMatch(/^(# |Desarrollador|Software Developer)/);

      const levels = await page.evaluate(() => ({
        posts: [...document.querySelectorAll("main .buffer-doc--summary h3")].map(
          (heading) => heading.textContent?.trim() ?? "",
        ),
        sections: [...document.querySelectorAll("main .buffer-doc--summary h2")].filter((heading) =>
          /^##\s\S/.test((heading.textContent ?? "").trim()),
        ).length,
      }));
      expect(levels.posts.length, "post titles remain level-three headings").toBeGreaterThanOrEqual(3);
      expect(
        levels.posts.every((title) => !title.includes("###")),
        "post headings omit literal markers",
      ).toBe(true);
      expect(levels.sections).toBeGreaterThanOrEqual(3);

      const documentLayout = await page.evaluate(() => {
        const doc = document.querySelector(".buffer-doc")!.getBoundingClientRect();
        const sections = [...document.querySelectorAll(".buffer-doc--summary > .buffer-doc__section")];
        const timelines = [...document.querySelectorAll("main .buffer-doc--summary ol.entry-list")];
        const highlights = [...document.querySelectorAll(".buffer-doc--summary .entry-row--current")].map((entry) => {
          const timeline = entry.closest("ol.entry-list")!;
          const timelineRect = timeline.getBoundingClientRect();
          const border = parseFloat(getComputedStyle(timeline).borderInlineStartWidth);
          const row = entry.getBoundingClientRect();
          return {
            firstOfList: entry.previousElementSibling === null,
            nested: entry.classList.contains("entry-row--nested"),
            left: row.left,
            expectedLeft: timelineRect.left + border,
            right: row.right,
            timelineRight: timelineRect.right,
            border,
          };
        });
        const activityRows = [...document.querySelectorAll(".buffer-doc__section ol.entry-list > li")];
        const experienceRows = [
          ...document.querySelectorAll(".buffer-doc--summary .cv-experience__section-title + .entry-list > li"),
        ];
        const title = sections[0].querySelector("h3")!.getBoundingClientRect();
        const date = sections[0].querySelector("time")!.getBoundingClientRect();
        const appendix = [
          ...document.querySelectorAll(
            "main .buffer-doc--summary .buffer-doc__columns:not(.buffer-doc__columns--work) > section",
          ),
        ].map((section) => section.getBoundingClientRect().toJSON());
        return {
          doc: doc.toJSON(),
          highlights,
          timelines: timelines.map((list) => ({
            rows: list.querySelectorAll(":scope > li").length,
            numbers: [...list.querySelectorAll(":scope > li .entry-row__number")].map((number) =>
              number.textContent?.trim(),
            ),
            ordered: list.tagName === "OL",
          })),
          activityRows: activityRows.map((row) => ({
            headingTag: row.querySelector("h3")?.tagName,
            title: row.querySelector("h3")?.textContent?.trim(),
            linkText: row.querySelector("h3 a")?.textContent?.trim(),
            link: row.querySelector("h3 a")?.getAttribute("href"),
            date: row.querySelector("time")?.textContent?.trim(),
            datetime: row.querySelector("time")?.getAttribute("datetime"),
            description: row.querySelector(".entry-row__desc")?.textContent?.trim(),
          })),
          activityGeometry: activityRows.map((row) => {
            const textRect = (element: Element | null): DOMRect => {
              const range = document.createRange();
              range.selectNodeContents(element!);
              return range.getClientRects()[0];
            };
            const rowRect = row.getBoundingClientRect();
            const number = textRect(row.querySelector(".entry-row__number"));
            const title = textRect(row.querySelector("h3 a"));
            const date = textRect(row.querySelector("time"));
            const excerpt = textRect(row.querySelector(".entry-row__desc"));
            const header = row.querySelector(".entry-row__header")!.getBoundingClientRect();
            const style = getComputedStyle(row);
            return {
              rowLeft: rowRect.left,
              rowRight: rowRect.right,
              rowWidth: rowRect.width,
              padding: [style.paddingTop, style.paddingRight, style.paddingBottom, style.paddingLeft],
              numberLeft: number.left,
              numberBottom: number.bottom,
              titleLeft: title.left,
              titleBottom: title.bottom,
              dateRight: date.right,
              excerptLeft: excerpt.left,
              excerptGap: excerpt.top - header.bottom,
            };
          }),
          more: (() => {
            const link = document.querySelector(".buffer-doc__more a");
            return { text: link?.textContent?.trim(), href: link?.getAttribute("href") };
          })(),
          about: (() => {
            const section = document.querySelector(".buffer-doc--summary > .buffer-doc__section:last-child");
            const prose = section?.querySelector(".buffer-text");
            const decoration = document.querySelector(".editor-shell__buffer > .buffer-eof");
            return {
              sectionFound: section !== null,
              proseFound: prose !== null,
              original: prose?.textContent?.replace(/\s+/g, " ").trim(),
              tildes: [...(decoration?.querySelectorAll("span") ?? [])].map((line) => line.textContent),
              tildesDecorative: decoration?.getAttribute("aria-hidden") === "true",
              tildesIgnored: decoration?.hasAttribute("data-pagefind-ignore") === true,
            };
          })(),
          experienceRows: experienceRows.map((row) => ({
            heading: row.querySelector("h3")?.textContent?.trim(),
            date: row.querySelector(".entry-row__dates")?.textContent?.trim(),
            role: row.querySelector(":scope > .entry-row__content > .entry-row__meta")?.textContent?.trim(),
            location: row
              .querySelector(":scope > .entry-row__content > .entry-row__header .entry-row__name-meta")
              ?.textContent?.trim(),
            description: row.querySelector(".entry-row__desc")?.textContent?.trim(),
            stack: row.querySelector(".entry-row__stack")?.textContent?.trim(),
          })),
          timelineEdges: timelines.map((timeline) => {
            const rect = timeline.getBoundingClientRect();
            return { left: rect.left, right: rect.right, width: rect.width };
          }),
          appendix,
          pairBoundary: (() => {
            const pair = document.querySelector<HTMLElement>(".buffer-doc__columns--work")!;
            const previous = pair.previousElementSibling as HTMLElement;
            const style = getComputedStyle(pair);
            return {
              border: style.borderBlockStartWidth,
              margin: style.marginBlockStart,
              padding: style.paddingBlockStart,
              gap: pair.getBoundingClientRect().top - previous.getBoundingClientRect().bottom,
            };
          })(),
          dateBesideTitle: date.top < title.bottom && date.bottom > title.top && date.left > title.right - 1,
          dividers: sections.map((section) => getComputedStyle(section).borderBlockStartWidth),
          sectionBodyGaps: [...document.querySelectorAll(".buffer-doc--summary .buffer-doc__section-body")].map(
            (body) => getComputedStyle(body).rowGap,
          ),
        };
      });
      expect(documentLayout.dateBesideTitle, "wide post rows put the date beside the headline").toBe(true);
      expect(documentLayout.timelines.length, "every entry section is one ordered list").toBe(7);
      expect(documentLayout.timelines.every((timeline) => timeline.ordered && timeline.rows > 0)).toBe(true);
      for (const timeline of documentLayout.timelines) {
        expect(timeline.numbers).toEqual(timeline.numbers.map((_, index) => String(index + 1).padStart(2, "0")));
      }
      expect(documentLayout.activityRows.length).toBeGreaterThanOrEqual(3);
      expect(documentLayout.activityRows.length, "the activity list keeps the newest four entries").toBeLessThanOrEqual(
        4,
      );
      expect(
        documentLayout.activityRows.every(
          (row) => row.link && row.title && row.date && row.datetime && row.description,
        ),
      ).toBe(true);
      for (const row of documentLayout.activityRows) {
        expect(row.headingTag).toBe("H3");
        expect(row.title).toBe(row.linkText);
        expect(row.link).toMatch(new RegExp(`^/${lang}/`));
        expect(row.link).toMatch(
          lang === "es" ? /^\/es\/(publicaciones|libros|tutoriales)\// : /^\/en\/(posts|books|tutorials)\//,
        );
        const date = new Date(`${row.datetime}T00:00:00Z`);
        const expected = new Intl.DateTimeFormat(lang === "es" ? "es-ES" : "en-US", {
          day: "numeric",
          month: "short",
          year: "numeric",
          timeZone: "UTC",
        }).format(date);
        expect(row.date).toBe(expected);
        expect(row.datetime).toMatch(/^\d{4}-\d{2}-\d{2}$/);
        expect(row.title).not.toContain("###");
      }
      // Every activity row shares one number column, one title/excerpt
      // column and one date edge; the number sits on the title baseline
      // instead of floating at the top of the 44px title target.
      const geometry = documentLayout.activityGeometry;
      expect(geometry.length).toBeGreaterThanOrEqual(3);
      for (const row of geometry) {
        expect(row.numberLeft).toBe(geometry[0].numberLeft);
        expect(row.titleLeft).toBe(geometry[0].titleLeft);
        expect(row.excerptLeft).toBe(row.titleLeft);
        expect(row.dateRight).toBe(geometry[0].dateRight);
        expect(row.rowWidth).toBe(geometry[0].rowWidth);
        expect(row.numberLeft - row.rowLeft).toBe(14);
        expect(row.rowRight - row.dateRight).toBe(14);
        expect(Math.abs(row.numberBottom - row.titleBottom)).toBeLessThanOrEqual(1);
        expect(row.padding).toEqual(["14px", "14px", "14px", "14px"]);
        expect(row.excerptGap).toBeGreaterThanOrEqual(8);
        expect(row.excerptGap).toBeLessThan(10);
      }
      expect(documentLayout.more.text, "the activity section links to every post").toBe(
        lang === "es" ? "Ver todas las publicaciones" : "View all posts",
      );
      expect(documentLayout.more.href, "the link points at the localized posts index").toMatch(
        new RegExp(`^/${lang}/${lang === "es" ? "publicaciones" : "posts"}/?$`),
      );
      expect(documentLayout.about.sectionFound).toBe(true);
      expect(documentLayout.about.proseFound).toBe(true);
      expect(documentLayout.about.tildes).toEqual([
        "<!-- vim: set filetype=markdown commentstring=<!--\\ %s\\ --\\> expandtab shiftwidth=2 readonly: -->",
        "~",
        "~",
        "~",
      ]);
      expect(documentLayout.about.tildesDecorative).toBe(true);
      expect(documentLayout.about.tildesIgnored).toBe(true);
      expect(documentLayout.about.original).toContain(lang === "es" ? "¡Hola!" : "Hi!");
      const cvAbout = await page.evaluate(async (locale) => {
        const response = await fetch(`/${locale}/cv/`);
        const document = new DOMParser().parseFromString(await response.text(), "text/html");
        return document.querySelector(".cv__about")?.textContent?.replace(/\s+/g, " ").trim();
      }, lang);
      expect(documentLayout.about.original).toBe(cvAbout);
      expect(documentLayout.experienceRows).toHaveLength(4);
      expect(documentLayout.experienceRows.every((row) => row.heading && row.date && row.description)).toBe(true);
      const ust = documentLayout.experienceRows.find((row) => row.heading?.includes("UST España & LATAM"));
      expect(ust?.stack).toContain("Webpack");
      // The multi-role company carries its location beside its name;
      // flat jobs keep theirs on the role line.
      expect(ust?.location).toContain(lang === "es" ? "Madrid (remoto)" : "Madrid (remote)");
      expect(ust?.role).toBeUndefined();
      const glue = documentLayout.experienceRows.find((row) => row.heading?.includes("Glue Digital"));
      expect(glue?.role).toContain(lang === "es" ? "Vigo (remoto)" : "Vigo (remote)");
      const jepsi = documentLayout.experienceRows.find((row) => row.heading?.includes("Jepsi"));
      expect(jepsi).toBeUndefined();
      const fullWidth = documentLayout.timelineEdges.filter((edge) => edge.width === documentLayout.doc.width);
      expect(fullWidth, "publications, experience and education span the buffer").toHaveLength(3);
      for (const edge of fullWidth) {
        expect(edge.left).toBe(documentLayout.doc.left);
        expect(edge.right).toBe(documentLayout.doc.right);
      }
      const columns = documentLayout.timelineEdges.filter((edge) => edge.width !== documentLayout.doc.width);
      expect(columns, "projects, freelance, volunteering and talks pair in columns").toHaveLength(4);
      for (const column of columns) expect(column.width).toBe(columns[0].width);
      expect(documentLayout.highlights).toHaveLength(2);
      for (const highlight of documentLayout.highlights) {
        expect(highlight.firstOfList).toBe(true);
        if (highlight.nested) {
          // The current role hangs from the guide inside its company
          // row, inset by the company padding on the right.
          expect(highlight.left).toBeGreaterThan(highlight.expectedLeft);
          expect(highlight.timelineRight - highlight.right).toBe(14);
        } else {
          expect(highlight.left).toBe(highlight.expectedLeft);
          expect(highlight.right).toBe(highlight.timelineRight);
        }
      }
      expect(documentLayout.dividers[0]).toBe("0px");
      expect(documentLayout.dividers.slice(1).every((width) => width === "1px")).toBe(true);
      expect(documentLayout.sectionBodyGaps.length).toBe(2);
      expect(documentLayout.sectionBodyGaps.every((gap) => gap === "8px")).toBe(true);
      expect(documentLayout.pairBoundary).toEqual({ border: "1px", margin: "40px", padding: "20px", gap: 40 });
      expect(documentLayout.appendix).toHaveLength(2);
      const [volunteering, talks] = documentLayout.appendix;
      expect(volunteering.top).toBe(talks.top);
      expect(volunteering.width).toBeCloseTo(talks.width, 0);
      expect(volunteering.left).toBe(documentLayout.doc.left);
      expect(talks.right).toBe(documentLayout.doc.right);

      await page.setViewportSize({ width: 320, height: 740 });
      await expect(page.locator(".editor-shell__buffer > .buffer-eof")).toBeVisible();
      const mobileAppendix = await page
        .locator(".buffer-doc__columns:not(.buffer-doc__columns--work) > section")
        .evaluateAll((sections) => sections.map((section) => section.getBoundingClientRect().toJSON()));
      expect(mobileAppendix[1].top).toBeGreaterThan(mobileAppendix[0].bottom);
      expect(mobileAppendix[1].left).toBe(mobileAppendix[0].left);
    });

    test("highlights only the latest publication and the current job, on home and CV", async ({ page }) => {
      const firstRowStates = (scope: string) =>
        page.evaluate(
          (root) =>
            [...document.querySelectorAll(root + " section")].flatMap((section) => {
              const heading = section
                .querySelector(":scope h2")
                ?.textContent?.replace(/^##\s*/, "")
                .trim();
              const first = section.querySelector(":scope ol.entry-list > .entry-row");
              // The current mark may sit on a role nested inside the
              // first row; the company container itself stays plain.
              const currents = section.querySelectorAll(".entry-row--current");
              return heading && first
                ? [
                    {
                      heading,
                      current: currents.length > 0,
                      currentCount: currents.length,
                      firstCurrent: first.classList.contains("entry-row--current"),
                    },
                  ]
                : [];
            }),
          scope,
        );
      const listClosingRules = () =>
        page.evaluate(() =>
          [...document.querySelectorAll("ol.entry-list")].map((list) => getComputedStyle(list).borderBottomWidth),
        );
      await page.goto(HOME[lang]);
      expect(await listClosingRules(), "home entry lists carry no closing rule").toEqual(Array(8).fill("0px"));
      const home = await firstRowStates(".buffer-doc--summary");
      expect(home.filter((section) => section.current)).toHaveLength(2);
      expect(home[0].current, "latest publication is highlighted").toBe(true);
      expect(home[1].current, "current role is highlighted").toBe(true);
      expect(home[1].currentCount, "only the current role carries the mark").toBe(1);
      expect(home[1].firstCurrent, "the company container stays plain").toBe(false);
      for (const section of home.slice(2)) {
        expect(section.current, `${section.heading} first row stays plain`).toBe(false);
      }
      await page.goto(`/${lang}/cv/`);
      expect(
        (await listClosingRules()).every((width) => width === "0px"),
        "CV entry lists carry no closing rule",
      ).toBe(true);
      const cv = await firstRowStates(".cv__buffer-summary, .cv__sidebar");
      expect(cv.filter((section) => section.current)).toHaveLength(1);
      expect(cv[0].current, "CV current role is highlighted").toBe(true);
      expect(cv[0].currentCount, "only the current role carries the mark").toBe(1);
      expect(cv[0].firstCurrent, "the company container stays plain").toBe(false);
      for (const section of cv.slice(1)) {
        expect(section.current, `CV ${section.heading} first row stays plain`).toBe(false);
      }
    });

    test("pairs sections in CV order with the same desktop gap and mobile stacking", async ({ page }) => {
      await page.setViewportSize({ width: 1440, height: 900 });
      const labels =
        lang === "es"
          ? {
              projects: "Proyectos personales",
              freelance: "Trabajo freelance",
              volunteering: "Voluntariado",
              talks: "Charlas y talleres",
              headings: [
                "Últimas publicaciones del blog",
                "Experiencia profesional",
                "Proyectos personales",
                "Trabajo freelance",
                "Formación",
                "Voluntariado",
                "Charlas y talleres",
                "Sobre mí",
              ],
            }
          : {
              projects: "Side Projects",
              freelance: "Freelance Work",
              volunteering: "Volunteering",
              talks: "Talks & Workshops",
              headings: [
                "Latest Blog Posts",
                "Professional Experience",
                "Side Projects",
                "Freelance Work",
                "Education",
                "Volunteering",
                "Talks & Workshops",
                "About me",
              ],
            };
      const headings = await page
        .locator(
          "main .buffer-doc--summary > section > h2, main .buffer-doc--summary > .buffer-doc__columns > section > h2, main #home-experience-summary > h2",
        )
        .allTextContents();
      expect(headings.map((heading) => heading.replace(/^##\s*/, "").trim())).toEqual(labels.headings);

      for (const [first, second] of [
        [labels.projects, labels.freelance],
        [labels.volunteering, labels.talks],
      ]) {
        const firstHeading = page.getByRole("heading", { name: first, exact: true });
        const pair = page.locator(".buffer-doc__columns").filter({ has: firstHeading });
        await expect(pair.locator(":scope > section")).toHaveCount(2);
        await expect(pair.getByRole("heading", { name: first, exact: true })).toBeVisible();
        await expect(pair.getByRole("heading", { name: second, exact: true })).toBeVisible();
        const geometry = await pair.evaluate((element) => {
          const sections = [...element.querySelectorAll(":scope > section")];
          return {
            first: sections[0].getBoundingClientRect().toJSON(),
            second: sections[1].getBoundingClientRect().toJSON(),
            columnGap: getComputedStyle(element).columnGap,
          };
        });
        expect(geometry.first.top).toBe(geometry.second.top);
        expect(geometry.first.left).toBeLessThan(geometry.second.left);
        expect(geometry.columnGap).toBe("32px");
      }

      await page.setViewportSize({ width: 320, height: 740 });
      for (const pair of await page.locator(".buffer-doc--summary .buffer-doc__columns").all()) {
        const columns = await pair
          .locator(":scope > section")
          .evaluateAll((items) => items.map((item) => item.getBoundingClientRect().toJSON()));
        expect(columns[1].top).toBeGreaterThan(columns[0].bottom);
        expect(columns[1].left).toBe(columns[0].left);
      }

      await page.setViewportSize({ width: 768, height: 1024 });
      for (const pair of await page.locator(".buffer-doc--summary .buffer-doc__columns").all()) {
        const geometry = await pair.evaluate((element) => {
          const columns = [...element.querySelectorAll(":scope > section")].map((item) =>
            item.getBoundingClientRect().toJSON(),
          );
          return { columns, gap: getComputedStyle(element).columnGap };
        });
        expect(geometry.columns[0].top).toBe(geometry.columns[1].top);
        expect(geometry.columns[0].left).toBeLessThan(geometry.columns[1].left);
        expect(geometry.gap).toBe("32px");
      }
    });

    test("matches CV company and project link colours and hover/focus affordances", async ({ page }) => {
      const linkStates = async (url: string, selector: string) => {
        await page.goto(url);
        const link = page.locator(selector).first();
        const style = () =>
          link.evaluate((element) => {
            const computed = getComputedStyle(element);
            return { color: computed.color, decoration: computed.textDecorationLine };
          });
        const idle = await style();
        await link.hover();
        const hover = await style();
        await page.mouse.move(0, 0);
        await link.focus();
        const focus = await style();
        return { idle, hover, focus };
      };

      for (const [cvSelector, homeSelector] of [
        [".cv-experience .entry-row__name-link", ".cv-experience .entry-row__name-link"],
        [
          "#cv-projects-title + .entry-list .entry-row__name-link",
          "#home-projects-title + .entry-list .entry-row__name-link",
        ],
        [
          "#cv-edu-title + .entry-list .entry-row__name-link",
          "#home-education-title + .entry-list .entry-row__name-link",
        ],
      ]) {
        const cv = await linkStates(`/${lang}/cv/`, cvSelector);
        const home = await linkStates(HOME[lang], homeSelector);
        expect(home).toEqual(cv);
        expect(home.idle.decoration).toBe("underline");
        expect(home.hover.decoration).toBe("underline");
        expect(home.hover.color).not.toBe(home.idle.color);
        expect(home.focus).toEqual(home.hover);
      }
    });

    test("uses the CV's inset gold focus ring on both desktop panes", async ({ page }) => {
      await page.setViewportSize({ width: 1440, height: 900 });
      const focusRing = async (url: string, paneSelector: string, linkSelector?: string) => {
        await page.goto(url);
        const pane = page.locator(paneSelector);
        if (linkSelector) await pane.locator(linkSelector).first().focus();
        else await pane.focus();
        return pane.evaluate((element) => {
          const style = getComputedStyle(element);
          return {
            color: style.outlineColor,
            style: style.outlineStyle,
            width: style.outlineWidth,
            offset: style.outlineOffset,
          };
        });
      };
      const cvBuffer = await focusRing(`/${lang}/cv/`, ".cv__buffer", "a");
      const cvRail = await focusRing(`/${lang}/cv/`, ".cv__sidebar");
      expect(cvBuffer).toEqual({ color: "rgba(239, 187, 53, 0.65)", style: "solid", width: "2px", offset: "-2px" });
      expect(cvRail).toEqual(cvBuffer);

      const homeBuffer = await focusRing(HOME[lang], ".editor-shell__buffer", "a");
      const homeRail = await focusRing(HOME[lang], ".editor-shell__rail", "a");
      expect(homeBuffer).toEqual(cvBuffer);
      expect(homeRail).toEqual(cvRail);
    });

    test("shows the root once in the explorer and uses the CV's compact contact rhythm on desktop", async ({
      page,
    }) => {
      await page.setViewportSize({ width: 1440, height: 900 });
      const rail = page.locator("[data-shell-rail]");
      const root = rail.locator(".editor-explorer__root");
      await expect(root).toHaveCount(1);
      await expect(root).toContainText("~/fjp.es");
      await expect(rail.getByRole("link", { name: "fjp.es", exact: true })).toHaveCount(0);
      const contactRhythm = async (selector: string): Promise<{ gap: string; font: string; line: string }> =>
        page.locator(selector).evaluate((contact) => {
          const { rowGap: gap, fontSize: font, lineHeight: line } = getComputedStyle(contact);
          return { gap, font, line };
        });
      // The list rhythm, not the title step above it: the rail title
      // keeps the section air, the contact lines stay compact.
      const homeContact = await contactRhythm(".editor-shell__rail .editor-contacts__list");
      await page.goto(`/${lang}/cv/`);
      expect(homeContact).toEqual(await contactRhythm(".cv__sidebar .cv__contact"));
    });

    test("uses the CV toolbar and statusline structure with home actions", async ({ page }) => {
      await page.setViewportSize({ width: 1440, height: 900 });
      const toolbar = page.locator("header[data-editor-toolbar]");
      const tabs = toolbar.getByRole("navigation");
      await expect(tabs).toHaveAccessibleName(lang === "es" ? "Búferes" : "Buffers");
      const rail = page.locator("[data-shell-rail]");
      expect((await tabs.boundingBox())?.x).toBe((await rail.boundingBox())?.width);
      await expect(toolbar).not.toContainText("fjp.es");
      await expect(toolbar.locator("#theme-toggle")).toBeVisible();
      await expect(toolbar.locator("#search-toggle")).toBeVisible();
      await expect(toolbar.getByRole("link", { name: /privacidad|privacy/i })).toHaveCount(0);
      const privacyRoute = lang === "es" ? "/es/privacidad" : "/en/privacy";
      await expect(rail.locator(`a[href="${privacyRoute}"]`)).toBeVisible();
      const status = page.locator("footer[data-editor-statusline]");
      await expect(status.locator(".editor-statusline__branch svg")).toHaveCount(1);
      await expect(status).toContainText("Markdown · UTF-8");
      expect(
        await status
          .locator(".editor-statusline__branch")
          .evaluate((branch) => getComputedStyle(branch).borderInlineStartWidth),
      ).toBe("0px");
    });

    test("reserves statusline geometry before shortcuts initialize", async ({ page }) => {
      await page.setViewportSize({ width: 1440, height: 900 });
      let releaseGate!: () => void;
      const gate = new Promise<void>((resolve) => {
        releaseGate = resolve;
      });
      await page.route("**/*", async (route) => {
        const request = route.request();
        if (request.resourceType() === "script" && new URL(request.url()).origin === new URL(page.url()).origin) {
          await gate;
        }
        await route.continue();
      });

      try {
        await page.goto(HOME[lang], { waitUntil: "commit" });
        const footer = page.locator("footer[data-editor-statusline]");
        const help = footer.locator("button.editor-statusline__shortcut-help");
        await expect(footer).toBeAttached();
        await expect(help).toBeAttached();
        await expect(help).toBeDisabled();
        await expect(help).toBeVisible();
        await page.evaluate(() => document.fonts.ready);
        const before = await page.evaluate(() => {
          const footer = document.querySelector("footer[data-editor-statusline]")!.getBoundingClientRect();
          const button = document
            .querySelector("footer[data-editor-statusline] .editor-statusline__shortcut-help")!
            .getBoundingClientRect();
          return {
            footer: { y: footer.y, height: footer.height },
            button: { width: button.width, height: button.height },
          };
        });
        releaseGate();
        await expect(help).toBeEnabled();
        const after = await page.evaluate(() => {
          const footer = document.querySelector("footer[data-editor-statusline]")!.getBoundingClientRect();
          const button = document
            .querySelector("footer[data-editor-statusline] .editor-statusline__shortcut-help")!
            .getBoundingClientRect();
          return {
            footer: { y: footer.y, height: footer.height },
            button: { width: button.width, height: button.height },
          };
        });
        expect(after.footer.y).toBe(before.footer.y);
        expect(after.footer.height).toBe(before.footer.height);
        expect(before.button.width).toBeGreaterThan(0);
        expect(before.button.height).toBeGreaterThanOrEqual(44);
        expect(after.button.width).toBe(before.button.width);
        expect(after.button.height).toBe(before.button.height);
      } finally {
        releaseGate();
        await page.unrouteAll({ behavior: "wait" });
      }
    });

    test("reserves CV statusline geometry before shortcuts initialize", async ({ page }) => {
      await page.setViewportSize({ width: 1440, height: 900 });
      let releaseGate!: () => void;
      const gate = new Promise<void>((resolve) => {
        releaseGate = resolve;
      });
      await page.route("**/*", async (route) => {
        const request = route.request();
        if (request.resourceType() === "script" && new URL(request.url()).origin === new URL(page.url()).origin) {
          await gate;
        }
        await route.continue();
      });

      try {
        await page.goto(`/${lang}/cv/`, { waitUntil: "commit" });
        const footer = page.locator("footer[data-editor-statusline], .editor-statusline").first();
        const help = footer.locator("button.editor-statusline__shortcut-help");
        await expect(footer).toBeAttached();
        await expect(help).toBeAttached();
        await expect(help).toBeDisabled();
        await expect(help).toBeVisible();
        await page.evaluate(() => document.fonts.ready);
        const before = await page.evaluate(() => {
          const footer = document.querySelector(".editor-statusline")!.getBoundingClientRect();
          const button = document
            .querySelector(".editor-statusline .editor-statusline__shortcut-help")!
            .getBoundingClientRect();
          return {
            footer: { y: footer.y, height: footer.height },
            button: { width: button.width, height: button.height },
          };
        });
        releaseGate();
        await expect(help).toBeEnabled();
        const after = await page.evaluate(() => {
          const footer = document.querySelector(".editor-statusline")!.getBoundingClientRect();
          const button = document
            .querySelector(".editor-statusline .editor-statusline__shortcut-help")!
            .getBoundingClientRect();
          return {
            footer: { y: footer.y, height: footer.height },
            button: { width: button.width, height: button.height },
          };
        });
        expect(after.footer.y).toBe(before.footer.y);
        expect(after.footer.height).toBe(before.footer.height);
        expect(before.button.width).toBeGreaterThan(0);
        expect(before.button.height).toBeGreaterThanOrEqual(44);
        expect(after.button.width).toBe(before.button.width);
        expect(after.button.height).toBe(before.button.height);
      } finally {
        releaseGate();
        await page.unrouteAll({ behavior: "wait" });
      }
    });

    test("keeps a terminal shortcut switch beside the help title and remembers it", async ({ page }) => {
      await page.setViewportSize({ width: 1440, height: 900 });
      const helpName = lang === "es" ? "?: Ayuda" : "?: Help";
      const dialogName = lang === "es" ? "Atajos de teclado" : "Keyboard shortcuts";
      const openHelp = async () => {
        await page.getByRole("button", { name: helpName, exact: true }).click();
        return page.getByRole("dialog", { name: dialogName });
      };
      let dialog = await openHelp();
      const toggle = dialog.locator(".editor-statusline__shortcuts");
      const title = dialog.getByRole("heading", { name: dialogName, exact: true });
      await expect(toggle).toHaveAttribute("aria-pressed", "true");
      await expect(toggle).toHaveAccessibleName(`${dialogName} [ ON ]`);
      const initialLayout = await Promise.all([title.boundingBox(), toggle.boundingBox()]);
      expect.soft(initialLayout[0]).not.toBeNull();
      expect.soft(initialLayout[1]).not.toBeNull();
      if (initialLayout[0] && initialLayout[1]) {
        expect
          .soft(
            Math.abs(
              initialLayout[0].y + initialLayout[0].height / 2 - initialLayout[1].y - initialLayout[1].height / 2,
            ),
          )
          .toBeLessThanOrEqual(2);
        expect.soft(initialLayout[1].x - (initialLayout[0].x + initialLayout[0].width)).toBeGreaterThanOrEqual(8);
        expect.soft(initialLayout[1].height).toBeGreaterThanOrEqual(44);
        expect.soft(initialLayout[1].width).toBeGreaterThanOrEqual(44);
      }
      expect.soft(await toggle.innerText()).toContain("[ ON ]");
      await expect(toggle).toHaveCSS("text-decoration-line", "none");
      await toggle.click();
      await expect(toggle).toHaveAttribute("aria-pressed", "false");
      await expect(toggle).toHaveAccessibleName(`${dialogName} [ OFF ]`);
      expect.soft(await toggle.innerText()).toContain("[ OFF ]");
      await expect(toggle).toHaveCSS("text-decoration-line", "none");
      await page.keyboard.press("Escape");
      await expect(dialog).toBeHidden();
      await page.keyboard.press("Shift+Slash");
      await expect(dialog).toBeHidden();

      dialog = await openHelp();
      const disabledToggle = dialog.locator(".editor-statusline__shortcuts");
      await expect(disabledToggle).toHaveAttribute("aria-pressed", "false");
      await page.keyboard.press("Escape");
      await page.reload();
      await expect(page.getByRole("button", { name: helpName, exact: true })).toBeVisible();
      dialog = await openHelp();
      await expect(dialog.locator(".editor-statusline__shortcuts")).toHaveAttribute("aria-pressed", "false");
      await page.keyboard.press("Escape");
      await page.goto(`/${lang === "es" ? "en" : "es"}/cv/`);
      const cvLang = lang === "es" ? "en" : "es";
      const cvHelp = page.getByRole("button", {
        name: cvLang === "es" ? "?: Ayuda" : "?: Help",
        exact: true,
      });
      await expect(cvHelp).toBeVisible();
      await cvHelp.click();
      const cvDialog = page.getByRole("dialog", {
        name: cvLang === "es" ? "Atajos de teclado" : "Keyboard shortcuts",
      });
      const cvToggle = cvDialog.locator(".editor-statusline__shortcuts");
      await expect(cvToggle).toHaveAttribute("aria-pressed", "false");
      await cvToggle.focus();
      await page.keyboard.press("Space");
      await expect(cvToggle).toHaveAttribute("aria-pressed", "true");
      await page.keyboard.press("Escape");
      await page.goto(HOME[cvLang]);
      await page.getByRole("button", { name: cvLang === "es" ? "?: Ayuda" : "?: Help", exact: true }).click();
      await expect(
        page
          .getByRole("dialog", { name: cvLang === "es" ? "Atajos de teclado" : "Keyboard shortcuts" })
          .locator(".editor-statusline__shortcuts"),
      ).toHaveAttribute("aria-pressed", "true");
      await page.keyboard.press("Escape");

      await page.setViewportSize({ width: 320, height: 800 });
      await page.getByRole("button", { name: cvLang === "es" ? "?: Ayuda" : "?: Help", exact: true }).click();
      const narrowDialog = page.getByRole("dialog", {
        name: cvLang === "es" ? "Atajos de teclado" : "Keyboard shortcuts",
      });
      const narrowGeometry = await narrowDialog.evaluate((element) => {
        const bounds = element.getBoundingClientRect();
        return { left: bounds.left, right: bounds.right, width: element.clientWidth, scrollWidth: element.scrollWidth };
      });
      expect(narrowGeometry.left).toBeGreaterThanOrEqual(0);
      expect(narrowGeometry.right).toBeLessThanOrEqual(320);
      expect(narrowGeometry.scrollWidth).toBe(narrowGeometry.width);
      const narrowTitle = narrowDialog.getByRole("heading", {
        name: cvLang === "es" ? "Atajos de teclado" : "Keyboard shortcuts",
      });
      const narrowToggle = narrowDialog.locator(".editor-statusline__shortcuts");
      await expect(narrowToggle).toBeVisible();
      const [titleBounds, toggleBounds] = await Promise.all([narrowTitle.boundingBox(), narrowToggle.boundingBox()]);
      expect(titleBounds).not.toBeNull();
      expect(toggleBounds).not.toBeNull();
      expect(
        Math.abs(titleBounds!.y + titleBounds!.height / 2 - toggleBounds!.y - toggleBounds!.height / 2),
      ).toBeLessThanOrEqual(2);
      expect(toggleBounds!.x - (titleBounds!.x + titleBounds!.width)).toBeGreaterThanOrEqual(8);
      expect(toggleBounds!.height).toBeGreaterThanOrEqual(44);
      await expect(narrowTitle).toHaveJSProperty(
        "scrollWidth",
        await narrowTitle.evaluate((element) => element.clientWidth),
      );
    });

    test("runs pane shortcuts and disables them with the help dialog toggle", async ({ page }) => {
      await page.setViewportSize({ width: 1440, height: 900 });
      const buffer = page.locator("main");
      const rail = page.locator("[data-shell-rail]");
      const help = page.getByRole("button", { name: lang === "es" ? "?: Ayuda" : "?: Help", exact: true });
      await help.click();
      const dialog = page.getByRole("dialog", { name: lang === "es" ? "Atajos de teclado" : "Keyboard shortcuts" });
      const toggle = dialog.locator(".editor-statusline__shortcuts");
      await expect(toggle).toHaveAttribute("aria-pressed", "true");
      await page.keyboard.press("Escape");
      await expect(dialog).toBeHidden();
      await expect(help).toBeFocused();

      await page.keyboard.press("h");
      await expect(rail).toBeFocused();
      await page.keyboard.press("l");
      await expect(buffer).toBeFocused();
      await page.keyboard.press("j");
      await expect.poll(() => buffer.evaluate((pane) => pane.scrollTop)).toBeGreaterThan(0);
      await page.keyboard.press("Shift+G");
      await expect
        .poll(() => buffer.evaluate((pane) => pane.scrollHeight - pane.clientHeight - pane.scrollTop))
        .toBeLessThanOrEqual(1);
      await page.keyboard.press("g");
      await page.keyboard.press("g");
      await expect.poll(() => buffer.evaluate((pane) => pane.scrollTop)).toBe(0);

      await help.click();
      await expect(dialog).toBeVisible();
      await expect(toggle).toHaveAttribute("aria-pressed", "true");
      await toggle.click();
      await expect(toggle).toHaveAttribute("aria-pressed", "false");
      await expect(dialog).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(dialog).toBeHidden();
      await expect(help).toBeFocused();
      await buffer.focus();
      const url = page.url();
      await page.keyboard.press("g");
      await page.keyboard.press("b");
      expect(page.url()).toBe(url);
      await page.keyboard.press("j");
      expect(await buffer.evaluate((pane) => pane.scrollTop)).toBe(0);
    });

    test("shows one padded help launcher and keeps the shortcut toggle inside the dialog", async ({ page }) => {
      await page.setViewportSize({ width: 1440, height: 900 });
      const status = page.getByRole("contentinfo", { name: STATUSLINE });
      const helpLabel = lang === "es" ? "?: Ayuda" : "?: Help";
      const dialogName = lang === "es" ? "Atajos de teclado" : "Keyboard shortcuts";
      const help = status.getByRole("button", { name: helpLabel, exact: true });
      const homeLanguageControl = page.getByRole("link", { name: new RegExp(`^${lang === "es" ? "EN" : "ES"} —`) });
      await expect(help).toHaveCount(1);
      await expect(homeLanguageControl).toBeVisible();
      await expect(status.locator(".editor-statusline__shortcuts")).toHaveCount(1);
      const padding = await help.evaluate((button) => {
        const style = getComputedStyle(button);
        return [parseFloat(style.paddingInlineStart), parseFloat(style.paddingInlineEnd)];
      });
      expect(padding[0]).toBeGreaterThanOrEqual(8);
      expect(padding[1]).toBeGreaterThanOrEqual(8);
      expect((await help.boundingBox())?.height).toBeGreaterThanOrEqual(44);

      await help.click();
      const dialog = page.getByRole("dialog", { name: dialogName });
      await expect(dialog).toBeVisible();
      const toggle = dialog.locator(".editor-statusline__shortcuts");
      await expect(toggle).toHaveCount(1);
      await expect(toggle).toHaveAttribute("aria-pressed", "true");
      const onBounds = await toggle.boundingBox();
      expect(onBounds).not.toBeNull();
      await toggle.click();
      await expect(toggle).toHaveAttribute("aria-pressed", "false");
      const offBounds = await toggle.boundingBox();
      expect(offBounds).not.toBeNull();
      expect(Math.abs(offBounds!.x - onBounds!.x)).toBeLessThanOrEqual(1);
      expect(Math.abs(offBounds!.width - onBounds!.width)).toBeLessThanOrEqual(1);
      await expect(dialog).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(dialog).toBeHidden();
      await page.keyboard.press("Shift+Slash");
      await expect(dialog).toBeHidden();
      await help.click();
      await expect(dialog).toBeVisible();
      await toggle.click();
      await expect(toggle).toHaveAttribute("aria-pressed", "true");
      await expect(dialog).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(dialog).toBeHidden();
      await expect(help).toBeFocused();
      await page.keyboard.press("Shift+Slash");
      await expect(dialog).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(dialog).toBeHidden();
      await expect(page.locator("main")).toBeFocused();
    });

    test("shortcut help opens from the statusline button and shifted question mark", async ({ page }) => {
      await page.setViewportSize({ width: 1440, height: 900 });
      const helpLabel = lang === "es" ? "?: Ayuda" : "?: Help";
      const dialogName = lang === "es" ? "Atajos de teclado" : "Keyboard shortcuts";
      const closeName = lang === "es" ? "Cerrar" : "Close";
      const help = page.getByRole("button", { name: helpLabel, exact: true });
      await expect(help).toBeVisible();
      await help.click();
      const dialog = page.getByRole("dialog", { name: dialogName });
      await expect(dialog).toBeVisible();
      const close = dialog.getByRole("button", { name: closeName });
      await close.focus();
      await page.keyboard.press("h");
      await expect(close).toBeFocused();
      await page.keyboard.press("l");
      await expect(close).toBeFocused();
      await expect(dialog).toContainText("h/l");
      await expect(dialog).toContainText("j/k");
      await expect(dialog).toContainText("G/gg");
      await expect(dialog.locator("kbd", { hasText: /^gb$/ })).toHaveCount(0);
      await expect(dialog).toContainText(lang === "es" ? "Espacio" : "Space");
      await expect(close).toBeVisible();
      await expect(dialog.locator("kbd").filter({ hasText: "Esc" })).toHaveText("Esc");
      await close.click();
      await expect(dialog).toBeHidden();
      await expect(help).toBeFocused();

      await page.keyboard.press("Shift+Slash");
      await expect(dialog).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(dialog).toBeHidden();
      await expect(page.locator("main")).toBeFocused();
    });

    test("opens and closes shortcut help by touch at 320px", async ({ browser }) => {
      const context = await browser.newContext({
        viewport: { width: 320, height: 800 },
        deviceScaleFactor: 1,
        hasTouch: true,
      });
      const page = await context.newPage();
      try {
        await page.goto(HOME[lang]);
        const help = page.getByRole("button", { name: lang === "es" ? "?: Ayuda" : "?: Help", exact: true });
        await expect(help).toBeVisible();
        const bounds = await help.boundingBox();
        expect(bounds?.width).toBeGreaterThanOrEqual(44);
        expect(bounds?.height).toBeGreaterThanOrEqual(44);
        expect(bounds!.x).toBeGreaterThanOrEqual(0);
        expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(320);
        await help.tap();
        const dialog = page.getByRole("dialog", { name: lang === "es" ? "Atajos de teclado" : "Keyboard shortcuts" });
        await expect(dialog).toBeVisible();
        const close = dialog.getByRole("button", { name: lang === "es" ? "Cerrar" : "Close" });
        await expect(close).toBeFocused();
        const toggle = dialog.locator(".editor-statusline__shortcuts");
        await expect(toggle).toBeVisible();
        await expect(toggle).toHaveAttribute("aria-pressed", "true");
        expect((await toggle.boundingBox())?.height).toBeGreaterThanOrEqual(44);
        await toggle.tap();
        await expect(toggle).toHaveAttribute("aria-pressed", "false");
        await expect(dialog).toBeVisible();
        await toggle.tap();
        await expect(toggle).toHaveAttribute("aria-pressed", "true");
        await close.focus();
        await expect(close).toBeFocused();
        const dialogLayout = await dialog.evaluate((element) => {
          const bounds = element.getBoundingClientRect();
          const rows = Array.from(element.querySelectorAll("li"), (row) => {
            const key = row.querySelector("kbd");
            const description = row.querySelector("span");
            const textRects = [key, description].flatMap((node) => {
              if (!node) return [];
              const range = document.createRange();
              range.selectNodeContents(node);
              return Array.from(range.getClientRects(), (rect) => ({
                left: rect.left,
                right: rect.right,
                top: rect.top,
                bottom: rect.bottom,
              }));
            });
            const keyBounds = key?.getBoundingClientRect();
            const descriptionBounds = description?.getBoundingClientRect();
            const rowBounds = row.getBoundingClientRect();
            return {
              keyText: key?.textContent?.trim() ?? "",
              descriptionText: description?.textContent?.trim() ?? "",
              row: { top: rowBounds.top, bottom: rowBounds.bottom },
              keyRight: keyBounds?.right ?? Number.POSITIVE_INFINITY,
              descriptionLeft: descriptionBounds?.left ?? Number.NEGATIVE_INFINITY,
              clipped: [key, description].some(
                (node) =>
                  node !== null && (node.scrollWidth > node.clientWidth || node.scrollHeight > node.clientHeight),
              ),
              textRects,
            };
          });
          return {
            bounds: { left: bounds.left, right: bounds.right, top: bounds.top, bottom: bounds.bottom },
            scrollWidth: element.scrollWidth,
            clientWidth: element.clientWidth,
            rows,
          };
        });
        expect(dialogLayout.scrollWidth).toBe(dialogLayout.clientWidth);
        expect(dialogLayout.rows.length).toBeGreaterThan(0);
        for (const row of dialogLayout.rows) {
          expect(row.keyText).not.toBe("");
          expect(row.descriptionText).not.toBe("");
          expect(row.clipped).toBe(false);
          expect(row.keyRight).toBeLessThanOrEqual(row.descriptionLeft);
          expect(row.row.top).toBeGreaterThanOrEqual(dialogLayout.bounds.top);
          expect(row.row.bottom).toBeLessThanOrEqual(dialogLayout.bounds.bottom);
          expect(row.textRects.length).toBeGreaterThan(0);
          for (const rect of row.textRects) {
            expect(rect.left).toBeGreaterThanOrEqual(dialogLayout.bounds.left);
            expect(rect.right).toBeLessThanOrEqual(dialogLayout.bounds.right);
            expect(rect.top).toBeGreaterThanOrEqual(dialogLayout.bounds.top);
            expect(rect.bottom).toBeLessThanOrEqual(dialogLayout.bounds.bottom);
          }
          for (const rect of row.textRects.filter((item) => item.left >= row.descriptionLeft)) {
            expect(rect.left).toBeGreaterThanOrEqual(row.keyRight);
          }
        }
        const workspace = page.locator(".editor-shell__workspace");
        const before = await workspace.evaluate((element) => element.scrollTop);
        await expect(close).toBeVisible();
        await expect(close).toBeFocused();
        await page.touchscreen.tap(10, 300);
        await page.mouse.move(10, 300);
        await page.mouse.wheel(0, 200);
        await expect(workspace).toHaveJSProperty("scrollTop", before);
        await expect(dialog).toBeVisible();
        await expect
          .poll(() =>
            dialog.evaluate((element) => {
              const active = document.activeElement;
              return active === element || (active instanceof Node && element.contains(active));
            }),
          )
          .toBe(true);
        await close.tap();
        await expect(dialog).toBeHidden();
        await expect(help).toBeFocused();
        await page.keyboard.press("Enter");
        await expect(dialog).toBeVisible();
        await page.keyboard.press("Escape");
        await expect(dialog).toBeHidden();
        await expect(help).toBeFocused();
      } finally {
        await context.close();
      }
    });

    test("keeps shortcut help out of search, text inputs and disabled shortcuts", async ({ page }) => {
      await page.setViewportSize({ width: 1440, height: 900 });
      const help = page.getByRole("button", { name: lang === "es" ? "?: Ayuda" : "?: Help", exact: true });
      await expect(help).toBeVisible();
      const dialog = page.getByRole("dialog", {
        name: lang === "es" ? "Atajos de teclado" : "Keyboard shortcuts",
      });
      await help.click();
      const toggle = dialog.locator(".editor-statusline__shortcuts");
      await toggle.click();
      await expect(toggle).toHaveAttribute("aria-pressed", "false");
      await page.keyboard.press("Escape");
      await page.keyboard.press("Shift+Slash");
      await expect(dialog).toBeHidden();
      await page.keyboard.press("j");
      await expect(page.locator("main")).toHaveJSProperty("scrollTop", 0);
      await help.click();
      await toggle.click();
      await expect(toggle).toHaveAttribute("aria-pressed", "true");
      await page.keyboard.press("Escape");
      await page.locator("#search-toggle").click();
      await page.keyboard.press("Shift+Slash");
      await expect(dialog).toBeHidden();
      await page.keyboard.press("Escape");

      await page.locator("#search-toggle").click();
      const searchInput = page.getByRole("combobox").first();
      await searchInput.focus();
      await page.keyboard.press("Shift+Slash");
      await expect(dialog).toBeHidden();
      await page.keyboard.press("Escape");
      await help.click();
      await expect(dialog).toBeVisible();
    });

    test("opens search from the toolbar and rebinds shortcuts once after a client navigation", async ({ page }) => {
      await page.setViewportSize({ width: 1440, height: 900 });
      const toolbar = page.locator("[data-editor-toolbar]");
      const modal = page.getByRole("dialog");
      await toolbar.locator("#search-toggle").click();
      await expect(modal).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(modal).toBeHidden();

      const beforeTheme = await page.locator("html").getAttribute("data-theme");
      await toolbar.locator("#theme-toggle").click();
      await expect(page.locator("html")).toHaveAttribute("data-theme", beforeTheme === "dark" ? "light" : "dark");

      await page.evaluate(() => Reflect.set(window, "__editorTransitionProbe", true));
      const posts = toolbar.getByRole("link", { name: lang === "es" ? "publicaciones.md" : "posts.md" });
      await Promise.all([page.waitForURL((url) => url.pathname !== HOME[lang]), posts.click()]);
      expect(await page.evaluate(() => Reflect.get(window, "__editorTransitionProbe"))).toBe(true);
      await page.goBack({ waitUntil: "commit" });
      await expect(page.locator(".buffer-doc--summary")).toBeVisible();
      const homeHelp = page.locator("[data-editor-statusline] .editor-statusline__shortcut-help");
      await expect(homeHelp).toBeEnabled();
      expect(await page.evaluate(() => Reflect.get(window, "__editorTransitionProbe"))).toBe(true);
      const buffer = page.locator("main");
      await buffer.focus();
      const scrollBefore = await buffer.evaluate((pane) => pane.scrollTop);
      await page.keyboard.press("j");
      await expect.poll(() => buffer.evaluate((pane) => pane.scrollTop)).toBe(scrollBefore + 64);
    });

    test("traverses explorer links with j and k and follows the focused link natively", async ({ page }) => {
      await page.setViewportSize({ width: 1440, height: 900 });
      const rail = page.locator("[data-shell-rail]");
      const links = rail.locator("nav[aria-label*='explor' i] a:visible");
      const hrefs = await links.evaluateAll((anchors) => anchors.map((anchor) => anchor.getAttribute("href")));
      expect(hrefs.length).toBeGreaterThanOrEqual(2);
      const aboutHref = lang === "es" ? "/es/acerca-de" : "/en/about";
      expect(hrefs[1]).toBe(aboutHref);
      const buffer = page.locator("main");
      const workspace = page.locator(".editor-shell__workspace");
      const before = await Promise.all([
        buffer.evaluate((pane) => pane.scrollTop),
        workspace.evaluate((pane) => pane.scrollTop),
      ]);

      await page.keyboard.press("h");
      await expect(rail).toBeFocused();
      await page.keyboard.press("j");
      await expect(links.nth(0)).toBeFocused();
      await page.keyboard.press("j");
      await expect(links.nth(1)).toBeFocused();
      await page.keyboard.press("k");
      await expect(links.nth(0)).toBeFocused();
      expect(await buffer.evaluate((pane) => pane.scrollTop)).toBe(before[0]);
      expect(await workspace.evaluate((pane) => pane.scrollTop)).toBe(before[1]);

      await page.keyboard.press("j");
      await expect(links.nth(1)).toBeFocused();
      const actualHref = await links.nth(1).getAttribute("href");
      await page.keyboard.press("Enter");
      await expect(page).toHaveURL((url) => url.pathname.replace(/\/$/, "") === actualHref?.replace(/\/$/, ""));
      await expect(
        page.getByRole("heading", { level: 1, name: lang === "es" ? "Sobre mí" : "About me" }),
      ).toBeAttached();
    });

    test("shows localized filenames while preserving natural explorer links and destinations", async ({ page }) => {
      const expected =
        lang === "es"
          ? [
              ["inicio.md", "Inicio", "/es"],
              ["sobre-mi.md", "Sobre mí", "/es/acerca-de"],
              ["publicaciones.md", "Publicaciones", "/es/publicaciones"],
              ["tutoriales.md", "Tutoriales", "/es/tutoriales"],
              ["libros.md", "Libros", "/es/libros"],
              ["rss.md", "RSS", "/es/feeds"],
            ]
          : [
              ["home.md", "Home", "/en"],
              ["about.md", "About me", "/en/about"],
              ["posts.md", "Posts", "/en/posts"],
              ["tutorials.md", "Tutorials", "/en/tutorials"],
              ["categories.md", "Categories", "/en/categories"],
              ["rss.md", "RSS", "/en/feeds"],
            ];
      for (const [filename, naturalName, href] of expected) {
        const link = page.locator(`.editor-shell__rail a[href="${href}"]`);
        await expect(link).toHaveText(naturalName);
        await expect(link).toHaveAttribute("aria-label", `${filename} ${naturalName}`);
        await expect(link).toHaveAccessibleName(`${filename} ${naturalName}`);
        expect(await link.evaluate((anchor) => getComputedStyle(anchor, "::after").content)).toBe(`"${filename}"`);
      }

      const feedsHref = `/${lang}/feeds`;
      const feedsLink = page.locator(`.editor-shell__rail a[href="${feedsHref}"]`);
      await expect(feedsLink).toHaveAttribute("href", feedsHref);
      await feedsLink.click();
      await expect(page).toHaveURL(new RegExp(`${feedsHref}/?$`));

      await page.goto(HOME[lang]);
      const aboutHref = lang === "es" ? "/es/acerca-de" : "/en/about";
      const aboutName = lang === "es" ? "Sobre mí" : "About me";
      await page.locator(`.editor-shell__rail a[href="${aboutHref}"]`).click();
      const normalizePath = (path: string): string => path.replace(/\/$/, "") || "/";
      await expect(page).toHaveURL((url) => normalizePath(url.pathname) === normalizePath(aboutHref));
      await expect(page.getByRole("heading", { level: 1, name: aboutName, exact: true })).toBeAttached();
      const aboutSection = lang === "es" ? "Quién soy" : "Who I am";
      await expect(page.getByRole("heading", { level: 2, name: aboutSection, exact: true })).toBeVisible();
    });

    test("keeps the original contact records while filtering visibility by media", async ({ page }) => {
      const expectedScreen = [
        "https://osm.org/go/b_qODpV--",
        "https://github.com/fjpalacios",
        "https://www.linkedin.com/in/fjpalacios/",
        "https://x.com/fjpalacios",
      ];
      const expectedPrint = [
        "https://osm.org/go/b_qODpV--",
        "mailto:javi@fjp.es",
        "tel:0034671995762",
        "https://fjp.es",
        "https://github.com/fjpalacios",
        "https://www.linkedin.com/in/fjpalacios/",
      ];
      const visibleHrefs = async (selector: string) =>
        page
          .locator(selector)
          .locator("a:visible")
          .evaluateAll((links) => links.map((link) => link.getAttribute("href")));
      const assertHome = async () => {
        await expect(page.locator(".editor-shell__rail .editor-contacts a")).toHaveCount(7);
        expect(await visibleHrefs(".editor-shell__rail .editor-contacts")).toEqual(expectedScreen);
        await page.emulateMedia({ media: "print" });
        expect(await visibleHrefs(".editor-shell__rail .editor-contacts")).toEqual(expectedPrint);
        await expect(
          page.locator('.editor-shell__rail .editor-contacts a[href="https://x.com/fjpalacios"]'),
        ).toBeHidden();
        await expect(page.getByRole("navigation", { name: EXPLORER })).toBeHidden();
        await expect(page.getByRole("contentinfo", { name: STATUSLINE })).toBeHidden();
        await page.emulateMedia({ media: "screen" });
      };
      await assertHome();
      await page.locator(".editor-toolbar__tab--experience").click();
      await assertHome();

      await page.goto(`/${lang}/cv/`);
      const cvScreen = await visibleHrefs(".cv__contact");
      expect(cvScreen).toEqual(expectedScreen);
      await page.emulateMedia({ media: "print" });
      expect(await visibleHrefs(".cv__contact")).toEqual(expectedPrint);
    });

    test("uses one content gap for equivalent section headings", async ({ page }) => {
      for (const width of [320, 1440]) {
        await page.setViewportSize({ width, height: 900 });
        await page.goto(HOME[lang]);
        await expect(page.locator("#home-experience-summary")).toBeVisible();
        const headings = page.locator(".buffer-doc--summary h2.heading:visible");
        await expect(headings).toHaveCount(8);
        await expect(page.locator("main h1:visible")).toHaveCount(1);
        const measurements = await headings.evaluateAll((elements) =>
          elements.map((heading) => {
            const next = heading.nextElementSibling;
            if (!next) return { label: heading.textContent?.trim() ?? "(unlabelled)", gap: null };
            const headingRect = heading.getBoundingClientRect();
            const nextRect = next.getBoundingClientRect();
            return {
              label: heading.textContent?.trim() ?? "(unlabelled)",
              tag: heading.tagName,
              hasVariant: heading.classList.contains("heading--section"),
              attached: heading.isConnected && next.isConnected,
              gap: nextRect.top - headingRect.bottom,
            };
          }),
        );
        expect(measurements, `all eight summary headings attached at ${width}px`).toHaveLength(8);
        for (const heading of measurements) {
          expect(heading.tag, `${heading.label}: remains H2`).toBe("H2");
          expect(heading.hasVariant, `${heading.label}: the one section heading variant`).toBe(true);
          expect(heading.attached, `${heading.label}: heading and next content are attached`).toBe(true);
          expect(heading.gap, `${heading.label} at ${width}px`).toBe(20);
        }
      }
    });

    test("matches the experience heading-to-timeline gap in both native home buffers and the CV", async ({ page }) => {
      for (const width of [320, 1440]) {
        await page.setViewportSize({ width, height: 900 });
        const measure = async (headingSelector: string) => {
          const heading = page.locator(headingSelector);
          await expect(heading).toBeVisible();
          const timeline = heading.locator("xpath=..").locator(".entry-list").first();
          await expect(heading).toBeVisible();
          await expect(timeline).toBeVisible();
          return heading.evaluate((element) => {
            const next = element.parentElement?.querySelector<HTMLElement>(".entry-list");
            return next ? next.getBoundingClientRect().top - element.getBoundingClientRect().bottom : null;
          });
        };
        await page.goto(HOME[lang]);
        await expect(page.locator("#home-experience-summary")).toBeVisible();
        const summaryGap = await measure("#home-experience-summary .cv-experience__section-title");
        await page.locator(".editor-toolbar__tab--experience").click();
        await expect(page.locator("#home-experience-buffer")).toBeVisible();
        const detailGap = await measure("#home-experience-buffer .cv-experience__section-title");
        await page.goto(`/${lang}/cv/`);
        const cvHeading = page.locator("#cv-exp-title");
        await expect(cvHeading).toBeVisible();
        const cvGap = await measure("#cv-exp-title");
        expect(summaryGap, `home summary at ${width}px`).toBe(20);
        expect(detailGap, `home experience at ${width}px`).toBe(20);
        expect(cvGap, `CV reference at ${width}px`).toBe(20);
        expect(summaryGap).toBe(cvGap);
        expect(detailGap).toBe(cvGap);
      }
    });

    test("gives every home and CV section title the same air around its rule", async ({ page }) => {
      const measure = () =>
        page.evaluate(() => {
          const visible = (el: Element | null): el is HTMLElement =>
            el instanceof HTMLElement && (el.offsetWidth > 0 || el.offsetHeight > 0);
          const prevBottomOf = (el: HTMLElement): number | null => {
            let prev = el.previousElementSibling;
            let bottom: number | null = null;
            while (prev) {
              if (visible(prev)) bottom = Math.max(bottom ?? 0, prev.getBoundingClientRect().bottom);
              if (bottom !== null && prev.getBoundingClientRect().bottom < bottom - 1) break;
              prev = prev.previousElementSibling;
            }
            return bottom;
          };
          const describe = (heading: HTMLElement) => {
            const rect = heading.getBoundingClientRect();
            const section = heading.closest("section");
            const candidates = [section, section?.parentElement, section?.parentElement?.parentElement].filter(visible);
            let boundary: HTMLElement | null = null;
            for (const el of candidates) {
              const top = el.getBoundingClientRect().top;
              if (getComputedStyle(el).borderTopWidth === "1px" && top <= rect.top + 1 && rect.top - top <= 80) {
                if (!boundary || top > boundary.getBoundingClientRect().top) boundary = el;
              }
            }
            let ruleY = boundary ? boundary.getBoundingClientRect().top : null;
            let prevBottom = boundary ? prevBottomOf(boundary) : section ? prevBottomOf(section) : null;
            if (!boundary || prevBottom === null) {
              const header = document.querySelector(".cv-header");
              const headerRect = header?.getBoundingClientRect();
              if (headerRect && headerRect.bottom <= rect.top + 1 && rect.top - headerRect.bottom < 80) {
                ruleY = headerRect.bottom;
                prevBottom = null;
              }
            }
            const next = heading.nextElementSibling;
            return {
              title: heading.textContent?.trim().replace(/\s+/g, " ") ?? "",
              prevToRule: ruleY !== null && prevBottom !== null ? ruleY - prevBottom : null,
              ruleToTitle: ruleY !== null ? rect.top - ruleY : null,
              titleToContent: next ? next.getBoundingClientRect().top - rect.bottom : null,
              boundary: boundary?.className ?? "masthead",
            };
          };
          const headings = [...document.querySelectorAll<HTMLElement>("h2")].filter(visible).map(describe);
          const rail = document.querySelector<HTMLElement>(".editor-contacts--rail .editor-contacts__title");
          return visible(rail) ? [...headings, describe(rail)] : headings;
        });
      for (const width of [1440, 320]) {
        await page.setViewportSize({ width, height: 900 });
        for (const path of [HOME[lang], `/${lang}/cv/`]) {
          await page.goto(path);
          await page.evaluate(() => document.fonts.ready);
          const sections = await measure();
          expect(sections.length, `${path} at ${width}px`).toBeGreaterThanOrEqual(8);
          for (const section of sections) {
            const label = `${section.title} on ${path} at ${width}px`;
            expect(section.titleToContent, `${label}: title to content`).toBe(20);
            expect(section.ruleToTitle, `${label}: rule to title`).not.toBeNull();
            // 20px of air below the rule; 21 measured from its top edge.
            expect([20, 21], `${label}: rule to title`).toContain(section.ruleToTitle);
            if (section.boundary === "cv__sidebar") {
              // The mobile sidebar opens under the pane divider itself,
              // so there is no previous block above its rule.
              expect(section.prevToRule, `${label}: pane divider`).toBe(0);
            } else if (section.prevToRule !== null) {
              expect(section.prevToRule, `${label}: previous block to rule`).toBe(40);
            }
          }
        }
      }
    });

    test("hides the right scrollbar without disabling scroll", async ({ page }) => {
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));

      const main = page.locator("main[data-editor-pane], main.editor-shell__buffer, main");
      const rail = page.locator("[data-shell-rail]");
      await expect(main).toBeVisible();
      const initial = await page.evaluate(() => {
        const pane = document.querySelector<HTMLElement>("main[data-editor-pane], main.editor-shell__buffer, main")!;
        const rail = document.querySelector<HTMLElement>("[data-shell-rail]")!;
        return {
          overflowY: getComputedStyle(pane).overflowY,
          scrollHeight: pane.scrollHeight,
          clientHeight: pane.clientHeight,
          scrollbarWidth: getComputedStyle(pane).scrollbarWidth,
          supportsWebkitScrollbar: CSS.supports("selector(::-webkit-scrollbar)"),
          webkitScrollbarDisplay: getComputedStyle(pane, "::-webkit-scrollbar").display,
          mainScrollTop: pane.scrollTop,
          railScrollTop: rail.scrollTop,
          windowScrollY: window.scrollY,
        };
      });
      expect(initial.overflowY).toBe("auto");
      expect(initial.scrollHeight).toBeGreaterThan(initial.clientHeight);
      expect(initial.scrollbarWidth).toBe("none");
      if (initial.supportsWebkitScrollbar) expect(initial.webkitScrollbarDisplay).toBe("none");

      const bounds = await main.boundingBox();
      expect(bounds).not.toBeNull();
      await page.mouse.move(bounds!.x + bounds!.width / 2, bounds!.y + bounds!.height / 2);
      await page.mouse.wheel(0, 500);
      await expect.poll(() => main.evaluate((pane) => pane.scrollTop)).toBeGreaterThan(initial.mainScrollTop);
      await expect.poll(() => rail.evaluate((pane) => pane.scrollTop)).toBe(initial.railScrollTop);
      expect(await page.evaluate(() => window.scrollY)).toBe(initial.windowScrollY);
    });

    test("keeps fixed chrome and one scrolling region at every width", async ({ page }) => {
      for (const viewport of VIEWPORTS) {
        await page.setViewportSize({ width: viewport.width, height: viewport.height });
        await page.evaluate(
          () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
        );

        const geometry = await page.evaluate(() => {
          const main = document.querySelector("main")!;
          const header = document.querySelector("header")!.getBoundingClientRect();
          const status = document.querySelector("footer.editor-statusline")!.getBoundingClientRect();
          return {
            pageWidth: document.documentElement.scrollWidth,
            pageScroll: window.scrollY,
            headerTop: header.top,
            statusBottom: status.bottom,
            bufferScrollable: main.scrollHeight > main.clientHeight + 1 && getComputedStyle(main).overflowY === "auto",
          };
        });

        expect(geometry.pageWidth, `${viewport.label} overflows horizontally`).toBe(viewport.width);
        expect(geometry.headerTop, `${viewport.label} header`).toBe(0);
        expect(Math.round(geometry.statusBottom), `${viewport.label} statusline`).toBe(viewport.height);

        if (viewport.width >= TWO_PANE_FROM) {
          expect(geometry.pageScroll, `${viewport.label} should not scroll the window`).toBe(0);
          expect(geometry.bufferScrollable, `${viewport.label} buffer should scroll on its own`).toBe(true);
        }
      }
    });
  });
}

test.describe("explorer rail width", () => {
  test("the tree line stays put across languages and desktop widths", async ({ page }) => {
    // The line is anchored to the rail padding, never to the longest
    // filename: names grow rightwards from it in both languages, and
    // the active row fills the same track instead of pushing it.
    const tutorials = {
      es: "/es/tutoriales/llamar-a-otros-servicios/",
      en: "/en/tutorials/calling-other-services/",
    } as const;
    for (const width of [992, 1100, 1280, 1440, 1920]) {
      await page.setViewportSize({ width, height: 900 });
      const buffers = [];
      for (const lang of ["es", "en"] as const) {
        await page.goto(tutorials[lang]);
        await page.evaluate(() => document.fonts.ready);
        const geometry = await page.evaluate(() => {
          const rect = (selector: string): DOMRect => document.querySelector(selector)!.getBoundingClientRect();
          const rail = rect(".editor-shell__rail");
          const pane = rect(".editor-toolbar__pane-label");
          const buffer = rect(".editor-shell__buffer");
          const explorer = rect(".editor-explorer--rail");
          const root = rect(".editor-explorer--rail .editor-explorer__root");
          const tree = rect(".editor-explorer--rail .editor-explorer__files");
          const first = rect(".editor-explorer--rail .editor-explorer__file");
          const active = rect('.editor-explorer--rail .editor-explorer__file[aria-current="page"]');
          const contacts = rect(".editor-shell__rail .editor-contacts");
          const frame = rect("[data-buffer-frame]");
          const frontmatter = rect(".editor-tutorial-reading__frontmatter");
          const prose = rect(".prose");
          const files = [...document.querySelectorAll(".editor-shell__rail .editor-explorer__file")];
          return {
            railWidth: rail.width,
            railRight: rail.right,
            paneRight: pane.right,
            bufferX: buffer.x,
            explorerX: explorer.x,
            explorerWidth: explorer.width,
            rootX: root.x,
            treeX: tree.x,
            treeRight: tree.right,
            firstX: first.x,
            firstRight: first.right,
            activeX: active.x,
            activeRight: active.right,
            contactsX: contacts.x,
            contactsWidth: contacts.width,
            frameX: frame.x,
            frameWidth: frame.width,
            frontmatterX: frontmatter.x,
            frontmatterWidth: frontmatter.width,
            proseX: prose.x,
            proseWidth: prose.width,
            overflowing: files.filter((file) => file.scrollWidth > file.clientWidth).length,
            pageWidth: document.documentElement.scrollWidth,
          };
        });
        buffers.push(geometry);
        expect(geometry.railWidth, `${lang} at ${width}`).toBe(248);
        expect(geometry.railRight).toBe(248);
        expect(geometry.paneRight).toBe(248);
        expect(geometry.bufferX).toBe(248);
        expect(geometry.explorerX, `${lang} explorer x at ${width}`).toBe(16);
        expect(geometry.explorerWidth, `${lang} explorer width at ${width}`).toBe(215);
        expect(geometry.rootX, `${lang} root x at ${width}`).toBe(16);
        expect(geometry.treeX, `${lang} tree line x at ${width}`).toBe(20);
        expect(geometry.treeRight, `${lang} tree right at ${width}`).toBe(231);
        expect(geometry.firstX, `${lang} first row x at ${width}`).toBe(21);
        expect(geometry.firstRight, `${lang} first row right at ${width}`).toBe(231);
        expect(geometry.activeX, `${lang} active row x at ${width}`).toBe(21);
        expect(geometry.activeRight, `${lang} active row right at ${width}`).toBe(231);
        expect(geometry.contactsX, `${lang} contacts x at ${width}`).toBe(16);
        expect(geometry.contactsWidth, `${lang} contacts width at ${width}`).toBe(215);
        expect(geometry.overflowing).toBe(0);
        expect(geometry.pageWidth).toBe(width);
      }
      const [es, en] = buffers;
      for (const key of ["frameX", "frameWidth", "frontmatterX", "frontmatterWidth", "proseX", "proseWidth"] as const)
        expect(en[key], `${key} matches across languages at ${width}`).toBe(es[key]);
    }
  });

  test("mobile explorer names fit without truncation", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 800 });
    for (const lang of ["es", "en"] as const) {
      await page.goto(`/${lang}/`);
      await page.evaluate(() => document.fonts.ready);
      await expect(page.locator(".editor-shell__rail")).toBeHidden();
      const mobileExplorer = page.locator("[data-editor-mobile-explorer]");
      await mobileExplorer.locator("summary").click();
      const overflowing = await mobileExplorer.evaluate(
        (explorer) =>
          [...explorer.querySelectorAll(".editor-explorer__file")].filter((file) => file.scrollWidth > file.clientWidth)
            .length,
      );
      expect(overflowing, lang).toBe(0);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(375);
    }
  });
});
