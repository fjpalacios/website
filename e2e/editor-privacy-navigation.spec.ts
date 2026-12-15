import { expect, test } from "./fixtures";

for (const lang of ["es", "en"] as const) {
  const policyPath = lang === "es" ? "/es/privacidad/" : "/en/privacy/";
  const label = lang === "es" ? "Política de privacidad" : "Privacy policy";
  const filename = lang === "es" ? "privacidad.md" : "privacy.md";
  const accessibleName = `${filename} ${label}`;
  const target = lang === "es" ? "/es/privacidad" : "/en/privacy";
  const homePath = lang === "es" ? "/es/" : "/en/";
  const legacyPath = lang === "es" ? "/es/libros/estadisticas/" : "/en/books/stats/";

  test(`${lang} Editor privacy link is adjacent before CV in both Explorer layouts`, async ({ page }, testInfo) => {
    await page.route("**/pagefind/**", (route) => route.abort());

    for (const route of [homePath, policyPath]) {
      for (const width of [1440, 320]) {
        await page.setViewportSize({ width, height: 900 });
        await page.goto(route);
        const explorer = width === 320 ? page.locator("[data-editor-mobile-explorer]") : page.locator(".shell__rail");
        if (width === 320) await explorer.locator("summary").click();

        const policy = explorer.getByRole("link", { name: accessibleName, exact: true });
        const files = explorer.locator(".cv__file");
        await expect(policy).toBeVisible();
        await expect(policy).toHaveAttribute("href", target);
        await expect(policy).toHaveAttribute("data-visual-filename", filename);
        await expect(policy.locator(".cv__file-description")).toHaveText(label);
        await expect(files.last()).toHaveAttribute("data-visual-filename", "cv.md");
        const adjacency = await policy.evaluate((link) => {
          const row = link.closest("li");
          return row?.nextElementSibling?.querySelector("a")?.getAttribute("data-visual-filename");
        });
        expect(adjacency).toBe("cv.md");

        if (route === policyPath) {
          await expect(policy).toHaveAttribute("aria-current", "page");
          await expect(
            explorer.getByRole("link", { name: lang === "es" ? "inicio.md Inicio" : "home.md Home", exact: true }),
          ).not.toHaveAttribute("aria-current", "page");
        } else {
          await expect(policy).not.toHaveAttribute("aria-current", "page");
          if (route === homePath) {
            await expect(
              explorer.getByRole("link", { name: lang === "es" ? "inicio.md Inicio" : "home.md Home", exact: true }),
            ).toHaveAttribute("aria-current", "page");
          }
        }

        await expect(explorer.locator("[data-editor-privacy-link]")).toHaveCount(0);
        await expect(
          page.locator(".cv__actions a[aria-label*='privacidad'], .cv__actions a[aria-label='Privacy policy']"),
        ).toHaveCount(0);
        await expect(page.locator("#search-toggle")).toHaveCount(1);
        await expect(page.locator(".theme-switcher")).toHaveCount(1);
        await expect(page.locator(".cv__actions > *")).toHaveCount(2);

        const box = await policy.boundingBox();
        expect(box?.height).toBeGreaterThanOrEqual(24);
        if (route === policyPath) {
          await page.screenshot({ path: testInfo.outputPath(`privacy-tree-${lang}-${width}.png`), fullPage: true });
        }

        if (route === homePath) {
          await policy.click();
          await expect(page).toHaveURL(new RegExp(`${target}/?$`));
          const selectedExplorer =
            width === 320 ? page.locator("[data-editor-mobile-explorer]") : page.locator(".shell__rail");
          if (width === 320) await selectedExplorer.locator("summary").click();
          await expect(selectedExplorer.getByRole("link", { name: accessibleName, exact: true })).toHaveAttribute(
            "aria-current",
            "page",
          );
        }
      }
    }
  });

  test(`${lang} legacy footer retains its Privacy policy destination`, async ({ page }) => {
    await page.goto(legacyPath);
    const footerLink = page.locator("footer").getByRole("link", { name: label });
    await expect(footerLink).toHaveAttribute("href", target);
  });
}
