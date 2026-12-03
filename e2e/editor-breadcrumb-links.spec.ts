import { expect, test } from "./fixtures";

const captures = process.env.CAPTURE_DIR;
const visualRoutes = new Set([
  "/es/publicaciones/",
  "/es/publicaciones/historia-de-la-informatica-1/",
  "/es/tutoriales/",
  "/es/tutoriales/el-event-loop-el-modelo-mental/",
]);

const targets = [
  { route: "/es/publicaciones/", selector: ".editor-publications-index__breadcrumbs a" },
  { route: "/es/publicaciones/pagina/11/", selector: ".editor-publications-index__breadcrumbs a" },
  { route: "/en/posts/", selector: ".editor-publications-index__breadcrumbs a" },
  { route: "/en/posts/page/11/", selector: ".editor-publications-index__breadcrumbs a" },
  { route: "/es/publicaciones/historia-de-la-informatica-1/", selector: ".editor-publication-masthead__breadcrumbs a" },
  { route: "/en/posts/history-of-computing-1/", selector: ".editor-publication-masthead__breadcrumbs a" },
  { route: "/es/tutoriales/", selector: ".editor-publications-index__breadcrumbs a" },
  { route: "/en/tutorials/", selector: ".editor-publications-index__breadcrumbs a" },
  { route: "/es/tutoriales/el-event-loop-el-modelo-mental/", selector: ".editor-tutorial-masthead__breadcrumbs a" },
  { route: "/en/tutorials/the-event-loop-the-mental-model/", selector: ".editor-tutorial-masthead__breadcrumbs a" },
] as const;

const styleProperties = ["color", "textDecorationLine", "backgroundColor"] as const;

async function getStyles(link: import("@playwright/test").Locator, properties = styleProperties) {
  return link.evaluate((element, requested) => {
    const style = getComputedStyle(element);
    return Object.fromEntries(requested.map((property) => [property, style[property as keyof CSSStyleDeclaration]]));
  }, properties);
}

async function focusFirstBreadcrumb(page: import("@playwright/test").Page, link: import("@playwright/test").Locator) {
  for (let attempt = 0; attempt < 40; attempt += 1) {
    await page.keyboard.press("Tab");
    if (await link.evaluate((element) => element.matches(":focus-visible"))) return;
  }
  throw new Error("Could not reach the first breadcrumb link with keyboard Tab");
}

test("Publications and Tutorials breadcrumbs match Courses and Categories link states", async ({ page }) => {
  test.setTimeout(120_000);
  for (const width of [320, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    for (const theme of ["dark", "light"] as const) {
      await page.goto("/es/cursos/");
      if ((await page.locator("html").getAttribute("data-theme")) !== theme) {
        await page.locator("#theme-toggle").click();
        await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
      }
      const courseLink = page.locator(".editor-courses__breadcrumbs a").first();
      const reference = await getStyles(courseLink);
      await courseLink.hover();
      await page.waitForFunction(() =>
        document.getAnimations().every((animation) => animation.playState !== "running"),
      );
      const courseHover = await getStyles(courseLink);
      await page.goto("/es/categorias/");
      const categoryLink = page.locator(".editor-categories-index__breadcrumbs a").first();
      expect(await getStyles(categoryLink)).toEqual(reference);
      await categoryLink.hover();
      await page.waitForFunction(() =>
        document.getAnimations().every((animation) => animation.playState !== "running"),
      );
      expect(await getStyles(categoryLink)).toEqual(courseHover);

      for (const target of targets) {
        await page.goto(target.route);
        const breadcrumb = page.locator(target.selector);
        await expect(breadcrumb.first()).toBeVisible();
        await expect(breadcrumb.first()).toHaveAttribute("href", /^\/(es|en)(\/|$)/);
        await expect(page.locator(`${target.selector.split(" a")[0]} [aria-current='page']`)).toBeVisible();
        const captureName = target.route.replaceAll("/", "-").replace(/^-|-$/g, "");
        if (captures && visualRoutes.has(target.route)) {
          await page.screenshot({ path: `${captures}/${captureName}-${width}-${theme}-rest.png` });
        }
        const resting = await getStyles(breadcrumb.first());
        expect(resting, `${target.route} at ${width}px ${theme}`).toEqual(reference);
        const transition = await breadcrumb.first().evaluate((link) => getComputedStyle(link).transitionDuration);
        expect(transition, `${target.route} transition at ${width}px ${theme}`).toMatch(/^(0s|0s, 0s)$/);

        await breadcrumb.first().hover();
        const hovered = await getStyles(breadcrumb.first());
        expect(hovered, `${target.route} hover at ${width}px ${theme}`).toEqual(courseHover);
        if (captures && visualRoutes.has(target.route)) {
          await page.screenshot({ path: `${captures}/${captureName}-${width}-${theme}-hover.png` });
        }

        await page.reload({ waitUntil: "domcontentloaded" });
        const freshBreadcrumb = page.locator(target.selector).first();
        await focusFirstBreadcrumb(page, freshBreadcrumb);
        const focusStyle = await getStyles(freshBreadcrumb, ["outlineStyle", "outlineWidth", "outlineOffset"]);
        expect(focusStyle, `${target.route} focus outline at ${width}px ${theme}`).toEqual({
          outlineStyle: "solid",
          outlineWidth: "2px",
          outlineOffset: "3px",
        });
        if (captures && visualRoutes.has(target.route)) {
          await page.screenshot({ path: `${captures}/${captureName}-${width}-${theme}-focus.png` });
        }
      }
    }
  }
});
