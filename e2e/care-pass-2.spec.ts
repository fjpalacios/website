import { expect, test } from "./fixtures";

const consent = JSON.stringify({
  version: 1,
  analytics: false,
  videos: false,
  expiresAt: Date.now() + 86_400_000,
});

test.beforeEach(async ({ page }) => {
  await page.addInitScript((value) => {
    localStorage.setItem("theme", "light");
    if (!location.search.includes("consent")) localStorage.setItem("fjp-consent", value);
  }, consent);
});

test("3 taxonomy letter sits beside equal columns and small groups stay compact", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/es/categorias/");
  const sections = page.locator(".taxonomy-list-grouped__section");
  const first = await sections.nth(0).boundingBox();
  const single = await sections.nth(2).boundingBox();
  expect(first?.height).toBeLessThan(100);
  expect(single?.height).toBeLessThan(100);
  const letterBox = await sections.nth(0).locator(".taxonomy-list-grouped__section-header").boundingBox();
  const firstNameBox = await page.locator(".taxonomy-row__name").first().boundingBox();
  expect(letterBox?.x).toBeLessThan((firstNameBox?.x ?? 0) - 20);
  expect(Math.abs((letterBox?.y ?? 0) - (firstNameBox?.y ?? 0))).toBeLessThan(24);
  const nameXs = await page
    .locator(".taxonomy-row__name")
    .evaluateAll((nodes) => nodes.slice(0, 5).map((node) => Math.round(node.getBoundingClientRect().x)));
  expect(nameXs[0]).toBe(nameXs[2]);
  expect(nameXs[0]).toBe(nameXs[4]);
  expect(nameXs[1]).toBe(nameXs[3]);
});

test("5 mobile tabs fade, breadcrumb keeps ancestors, meta separators trail segments", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/es/libros/1984-de-george-orwell/");
  const mask = await page
    .locator(".editor-toolbar__tabs")
    .evaluate((node) => getComputedStyle(node).maskImage || getComputedStyle(node).webkitMaskImage);
  expect(mask).not.toBe("none");
  const current = await page.locator(".breadcrumbs__current").boundingBox();
  expect(current?.width ?? 0).toBeLessThanOrEqual(1);
  await expect(page.locator(".breadcrumbs__link").first()).toBeVisible();
  await page.goto("/es/publicaciones/");
  await expect(page.locator(".publication-row__meta .meta-line__segment").first()).toBeVisible();
  const metaText = await page
    .locator(".publication-row__meta")
    .first()
    .evaluate((node) => {
      const clone = node.cloneNode(true) as HTMLElement;
      clone.querySelectorAll(".meta-line__separator").forEach((separator) => separator.remove());
      return clone.innerText;
    });
  expect(metaText).not.toMatch(/(^|\n)\s*·/);
});

test("6 books aux links sit on the header rhythm and hover in accent", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/es/libros/");
  const aux = page.locator(".editor-books-index__aux-link").first();
  const auxBox = await aux.boundingBox();
  const rowBox = await page.locator(".book-index-row").first().boundingBox();
  expect((rowBox?.y ?? 0) - ((auxBox?.y ?? 0) + (auxBox?.height ?? 0))).toBeLessThanOrEqual(8);
  await aux.hover();
  const colors = await aux.evaluate((node) => ({
    color: getComputedStyle(node).color,
    accent: getComputedStyle(document.documentElement).getPropertyValue("--editor-accent").trim(),
  }));
  expect(colors.color).toBe("rgb(92, 71, 13)");
  expect(colors.accent).toBe("#5c470d");
});

test("7 one course lesson row serves index and detail", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/es/cursos/");
  const indexRow = page.locator(".course-lesson-row").first();
  await expect(indexRow).toBeVisible();
  const indexStyle = await indexRow.evaluate((node) => {
    const style = getComputedStyle(node);
    return { padding: style.paddingTop, columns: style.gridTemplateColumns };
  });
  await page.goto("/es/cursos/domina-vim-desde-cero/");
  const detailRow = page.locator(".course-lesson-row").first();
  await expect(detailRow).toBeVisible();
  const detailStyle = await detailRow.evaluate((node) => {
    const style = getComputedStyle(node);
    return { padding: style.paddingTop, columns: style.gridTemplateColumns };
  });
  expect(detailStyle.padding).toBe(indexStyle.padding);
  expect(detailStyle.columns.split(" ").length).toBe(indexStyle.columns.split(" ").length);
  await expect(detailRow.locator(".course-lesson-row__excerpt")).toBeVisible();
});

test("9 shelf and stats summary boxes share the frame edge with their rows", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/es/libros/estanteria/");
  const shelfBox = await page.locator(".frontmatter").boundingBox();
  const shelfRow = await page.locator(".shelf-book-row__book").first().boundingBox();
  expect(Math.abs((shelfBox?.x ?? 0) - (shelfRow?.x ?? 0))).toBeLessThanOrEqual(1);
  expect(
    Math.abs((shelfBox?.x ?? 0) + (shelfBox?.width ?? 0) - ((shelfRow?.x ?? 0) + (shelfRow?.width ?? 0))),
  ).toBeLessThanOrEqual(1);
  await page.goto("/es/libros/estadisticas/");
  const statsBox = await page.locator(".frontmatter").boundingBox();
  const genderBox = await page.locator(".editor-book-stats__gender").boundingBox();
  const statRow = await page.locator(".stat-row").first().boundingBox();
  const right = (box: { x: number; width: number } | null): number => (box?.x ?? 0) + (box?.width ?? 0);
  expect(Math.abs((statsBox?.x ?? 0) - (statRow?.x ?? 0))).toBeLessThanOrEqual(1);
  expect(Math.abs(right(statsBox) - right(statRow))).toBeLessThanOrEqual(1);
  expect(Math.abs(right(genderBox) - right(statRow))).toBeLessThanOrEqual(1);
});

test("10 book facts are frontmatter and author reviews follow the biography", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/es/libros/1984-de-george-orwell/");
  await expect(page.locator(".editor-book__masthead .frontmatter")).toBeVisible();
  await expect(page.locator(".editor-book__masthead .frontmatter")).toContainText("ISBN");
  const heart = page.locator(".rating__icon--favorite").first();
  await expect(heart).toHaveCSS("color", "rgb(153, 27, 27)");
  await page.goto("/es/autores/george-orwell/");
  const biography = await page.locator(".authors-detail-page__biography").boundingBox();
  const reviews = await page.locator(".editor-author-reviews").boundingBox();
  expect(reviews?.y).toBeGreaterThan((biography?.y ?? 0) + (biography?.height ?? 0) - 1);
  expect(Math.abs((reviews?.x ?? 0) - (biography?.x ?? 0))).toBeLessThanOrEqual(1);
  expect(biography?.width).toBeLessThanOrEqual(673);
});

test("11 about reads in one reading column", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/es/acerca-de/");
  const sections = page.locator(".about-page__section");
  const first = await sections.nth(0).boundingBox();
  const second = await sections.nth(1).boundingBox();
  expect(Math.abs((first?.x ?? 0) - (second?.x ?? 0))).toBeLessThanOrEqual(1);
  expect(second?.y).toBeGreaterThan((first?.y ?? 0) + (first?.height ?? 0) - 1);
  expect(first?.width).toBeLessThanOrEqual(673);
});

test("12 feeds are compact rows on the prose measure", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/es/feeds/");
  const item = page.locator(".feeds-page__item").first();
  const itemBox = await item.boundingBox();
  const titleBox = await item.locator(".feeds-page__item-title").boundingBox();
  const buttonBox = await item.locator(".feeds-page__item-link").boundingBox();
  expect(itemBox?.width).toBeLessThanOrEqual(673);
  expect(itemBox?.height).toBeLessThan(110);
  expect(buttonBox?.x).toBeGreaterThan((titleBox?.x ?? 0) + (titleBox?.width ?? 0));
});

test("14 statusline filenames match the explorer per language", async ({ page }) => {
  await page.goto("/es/retos/");
  await expect(page.locator(".editor-statusline__status-file:visible")).toHaveText("retos.md");
  await page.goto("/es/privacidad/");
  await expect(page.locator(".editor-statusline__status-file:visible")).toHaveText("privacidad.md");
  await page.goto("/en/challenges/");
  await expect(page.locator(".editor-statusline__status-file:visible")).toHaveText("challenges.md");
});

test("15 view-all is a secondary button and contacts follow the explorer", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 1200 });
  await page.goto("/es/");
  const more = page.locator(".buffer-doc__more a");
  await expect(more).toHaveClass(/button button--secondary/);
  await expect(more).toHaveText("Ver todas las publicaciones");
  const arrow = await page.locator(".buffer-doc__more").evaluate((node) => getComputedStyle(node, "::after").content);
  expect(["none", "normal"]).toContain(arrow);
  const homeButton = await more.evaluate((node) => {
    const style = getComputedStyle(node);
    return {
      height: node.getBoundingClientRect().height,
      fontSize: style.fontSize,
      padding: [style.paddingTop, style.paddingRight, style.paddingBottom, style.paddingLeft].join(" "),
      background: style.backgroundColor,
      border: `${style.borderTopWidth} ${style.borderTopColor}`,
    };
  });
  const explorer = await page.locator(".editor-explorer--rail").boundingBox();
  const contacts = await page.locator(".editor-contacts--rail").boundingBox();
  expect(Math.abs((contacts?.y ?? 0) - ((explorer?.y ?? 0) + (explorer?.height ?? 0)) - 40)).toBeLessThanOrEqual(1);
  // The same view-all family as the book stats buttons, measured.
  await page.goto("/es/libros/estadisticas/");
  const statsButton = await page
    .locator(".editor-book-stats__aux a")
    .first()
    .evaluate((node) => {
      const style = getComputedStyle(node);
      return {
        height: node.getBoundingClientRect().height,
        fontSize: style.fontSize,
        padding: [style.paddingTop, style.paddingRight, style.paddingBottom, style.paddingLeft].join(" "),
        background: style.backgroundColor,
        border: `${style.borderTopWidth} ${style.borderTopColor}`,
      };
    });
  expect(homeButton).toEqual(statsButton);
});

test("16 search excerpts do not repeat the title and the page key fits its column", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/es/");
  await page.locator("#search-toggle").click();
  await page.locator(".pagefind-ui__search-input").fill("orwell");
  const firstExcerpt = page.locator(".pagefind-ui__result-excerpt").first();
  await expect(firstExcerpt).toBeVisible();
  const excerpt = (await firstExcerpt.innerText()).replace(/\s+/g, " ");
  expect(excerpt).not.toContain("1984, de George Orwell. 1984");
  expect(excerpt.startsWith("de George Orwell")).toBe(false);
  await page.keyboard.press("Escape");
  await page.locator(".editor-statusline__shortcut-help").click();
  const key = page.locator(".editor-statusline__shortcut-key", { hasText: "Espacio" });
  const keyBox = await key.boundingBox();
  expect(keyBox?.height).toBeLessThanOrEqual(24);
});

test("17 consent overlays without pushing the shell and ranks its actions", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/es/?consent=1");
  const banner = page.locator("[data-consent-banner]");
  await expect(banner).toBeVisible();
  await expect(banner).toHaveCSS("position", "fixed");
  const headingWithBanner = await page.locator("h1").boundingBox();
  await page.goto("/es/");
  const headingWithoutBanner = await page.locator("h1").boundingBox();
  expect(Math.abs((headingWithBanner?.y ?? 0) - (headingWithoutBanner?.y ?? 0))).toBeLessThanOrEqual(1);
  await page.goto("/es/?consent=1");
  const accept = page.locator("[data-consent-accept]");
  const reject = page.locator("[data-consent-reject]");
  const configure = page.locator("[data-consent-settings]");
  const backgrounds = await Promise.all(
    [accept, reject, configure].map((locator) => locator.evaluate((node) => getComputedStyle(node).backgroundColor)),
  );
  expect(backgrounds[0]).toBe(backgrounds[1]);
  expect(backgrounds[2]).toBe("rgba(0, 0, 0, 0)");
});

test("18 light stats bars carry their own token", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/es/libros/estadisticas/");
  const fill = page.locator(".stat-row__bar-fill").first();
  await expect(fill).toHaveCSS("background-color", "rgb(139, 105, 20)");
});
