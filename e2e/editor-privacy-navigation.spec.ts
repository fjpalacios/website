import { expect, test } from "./fixtures";

for (const lang of ["es", "en"] as const) {
  const policyPath = lang === "es" ? "/es/privacidad/" : "/en/privacy/";
  const label = lang === "es" ? "Política de privacidad" : "Privacy policy";
  const filename = lang === "es" ? "privacidad.md" : "privacy.md";
  const target = lang === "es" ? "/es/privacidad" : "/en/privacy";
  const homePath = lang === "es" ? "/es/" : "/en/";
  const legacyPath = lang === "es" ? "/es/libros/estanteria/" : "/en/books/stats/";

  test(`${lang} Privacy Explorer entry precedes CV and is active only on the policy route`, async ({ page }) => {
    await page.route("**/pagefind/**", (route) => route.abort());

    for (const route of [homePath, policyPath]) {
      for (const width of [1440, 320]) {
        await page.setViewportSize({ width, height: 900 });
        await page.goto(route);
        const explorer = width === 320 ? page.locator("[data-editor-mobile-explorer]") : page.locator(".shell__rail");
        if (width === 320) await explorer.locator("summary").click();

        const policy = explorer.getByRole("link", { name: `${filename} ${label}`, exact: true });
        const files = explorer.locator(".cv__file");
        await expect(policy).toHaveAttribute("href", target);
        await expect(policy).toHaveAttribute("data-visual-filename", filename);
        await expect(files.last()).toHaveAttribute("data-visual-filename", "cv.md");
        expect(
          await policy.evaluate((link) =>
            link.closest("li")?.nextElementSibling?.querySelector("a")?.getAttribute("data-visual-filename"),
          ),
        ).toBe("cv.md");

        if (route === policyPath) await expect(policy).toHaveAttribute("aria-current", "page");
        else await expect(policy).not.toHaveAttribute("aria-current", "page");

        await expect(page.locator(`.cv__tabs a[href="${target}"]`)).toHaveCount(0);
        await expect(page.locator(`.cv__actions a[href="${target}"]`)).toHaveCount(0);
        await expect(page.locator(".cv__actions > *")).toHaveCount(2);

        if (route === homePath) {
          await policy.click();
          await expect(page).toHaveURL(new RegExp(`${target}/?$`));
          await expect(page.locator(`.shell__rail a[href="${target}"]`)).toHaveAttribute("aria-current", "page");
        }
      }
    }
  });

  test(`${lang} legacy footer retains its Privacy destination`, async ({ page }) => {
    await page.goto(legacyPath);
    await expect(page.locator("footer").getByRole("link", { name: label })).toHaveAttribute("href", target);
  });
}
