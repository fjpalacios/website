import { blockThirdParty, expect, test, type Page } from "./fixtures";

async function repeatShiftedKey(page: Page, key: "H" | "L"): Promise<void> {
  await page.keyboard.down("Shift");
  await page.keyboard.down(key);
  await page.keyboard.down(key);
  await page.keyboard.up(key);
  await page.keyboard.up("Shift");
}

const TABS = {
  es: ["inicio.md", "experiencia.md", "publicaciones.md", "tutoriales.md", "libros.md"],
  en: ["home.md", "experience.md", "posts.md", "tutorials.md"],
} as const;

for (const lang of ["es", "en"] as const) {
  test.describe(`${lang} visible editor tabs`, () => {
    test.beforeEach(async ({ page }) => {
      await page.goto(`/${lang}/`);
      await expect(page.locator(".editor-toolbar__tabs a")).toHaveCount(TABS[lang].length);
    });

    test("exposes the ordered localized home links and their real destinations", async ({ page }) => {
      const tabs = page.locator(".editor-toolbar__tabs a");
      const expectedHrefs =
        lang === "es"
          ? ["#home-summary-buffer", "#home-experience-buffer", "/es/publicaciones", "/es/tutoriales", "/es/libros"]
          : ["#home-summary-buffer", "#home-experience-buffer", "/en/posts", "/en/tutorials"];
      const names = await tabs.evaluateAll((links) =>
        links.map((link) => link.textContent?.trim().replace(/^\u25a0\s*/, "")),
      );
      expect(names).toEqual(TABS[lang]);
      for (const [index, href] of expectedHrefs.entries()) await expect(tabs.nth(index)).toHaveAttribute("href", href);
      if (lang === "en") await expect(tabs.filter({ hasText: "books.md" })).toHaveCount(0);
    });

    test("gb does not navigate on the web shell", async ({ page }) => {
      const url = page.url();
      await page.keyboard.press("g");
      await page.keyboard.press("b");
      await expect(page).toHaveURL(url);
    });

    test("cycles natively in visible order, wraps, and preserves browser history", async ({ page }) => {
      const tabs = page.locator(".editor-toolbar__tabs a");
      const expectHref = async (index: number): Promise<void> => {
        const href = new URL((await tabs.nth(index).getAttribute("href"))!, page.url());
        const expected = `${href.pathname.replace(/\/$/, "")}${href.hash}`;
        await expect
          .poll(() => {
            const actual = new URL(page.url());
            return `${actual.pathname.replace(/\/$/, "")}${actual.hash}`;
          })
          .toBe(expected);
        await expect
          .poll(() => page.locator(".editor-shell").getAttribute("data-editor-pathname"))
          .toBe(new URL(page.url()).pathname);
      };
      await page.keyboard.press("g");
      await page.keyboard.press("t");
      await expectHref(1);
      for (let i = 2; i < TABS[lang].length - 1; i++) {
        await page.keyboard.press("g");
        await page.keyboard.press("t");
        await expectHref(i);
      }
      await page.goBack();
      await expectHref(TABS[lang].length - 3);
      await page.goForward();
      await expectHref(TABS[lang].length - 2);
    });

    test("wraps backward and forward across the first and final visible tabs", async ({ page }) => {
      const expectInitializedShell = async (): Promise<void> => {
        await expect
          .poll(() => page.locator(".editor-shell").getAttribute("data-editor-pathname"))
          .toBe(new URL(page.url()).pathname);
      };
      const finalUrl = new URL(
        (await page.locator(".editor-toolbar__tabs a").last().getAttribute("href"))!,
        page.url(),
      );
      await page.keyboard.press("g");
      await page.keyboard.press("Shift+t");
      await expect
        .poll(() => new URL(page.url()).pathname.replace(/\/$/, ""))
        .toBe(finalUrl.pathname.replace(/\/$/, ""));
      await expect(page.locator(".editor-toolbar__tabs a").last()).toHaveAttribute("aria-current", "page");
      await expectInitializedShell();
      await page.keyboard.press("g");
      await page.keyboard.press("t");
      const firstUrl = new URL(
        (await page.locator(".editor-toolbar__tabs a").first().getAttribute("href"))!,
        page.url(),
      );
      await expect
        .poll(() => `${new URL(page.url()).pathname.replace(/\/$/, "")}${new URL(page.url()).hash}`)
        .toBe(`${firstUrl.pathname.replace(/\/$/, "")}${firstUrl.hash}`);
      await expectInitializedShell();
    });

    test("selects one-based visible positions including local experience and consumes invalid positions", async ({
      page,
    }) => {
      await page.keyboard.press("g");
      await page.keyboard.press("2");
      await expect(page).toHaveURL(/#home-experience-buffer$/);
      await page.goto(`/${lang}/`);
      await page.keyboard.press("g");
      await page.keyboard.press("3");
      const expected = new URL(await page.locator(".editor-toolbar__tabs a").nth(2).getAttribute("href")!, page.url());
      await expect
        .poll(() => new URL(page.url()).pathname.replace(/\/$/, ""))
        .toBe(expected.pathname.replace(/\/$/, ""));
      const url = page.url();
      for (const key of ["0", "7"]) {
        await page.keyboard.press("g");
        await page.keyboard.press(key);
        await expect(page).toHaveURL(url);
      }
    });

    test("selects visible tabs with g-prefix on a narrow viewport", async ({ page }) => {
      await page.setViewportSize({ width: 320, height: 800 });
      const destination = new URL(
        (await page.locator(".editor-toolbar__tabs a").nth(2).getAttribute("href"))!,
        page.url(),
      );
      await page.keyboard.press("g");
      await page.keyboard.press("3");
      await expect
        .poll(() => {
          const actual = new URL(page.url());
          return `${actual.pathname.replace(/\/$/, "")}${actual.hash}`;
        })
        .toBe(`${destination.pathname.replace(/\/$/, "")}${destination.hash}`);
    });

    test("preserves gg and ignores sequences in editable controls and with modifiers", async ({ page }) => {
      const main = page.locator("main");
      await main.evaluate((element) => {
        element.scrollTop = element.scrollHeight;
      });
      await main.focus();
      await expect.poll(() => main.evaluate((element) => element.scrollTop)).toBeGreaterThan(0);
      await page.keyboard.press("g");
      await page.keyboard.press("g");
      await expect.poll(() => main.evaluate((element) => element.scrollTop)).toBe(0);
      await page.evaluate(() => {
        const input = document.createElement("input");
        input.id = "shortcut-guard-input";
        document.body.append(input);
      });
      const input = page.locator("#shortcut-guard-input");
      await input.focus();
      const url = page.url();
      await page.keyboard.press("g");
      await page.keyboard.press("t");
      await expect(page).toHaveURL(url);
      await page.keyboard.press("g");
      await page.keyboard.press("Control+t");
      await expect(page).toHaveURL(url);
    });

    test("does not navigate when keyboard shortcuts are opted out", async ({ page }) => {
      await page.locator(".editor-statusline__shortcut-help").click();
      const dialog = page.locator(".editor-statusline__shortcut-dialog");
      await dialog.locator(".editor-statusline__shortcuts").click();
      await page.keyboard.press("Escape");
      const url = page.url();
      await page.keyboard.press("g");
      await page.keyboard.press("t");
      await expect(page).toHaveURL(url);
    });

    test("uses H and L for native browser history", async ({ page }) => {
      await page.route("**/*pagefind*", (route) => route.abort());
      await page.goto(`/${lang}/`);
      await expect(page.locator(".editor-shell")).toHaveAttribute("data-editor-pathname", `/${lang}/`);
      const privacyPath = `/${lang}/${lang === "es" ? "privacidad" : "privacy"}`;
      const tutorialsPath = `/${lang}/${lang === "es" ? "tutoriales" : "tutorials"}`;
      await page.locator(`.editor-shell__rail a[href='${privacyPath}']`).click();
      await expect(page).toHaveURL(new RegExp(`${privacyPath}/?$`));
      await expect(page.locator(".editor-shell")).toHaveAttribute("data-editor-pathname", new URL(page.url()).pathname);
      await page.locator(`.editor-shell__rail a[href='${tutorialsPath}']`).click();
      await expect(page).toHaveURL(new RegExp(`${tutorialsPath}/?$`));
      await expect(page.locator(".editor-shell")).toHaveAttribute("data-editor-pathname", new URL(page.url()).pathname);
      await page.goBack();
      await expect(page).toHaveURL(new RegExp(`${privacyPath}/?$`));
      await expect(page.locator(".editor-shell")).toHaveAttribute("data-editor-pathname", new URL(page.url()).pathname);

      await page.locator("main").focus();
      await page.keyboard.press("h");
      await expect(page.locator(".editor-shell__rail")).toBeFocused();
      await page.keyboard.press("l");
      await expect(page.locator("main")).toBeFocused();

      const observedNavigations: string[] = [];
      page.on("framenavigated", (frame) => {
        if (frame === page.mainFrame()) observedNavigations.push(frame.url());
      });
      const homeUrl = new URL(`/${lang}/`, page.url()).href;
      await page.keyboard.press("Shift+H");
      await expect(page).toHaveURL(homeUrl);
      await expect(page.locator(".editor-shell")).toHaveAttribute("data-editor-pathname", `/${lang}/`);
      await expect.poll(() => observedNavigations).toEqual([homeUrl]);
      await page.keyboard.press("Shift+L");
      await expect(page).toHaveURL(new RegExp(`${privacyPath}/?$`));
      await expect(page.locator(".editor-shell")).toHaveAttribute("data-editor-pathname", new URL(page.url()).pathname);
      await expect.poll(() => observedNavigations).toEqual([homeUrl, page.url()]);
      await page.locator(".editor-statusline__shortcut-help").click();
      await expect(page.locator(".editor-statusline__shortcut-dialog")).toContainText(
        lang === "es" ? "Atrás / adelante en el historial" : "Back / forward in browser history",
      );
    });

    test("uses H and L for same-document Editor navigation", async ({ page }) => {
      await page.goto(`/${lang}/`);
      const experience = page.locator(".editor-toolbar__tabs a").nth(1);
      await experience.click();
      await expect(page).toHaveURL(new RegExp(`/${lang}/#home-experience-buffer$`));
      await page.keyboard.press("Shift+H");
      await expect(page).toHaveURL(new RegExp(`/${lang}/$`));
      await page.keyboard.press("Shift+L");
      await expect(page).toHaveURL(new RegExp(`/${lang}/#home-experience-buffer$`));
      await expect(page.locator("#home-experience-buffer")).toBeVisible();
    });

    test("uses H and L for standalone CV buffer history", async ({ page }) => {
      await page.goto(`/${lang}/cv/#cv-buffer`);
      const summaryTab = page.locator('.editor-toolbar__tabs a[href="#cv-buffer"]');
      const experienceTab = page.locator('.editor-toolbar__tabs a[href="#cv-experience-buffer"]');
      const summary = page.locator("#cv-buffer");
      const experience = page.locator("#cv-experience-buffer");
      await expect(summaryTab).toHaveAttribute("aria-current", "location");
      await page.locator(".editor-toolbar__tabs a").nth(1).click();
      await expect(page).toHaveURL(/#cv-experience-buffer$/);
      await expect(experienceTab).toHaveAttribute("aria-current", "location");
      await expect(experience).toBeVisible();
      await page.keyboard.press("Shift+H");
      await expect(page).toHaveURL(/#cv-buffer$/);
      await expect(summaryTab).toHaveAttribute("aria-current", "location");
      await expect(experienceTab).not.toHaveAttribute("aria-current", "location");
      await expect(summary).toBeVisible();
      await page.keyboard.press("Shift+L");
      await expect(page).toHaveURL(/#cv-experience-buffer$/);
      await expect(experienceTab).toHaveAttribute("aria-current", "location");
      await expect(summaryTab).not.toHaveAttribute("aria-current", "location");
      await expect(experience).toBeVisible();
    });

    test("ignores H and L when shortcuts are disabled, typing, or a dialog is open", async ({ page }) => {
      await page.route("**/*pagefind*", (route) => route.abort());
      await page.goto(`/${lang}/`);
      const privacyPath = `/${lang}/${lang === "es" ? "privacidad" : "privacy"}`;
      const tutorialsPath = `/${lang}/${lang === "es" ? "tutoriales" : "tutorials"}`;
      await page.locator(`.editor-shell__rail a[href='${privacyPath}']`).click();
      await page.locator(`.editor-shell__rail a[href='${tutorialsPath}']`).click();
      await expect(page).toHaveURL(new RegExp(`${tutorialsPath}/?$`));
      await page.goBack();
      await expect(page).toHaveURL(new RegExp(`${privacyPath}/?$`));
      await expect(page.locator(".editor-shell")).toHaveAttribute("data-editor-pathname", new URL(page.url()).pathname);
      const url = page.url();
      const observedNavigations: string[] = [];
      page.on("framenavigated", (frame) => {
        if (frame === page.mainFrame()) observedNavigations.push(frame.url());
      });
      const toggle = page.locator(".editor-statusline__shortcuts");
      const dialog = page.locator(".editor-statusline__shortcut-dialog");
      const guardHistory = async (): Promise<void> => {
        for (const key of ["H", "L"] as const) {
          await page.keyboard.press(`Shift+${key}`);
          await expect(page).toHaveURL(url);
          expect(observedNavigations).toEqual([]);
        }
      };

      await page.locator(".editor-statusline__shortcut-help").click();
      await toggle.click();
      await expect(toggle).toHaveAttribute("aria-pressed", "false");
      await page.keyboard.press("Escape");
      await expect(dialog).toHaveJSProperty("open", false);
      await guardHistory();
      await expect(toggle).toHaveAttribute("aria-pressed", "false");

      await page.locator(".editor-statusline__shortcut-help").click();
      await expect(dialog).toHaveJSProperty("open", true);
      await expect(toggle).toHaveAttribute("aria-pressed", "false");
      await toggle.click();
      await expect(toggle).toHaveAttribute("aria-pressed", "true");
      await guardHistory();
      await expect(dialog).toHaveJSProperty("open", true);
      await page.keyboard.press("Escape");
      await expect(dialog).toHaveJSProperty("open", false);

      await page.evaluate(() => {
        const input = document.createElement("input");
        input.type = "text";
        input.setAttribute("aria-label", "History shortcut typing guard");
        document.body.append(input);
      });
      const input = page.getByRole("textbox", { name: "History shortcut typing guard" });
      await input.focus();
      await expect(input).toBeFocused();
      await page.keyboard.press("Shift+H");
      await expect(input).toHaveValue("H");
      await expect(page).toHaveURL(url);
      await expect(input).toBeFocused();
      await page.keyboard.press("Shift+L");
      await expect(input).toHaveValue("HL");
      await expect(page).toHaveURL(url);
      await expect(input).toBeFocused();
      expect(observedNavigations).toEqual([]);

      await page.locator(".editor-statusline__shortcut-help").click();
      await page.keyboard.press("Escape");
      await expect(dialog).toHaveJSProperty("open", false);
      await page.locator(".editor-statusline__shortcut-help").click();
      await toggle.click();
      await expect(toggle).toHaveAttribute("aria-pressed", "false");
      await page.keyboard.press("Escape");
      await expect(dialog).toHaveJSProperty("open", false);
      await guardHistory();
      await expect(toggle).toHaveAttribute("aria-pressed", "false");
    });

    test("suppresses repeated H and L while preserving one native history step", async ({ page }) => {
      await page.route("**/*pagefind*", (route) => route.abort());
      await page.goto(`/${lang}/`);
      const privacyPath = `/${lang}/${lang === "es" ? "privacidad" : "privacy"}`;
      const tutorialsPath = `/${lang}/${lang === "es" ? "tutoriales" : "tutorials"}`;
      await page.locator(`.editor-shell__rail a[href='${privacyPath}']`).click();
      await page.locator(`.editor-shell__rail a[href='${tutorialsPath}']`).click();
      await expect(page).toHaveURL(new RegExp(`${tutorialsPath}/?$`));
      await page.goBack();
      await expect(page).toHaveURL(new RegExp(`${privacyPath}/?$`));

      const observedNavigations: string[] = [];
      page.on("framenavigated", (frame) => {
        if (frame === page.mainFrame()) observedNavigations.push(frame.url());
      });
      const homeUrl = new URL(`/${lang}/`, page.url()).href;
      await repeatShiftedKey(page, "H");
      await expect(page).toHaveURL(homeUrl);
      await expect(page.locator(".editor-shell")).toHaveAttribute("data-editor-pathname", `/${lang}/`);
      await expect.poll(() => observedNavigations).toEqual([homeUrl]);

      await page.goForward();
      await expect(page).toHaveURL(new RegExp(`${privacyPath}/?$`));
      await expect(page.locator(".editor-shell")).toHaveAttribute("data-editor-pathname", new URL(page.url()).pathname);
      observedNavigations.length = 0;
      const tutorialsUrl = new URL(tutorialsPath, page.url()).href;
      await repeatShiftedKey(page, "L");
      await expect(page).toHaveURL(tutorialsUrl);
      await expect(page.locator(".editor-shell")).toHaveAttribute("data-editor-pathname", new URL(page.url()).pathname);
      await expect.poll(() => observedNavigations).toEqual([tutorialsUrl]);
    });

    test("documents tab cycling and numeric selection but not gb in Help", async ({ page }) => {
      await page.locator(".editor-statusline__shortcut-help").click();
      const help = page.locator(".editor-statusline__shortcut-dialog");
      await expect(help).toContainText("gt");
      await expect(help).toContainText("gT");
      await expect(help).toContainText("g + 1");
      await expect(help.locator("kbd", { hasText: /^gb$/ })).toHaveCount(0);
    });

    test("opens compact Help with its heading in view", async ({ page }) => {
      await page.setViewportSize({ width: 320, height: 760 });
      await page.locator(".editor-statusline__shortcut-help").click();
      const help = page.locator(".editor-statusline__shortcut-dialog");
      await expect(help.locator("h2")).toBeInViewport();
      await expect.poll(() => help.evaluate((dialog) => dialog.scrollTop)).toBe(0);
      const cycleText = lang === "es" ? "Pestaña siguiente / anterior" : "Next / previous tab";
      const selectText = lang === "es" ? "Ir a pestaña por posición" : "Select tab by position";
      await expect(help.getByText(cycleText, { exact: true })).toBeInViewport();
      await expect(help.getByText(selectText, { exact: true })).toBeInViewport();
    });
  });
}

for (const lang of ["es", "en"] as const) {
  test(`${lang} CV keeps both local buffers reachable by numeric order and gb no-op`, async ({ page }) => {
    await page.goto(`/${lang}/cv/#cv-buffer`);
    const tabs = page.locator(".editor-toolbar__tabs a");
    await expect(tabs).toHaveCount(TABS[lang].length);
    await expect(tabs.nth(0)).toHaveAttribute("aria-current", "location");
    const url = page.url();
    await page.keyboard.press("g");
    await page.keyboard.press("b");
    await expect(page).toHaveURL(url);
    await page.keyboard.press("g");
    await page.keyboard.press("2");
    await expect(page).toHaveURL(/#cv-experience-buffer$/);
    await expect(page.locator("#cv-experience-buffer")).toBeFocused();
    await expect(tabs.nth(1)).toHaveAttribute("aria-current", "location");
    await page.keyboard.press("g");
    await page.keyboard.press("1");
    await expect(page).toHaveURL(/#cv-buffer$/);
    await expect(page.locator("#cv-buffer")).toBeFocused();
    await expect(tabs.nth(0)).toHaveAttribute("aria-current", "location");
  });
}

test("CV toolbar keeps localized shared destinations after its two local buffers", async ({ page }) => {
  for (const lang of ["es", "en"] as const) {
    await page.goto(`/${lang}/cv/`);
    const tabs = page.locator(".editor-toolbar__tabs a");
    await expect(tabs).toHaveCount(TABS[lang].length);
    const filenames = await tabs.evaluateAll((links) =>
      links.map((link) => link.textContent?.trim().replace(/^\u25a0\s*/, "")),
    );
    expect(filenames).toEqual(["cv.md", ...TABS[lang].slice(1)]);
    await expect(tabs.nth(0)).toHaveAttribute("href", "#cv-buffer");
    await expect(tabs.nth(1)).toHaveAttribute("href", "#cv-experience-buffer");
    await expect(tabs.nth(2)).toHaveAttribute("href", lang === "es" ? "/es/publicaciones" : "/en/posts");
    await expect(tabs.nth(3)).toHaveAttribute("href", lang === "es" ? "/es/tutoriales" : "/en/tutorials");
    if (lang === "es") await expect(tabs.nth(4)).toHaveAttribute("href", "/es/libros");
    else await expect(tabs.filter({ hasText: "books.md" })).toHaveCount(0);
  }
});

for (const lang of ["es", "en"] as const) {
  test(`${lang} Explorer keeps CV last with native links when JavaScript is disabled`, async ({ browser }) => {
    const context = await browser.newContext({ javaScriptEnabled: false });
    await blockThirdParty(context);
    const page = await context.newPage();
    for (const width of [320, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(`/${lang}/`);
      const mobile = width < 992;
      if (mobile) await page.locator("[data-editor-mobile-explorer] summary").click();
      const files = page.locator(
        mobile
          ? "[data-editor-mobile-explorer] [data-editor-explorer] a"
          : ".editor-shell__rail [data-editor-explorer] a",
      );
      await expect(files.last()).toHaveAttribute("href", `/${lang}/cv/`);
      await expect(files.last()).toHaveAttribute("data-visual-filename", "cv.md");
      await files.last().click();
      await expect(page).toHaveURL(new RegExp(`/${lang}/cv/?$`));
    }
    await context.close();
  });
}

for (const lang of ["es", "en"] as const) {
  test(`${lang} Privacy home-buffer tabs navigate to their rendered localized targets`, async ({ page }) => {
    await page.goto(lang === "es" ? "/es/privacidad/" : "/en/privacy/");
    const tabs = page.locator(".editor-toolbar__tabs a");
    const targets = ["home-summary-buffer", "home-experience-buffer"];

    for (const [index, targetId] of targets.entries()) {
      await tabs.nth(index).click();
      await expect(page).toHaveURL(new RegExp(`/${lang}/#${targetId}$`));
      await expect(page.locator(`#${targetId}`)).toBeVisible();
      if (index === 0) await page.goto(lang === "es" ? "/es/privacidad/" : "/en/privacy/");
    }
  });

  test(`${lang} route tabs keep their order and destinations on non-home pages`, async ({ page }) => {
    await page.goto(lang === "es" ? "/es/tutoriales/" : "/en/tutorials/");
    const tabs = page.locator(".editor-toolbar__tabs a");
    await expect(tabs).toHaveCount(TABS[lang].length);
    const names = await tabs.evaluateAll((links) =>
      links.map((link) => link.textContent?.trim().replace(/^\u25a0\s*/, "")),
    );
    expect(names).toEqual(TABS[lang]);
    const tutorial = tabs.filter({ hasText: lang === "es" ? "tutoriales.md" : "tutorials.md" });
    await expect(tutorial).toHaveAttribute("aria-current", "page");
    await expect(tutorial).toHaveAttribute("href", lang === "es" ? "/es/tutoriales" : "/en/tutorials");
  });
}
