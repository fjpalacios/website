import { expect, test } from "./fixtures";

const captures = process.env.CAPTURE_DIR;

for (const [route, label] of [
  ["es/tutoriales", "Tutoriales"],
  ["en/tutorials", "Tutorials"],
]) {
  test(`${label} index retains its legacy route and renders the editor card shell`, async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.goto(`/${route}/`);

    await expect(page.locator(".editor-shell__buffer")).toBeVisible();
    await expect(page.locator("[data-editor-publications-index]")).toBeVisible();
    await expect(page.locator("[data-editor-statusline]")).toContainText(
      route.startsWith("es/") ? "tutoriales.md" : "tutorials.md",
    );
    await expect(page.locator(".breadcrumbs [aria-current=page]")).toHaveText(label);
    await expect(page.locator(".editor-publications-index__header h1")).toHaveText(`# ${label}`);
    const cards = page.locator("[data-publication-card]");
    await expect(cards).not.toHaveCount(0);
    for (const card of await cards.all()) {
      await expect(card.locator("a")).toHaveCount(1);
      await expect(card.locator("img")).toBeVisible();
      await expect(card.locator("time")).toHaveCount(1);
      await expect(card.locator(".publication-card__title")).toBeVisible();
      await expect(card.locator(".publication-card__excerpt")).toBeVisible();
      await expect(card.locator("[data-publication-kind]")).toBeVisible();
    }
    await expect(page.locator(".editor-publications-index__grid")).toHaveCSS("display", "grid");
    await expect(page.locator(".editor-publications-index__header p")).toHaveText(
      route.startsWith("es/") ? "Tutoriales y guías de desarrollo web" : "Web development tutorials and guides",
    );
    await expect(page.locator("[data-editor-route]")).toHaveAttribute("data-editor-route", "tutorials");
    await expect(page.locator('.editor-shell__rail [aria-current="page"]')).toHaveAttribute("href", `/${route}`);
    const firstCardText = await cards.first().locator("[data-publication-kind]").innerText();
    expect(firstCardText).toMatch(route.startsWith("es/") ? /^Lección \d+ · .+/ : /^Lesson \d+ · .+/);
    expect(firstCardText).not.toMatch(/Tutorial · (Lección|Lesson)/);
    expect(firstCardText).not.toMatch(/[{}]/);
    expect(
      await page
        .locator(".editor-publications-index__grid")
        .evaluate((grid) => getComputedStyle(grid).gridTemplateColumns.split(" ").length),
    ).toBe(2);
    expect(await page.locator("html").evaluate((html) => html.scrollWidth)).toBeLessThanOrEqual(1440);
    expect(errors).toEqual([]);
    if (captures)
      await page.screenshot({ path: `${captures}/${route.replace("/", "-")}-1440-dark.png`, fullPage: true });
    await page.locator("#theme-toggle").click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    if (captures)
      await page.screenshot({ path: `${captures}/${route.replace("/", "-")}-1440-light.png`, fullPage: true });

    await page.setViewportSize({ width: 320, height: 844 });
    expect(
      await page
        .locator(".editor-publications-index__grid")
        .evaluate((grid) => getComputedStyle(grid).gridTemplateColumns.split(" ").length),
    ).toBe(1);
    expect(await page.locator("html").evaluate((html) => html.scrollWidth)).toBeLessThanOrEqual(320);
    if (captures)
      await page.screenshot({ path: `${captures}/${route.replace("/", "-")}-320-light.png`, fullPage: true });
    await page.locator("#theme-toggle").click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    if (captures)
      await page.screenshot({ path: `${captures}/${route.replace("/", "-")}-320-dark.png`, fullPage: true });
  });
}

test("article scroll state survives traversing through the Publications index", async ({ page }) => {
  await page.addInitScript(() => {
    document.addEventListener(
      "astro:before-preparation",
      (event) => {
        const transition = event as Event & { navigationType?: string; to?: URL };
        sessionStorage.setItem(
          "tutorial-index-navigation",
          JSON.stringify({
            navigationType: transition.navigationType,
            target: transition.to?.pathname,
            location: window.location.pathname,
            indexMounted: Boolean(document.querySelector("[data-editor-publications-index]")),
          }),
        );
      },
      true,
    );
  });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/es/publicaciones/historia-de-la-informatica-1/");
  const buffer = page.locator(".editor-shell__buffer");
  await buffer.evaluate((pane) => {
    pane.scrollTop = 480;
  });
  const articleRoute = "/es/publicaciones/historia-de-la-informatica-1/";
  const publicationsTab = page.locator('.editor-toolbar__tabs .editor-toolbar__tab[href="/es/publicaciones"]');
  await publicationsTab.click();
  await expect(page).toHaveURL(/\/es\/publicaciones\/?$/);
  await expect(page.locator("[data-editor-publications-index]")).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(articleRoute);
  await expect(page.locator("[data-editor-publication-article] h1")).toHaveText("# Historia de la informática (I)");

  const transition = (await page.evaluate(() =>
    JSON.parse(sessionStorage.getItem("tutorial-index-navigation") ?? "{}"),
  )) as { navigationType?: string; target?: string; location?: string; indexMounted?: boolean };
  expect(transition).toEqual({
    navigationType: "traverse",
    target: articleRoute,
    location: articleRoute,
    indexMounted: true,
  });
  await expect.poll(() => buffer.evaluate((pane) => pane.scrollTop)).toBe(480);
  const indexScroll = await page.evaluate(
    () => history.state?.editorPublicationsIndexScroll as { pathname?: string } | undefined,
  );
  expect(indexScroll?.pathname).not.toBe(articleRoute);
});

test("tutorial index pagination and content links retain native history and restore the editor pane", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/es/tutoriales/");
  const buffer = page.locator(".editor-shell__buffer");
  await expect(page.locator(".paginator__button--next")).toHaveAttribute("href", "/es/tutoriales/pagina/2/");
  await page.locator(".paginator__button--next").click();
  await expect(page).toHaveURL(/\/es\/tutoriales\/pagina\/2\/?$/);
  await expect(page.locator(".paginator__button--prev")).toHaveAttribute("href", "/es/tutoriales/");
  await page.locator(".paginator__button--last").click();
  await expect(page).toHaveURL(/\/es\/tutoriales\/pagina\/10\/?$/);
  await expect(page.locator("a.paginator__button--next")).toHaveCount(0);
  await expect(page.locator(".paginator__button--last")).toHaveCount(0);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", "noindex, follow");
  await page.goBack();
  await expect(page).toHaveURL(/\/es\/tutoriales\/pagina\/2\/?$/);
  await expect(page.locator("[data-editor-publications-index]")).toBeVisible();
  await page.evaluate(
    () => new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))),
  );
  const firstLink = page.locator(".publication-card__link").first();
  const destination = await firstLink.getAttribute("href");
  await firstLink.focus();
  await buffer.evaluate((element) => {
    (element as HTMLElement).scrollTop = 320;
  });
  const beforeNavigation = await buffer.evaluate((element) => (element as HTMLElement).scrollTop);
  expect(beforeNavigation).toBeGreaterThan(0);
  await page.keyboard.press("Enter");
  await page.waitForURL((url) => url.pathname.replace(/\/$/, "") === destination);
  await page.goBack();
  await expect(page).toHaveURL(/\/es\/tutoriales\/pagina\/2\/?$/);
  await expect.poll(() => buffer.evaluate((element) => (element as HTMLElement).scrollTop)).toBe(320);
});
