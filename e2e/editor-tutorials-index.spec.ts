import { expect, test } from "./fixtures";

const captures = process.env.CAPTURE_DIR;

for (const [route, label] of [
  ["es/tutoriales", "Tutoriales"],
  ["en/tutorials", "Tutorials"],
]) {
  test(`${label} index retains its legacy route and renders the editor row shell`, async ({ page }) => {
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
    const rows = page.locator("[data-publication-row]");
    await expect(rows).not.toHaveCount(0);
    await expect(rows.locator("img")).toHaveCount(0);
    for (const row of await rows.all()) {
      await expect(row.locator("a")).toHaveCount(1);
      await expect(row.locator("time")).toHaveCount(1);
      await expect(row.locator(".publication-row__title")).toBeVisible();
      await expect(row.locator(".publication-row__excerpt")).toBeVisible();
      await expect(row.locator("[data-publication-kind]")).toBeVisible();
    }
    // The latest tutorial is the one current row, rail without fill.
    await expect(page.locator(".publication-row--current")).toHaveCount(1);
    await expect(rows.first()).toHaveClass(/publication-row--current/);
    await expect(rows.first()).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
    await expect(page.locator(".editor-publications-index__list")).toBeVisible();
    await expect(page.locator(".editor-publications-index__header p")).toHaveText(
      route.startsWith("es/") ? "Tutoriales y guías de desarrollo web" : "Web development tutorials and guides",
    );
    await expect(page.locator("[data-editor-route]")).toHaveAttribute("data-editor-route", "tutorials");
    await expect(page.locator('.editor-shell__rail [aria-current="page"]')).toHaveAttribute("href", `/${route}`);
    const firstRowText = await rows.first().locator("[data-publication-kind]").innerText();
    expect(firstRowText.replace(/\s+/g, " ")).toMatch(
      route.startsWith("es/") ? /^Lección \d+ · .+/ : /^Lesson \d+ · .+/,
    );
    expect(firstRowText).not.toMatch(/Tutorial · (Lección|Lesson)/);
    expect(firstRowText).not.toMatch(/[{}]/);
    // One column: every row starts at the same x and dates end together.
    const alignment = await rows.evaluateAll((elements) =>
      elements.map((element) => ({
        titleX: element.querySelector(".publication-row__title")!.getBoundingClientRect().x,
        dateRight: element.querySelector(".publication-row__date")!.getBoundingClientRect().right,
      })),
    );
    for (const row of alignment) {
      expect(row.titleX).toBeCloseTo(alignment[0].titleX, 0);
      expect(row.dateRight).toBeCloseTo(alignment[0].dateRight, 0);
    }
    expect(await page.locator("html").evaluate((html) => html.scrollWidth)).toBeLessThanOrEqual(1440);
    expect(errors).toEqual([]);
    if (captures)
      await page.screenshot({ path: `${captures}/${route.replace("/", "-")}-1440-dark.png`, fullPage: true });
    await page.locator("#theme-toggle").click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    if (captures)
      await page.screenshot({ path: `${captures}/${route.replace("/", "-")}-1440-light.png`, fullPage: true });

    await page.setViewportSize({ width: 320, height: 844 });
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
  // The publications tab holds this article now; the explorer file
  // is the way to the index.
  const publicationsIndex = page.locator('.editor-shell__rail a[href="/es/publicaciones"]');
  await publicationsIndex.click();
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
  await page.addInitScript(() =>
    localStorage.setItem(
      "fjp-consent",
      JSON.stringify({ version: 1, analytics: false, videos: false, expiresAt: Date.now() + 86400000 }),
    ),
  );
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
  const firstLink = page.locator(".publication-row__title-link").first();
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
