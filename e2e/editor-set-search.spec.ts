import { expect, test, type Page } from "./fixtures";

async function openSite(page: Page, path = "/es/"): Promise<void> {
  await page.addInitScript(() => {
    localStorage.setItem("theme", "dark");
    localStorage.setItem(
      "fjp-consent",
      JSON.stringify({ version: 1, analytics: false, videos: false, expiresAt: Date.now() + 24 * 60 * 60 * 1000 }),
    );
  });
  await page.goto(path);
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.locator("#shell-buffer").focus();
}

async function ex(page: Page, command: string): Promise<void> {
  await page.keyboard.type(`:${command}`);
  await page.keyboard.press("Enter");
}

async function searchHighlights(page: Page): Promise<number> {
  return page.evaluate(() => {
    const highlights = (globalThis as { CSS?: { highlights: Map<string, { size: number }> } }).CSS?.highlights;
    return highlights?.get("fjp-search")?.size ?? 0;
  });
}

/** The width a token measure resolves to inside the prose, in pixels. */
async function measureProbe(page: Page, token: string): Promise<number> {
  return page.evaluate((name) => {
    const prose = document.querySelector<HTMLElement>("[data-pagefind-body] .prose");
    if (!prose) throw new Error("prose missing");
    const probe = document.createElement("div");
    probe.style.inlineSize = `var(${name})`;
    probe.style.position = "absolute";
    probe.style.visibility = "hidden";
    prose.appendChild(probe);
    const width = probe.getBoundingClientRect().width;
    probe.remove();
    return width;
  }, token);
}

const BOOK_1984 = "/es/libros/1984-de-george-orwell";

test.describe(":set and hlsearch", () => {
  test(":set colorcolumn moves the band and survives client navigation and reload", async ({ page }) => {
    await openSite(page, BOOK_1984);
    const before = await measureProbe(page, "--measure-colorcolumn");

    await ex(page, "set colorcolumn=40");
    await expect(page.locator("html")).toHaveCSS("--measure-colorcolumn", "40ch");
    const moved = await measureProbe(page, "--measure-colorcolumn");
    expect(Math.abs(moved / before - 0.5)).toBeLessThan(0.05);

    // Client navigation: the explorer click swaps the document, and
    // the reader's setting must be re-applied, not lost with the DOM.
    await page.locator('a[href="/es/libros"]:visible').first().click();
    await expect(page).toHaveURL(/\/es\/libros\/?$/);
    await expect(page.locator("html")).toHaveCSS("--measure-colorcolumn", "40ch");

    await page.reload();
    await expect(page.locator("html")).toHaveCSS("--measure-colorcolumn", "40ch");

    await page.locator("#shell-buffer").focus();
    await ex(page, "set colorcolumn=0");
    await expect(page.locator("html")).toHaveCSS("--measure-colorcolumn", "0ch");
  });

  test(":set textwidth steps the reading measure, Tab completes it and errors are Vim's", async ({ page }) => {
    await openSite(page, BOOK_1984);
    const before = await measureProbe(page, "--measure-reading");

    await page.keyboard.type(":set textwidth=");
    await page.keyboard.press("Tab");
    await expect(page.locator("[data-editor-message]")).toHaveText(":set textwidth=62");
    await page.keyboard.press("Enter");
    await expect(page.locator("html")).toHaveCSS("--measure-reading", "62ch");
    const compact = await measureProbe(page, "--measure-reading");
    expect(Math.abs(compact / before - 62 / 84)).toBeLessThan(0.05);

    await ex(page, "set textwidth=70");
    await expect(page.locator("[data-editor-message]")).toHaveText("E474: Invalid argument: textwidth=70");
    await expect(page.locator("html")).toHaveCSS("--measure-reading", "62ch");

    await ex(page, "set number");
    await expect(page.locator("[data-editor-message]")).toHaveText("E518: Unknown option: number");

    await ex(page, "set");
    await expect(page.locator("[data-editor-message]")).toHaveText("colorcolumn=80  textwidth=62  wrap  hlsearch");
  });

  test(":set nowrap scrolls code blocks instead of soft-wrapping them", async ({ page }) => {
    await openSite(page, "/es/tutoriales/python-repl-interprete-interactivo/");
    const code = page.locator("pre[data-language] code").first();
    await expect(code).toHaveCSS("white-space", "pre-wrap");

    await ex(page, "set nowrap");
    await expect(page.locator("html")).toHaveAttribute("data-editor-wrap", "off");
    await expect(code).toHaveCSS("white-space", "pre");

    await ex(page, "set wrap");
    await expect(page.locator("html")).not.toHaveAttribute("data-editor-wrap", "off");
    await expect(code).toHaveCSS("white-space", "pre-wrap");
  });

  test(":set nowrap scrolls language-less blocks instead of soft-wrapping them", async ({ page }) => {
    await openSite(page, "/es/tutoriales/proyecto-final-api-express/");
    const block = page.locator(".prose--tutorial pre:not([data-language])").first();
    const code = block.locator("code");
    await expect(code).toHaveCSS("white-space", "pre-wrap");
    await expect(block).toHaveCSS("overflow-x", "hidden");

    await ex(page, "set nowrap");
    await expect(page.locator("html")).toHaveAttribute("data-editor-wrap", "off");
    await expect(code).toHaveCSS("white-space", "pre");
    await expect(block).toHaveCSS("overflow-x", "auto");

    await ex(page, "set wrap");
    await expect(page.locator("html")).not.toHaveAttribute("data-editor-wrap", "off");
    await expect(code).toHaveCSS("white-space", "pre-wrap");
    await expect(block).toHaveCSS("overflow-x", "hidden");
  });

  test("arriving from a Telescope result paints the searched terms", async ({ page }) => {
    await openSite(page);
    await page.locator("#search-toggle").click();
    const input = page.locator(".pagefind-ui__search-input");
    await expect(input).toBeFocused();
    await input.fill("Orwell");
    const firstResult = page.locator(".pagefind-ui__result-link").first();
    await expect(firstResult).toBeVisible({ timeout: 10000 });
    await firstResult.click();
    await expect(page).not.toHaveURL(/\/es\/$/);
    await expect.poll(() => searchHighlights(page)).toBeGreaterThan(0);
  });

  test("/ searches the page, n and N walk it with a count, :nohlsearch suspends the paint", async ({ page }) => {
    await openSite(page, BOOK_1984);
    await page.keyboard.type("/Orwell");
    await page.keyboard.press("Enter");
    await expect(page.locator("[data-editor-message]")).toHaveText(/\/Orwell \[1 de \d+\]/);
    await expect.poll(() => searchHighlights(page)).toBeGreaterThan(0);

    await page.keyboard.press("n");
    await expect(page.locator("[data-editor-message]")).toHaveText(/\/Orwell \[2 de \d+\]/);
    await page.keyboard.press("N");
    await expect(page.locator("[data-editor-message]")).toHaveText(/\/Orwell \[1 de \d+\]/);

    await ex(page, "nohlsearch");
    await expect.poll(() => searchHighlights(page)).toBe(0);

    // n reactivates the paint, as in Vim: the pattern was never erased.
    await page.keyboard.press("n");
    await expect(page.locator("[data-editor-message]")).toHaveText(/\/Orwell \[2 de \d+\]/);
    await expect.poll(() => searchHighlights(page)).toBeGreaterThan(0);

    await page.keyboard.type("/termino-que-no-esta");
    await page.keyboard.press("Enter");
    await expect(page.locator("[data-editor-message]")).toHaveText("E486: Pattern not found: termino-que-no-esta");
  });

  test(':let @/ = "" erases the search for good: no repaint after reload, and n answers E35', async ({ page }) => {
    await openSite(page, BOOK_1984);
    await page.keyboard.type("/Orwell");
    await page.keyboard.press("Enter");
    await expect.poll(() => searchHighlights(page)).toBeGreaterThan(0);

    // :nohlsearch only suspends the paint: a reload brings it back,
    // which is exactly what Javi reported.
    await ex(page, "nohlsearch");
    await expect.poll(() => searchHighlights(page)).toBe(0);
    await page.reload();
    await expect.poll(() => searchHighlights(page)).toBeGreaterThan(0);

    await page.locator("#shell-buffer").focus();
    await ex(page, 'let @/ = ""');
    await expect.poll(() => searchHighlights(page)).toBe(0);
    await page.keyboard.press("n");
    await expect(page.locator("[data-editor-message]")).toHaveText("E35: No previous regular expression");

    // The erasure is session state, not paint: a reload stays clean.
    await page.reload();
    await expect.poll(() => searchHighlights(page)).toBe(0);
    await page.locator("#shell-buffer").focus();
    await page.keyboard.press("n");
    await expect(page.locator("[data-editor-message]")).toHaveText("E35: No previous regular expression");
  });

  test(":let @/ with a text makes it the pattern, painted where it stands", async ({ page }) => {
    await openSite(page, BOOK_1984);
    await ex(page, 'let @/ = "Orwell"');
    await expect.poll(() => searchHighlights(page)).toBeGreaterThan(0);
    await page.keyboard.press("n");
    await expect(page.locator("[data-editor-message]")).toHaveText(/\/Orwell \[1 de \d+\]/);
  });

  test(":set nohlsearch gates the paint without stopping the search, and the pattern travels", async ({ page }) => {
    await openSite(page, BOOK_1984);
    await ex(page, "set nohlsearch");
    await page.keyboard.type("/Orwell");
    await page.keyboard.press("Enter");
    await expect(page.locator("[data-editor-message]")).toHaveText(/\/Orwell \[1 de \d+\]/);
    await expect.poll(() => searchHighlights(page)).toBe(0);

    await ex(page, "set hlsearch");
    await expect.poll(() => searchHighlights(page)).toBeGreaterThan(0);

    // The pattern is session state: another buffer containing the
    // term paints it on arrival, with no new search.
    await page.locator('a[href*="/es/autores/"]').first().click();
    await expect(page).toHaveURL(/\/es\/autores\//);
    await expect.poll(() => searchHighlights(page)).toBeGreaterThan(0);
  });

  test("a match inside a closed fold opens the fold when the search reaches it", async ({ page }) => {
    await openSite(page, BOOK_1984);
    const resena = page.locator("#shell-buffer h2", { hasText: "Reseña" });
    // zM closes every fold, the review included, with no reliance on
    // which section owns the reading line.
    await page.keyboard.press("z");
    await page.keyboard.press("M");
    await expect(resena).toHaveAttribute("data-fold-closed", "true");

    // The review names Orwell under the closed fold; walking the
    // matches with n must open the fold when the search reaches one.
    await page.keyboard.type("/Orwell");
    await page.keyboard.press("Enter");
    await expect
      .poll(
        async () => {
          const closed = await resena.getAttribute("data-fold-closed");
          if (closed === "true") await page.keyboard.press("n");
          return closed;
        },
        { timeout: 15000 },
      )
      .toBe("false");
  });

  test("the colorcolumn band stays absolute when textwidth drops below it", async ({ page }) => {
    await openSite(page, BOOK_1984);

    const bandOf = async (selector: string): Promise<{ left: number; width: number; start: number; end: number }> =>
      page
        .locator(selector)
        .first()
        .evaluate((element) => {
          const rect = element.getBoundingClientRect();
          const stops = [...getComputedStyle(element, "::before").backgroundImage.matchAll(/([\d.]+)px/g)].map(
            (match) => Number.parseFloat(match[1]),
          );
          const unique = [...new Set(stops)].sort((a, b) => a - b);
          return { left: rect.left, width: rect.width, start: unique[0] ?? -1, end: unique[1] ?? -1 };
        });

    // Default geometry: the band sits on column 80 of the 84 measure.
    const before = await bandOf(".editor-book__review .prose--book");
    expect(before.start).toBeGreaterThan(0);
    expect(Math.abs(before.start - (before.width / 84) * 80)).toBeLessThan(2);

    await ex(page, "set textwidth=62");
    await expect(page.locator("html")).toHaveCSS("--measure-reading", "62ch");

    // The prose box is now the 62 measure, narrower than the column:
    // the band must still paint, at the same absolute x from the text
    // start, beyond the box's right edge.
    const after = await bandOf(".editor-book__review .prose--book");
    expect(after.width).toBeLessThan(before.width);
    expect(Math.abs(after.left - before.left)).toBeLessThan(1);
    expect(Math.abs(after.start - before.start)).toBeLessThan(1);
    expect(after.start).toBeGreaterThan(after.width);

    // The biography band hangs from the same anchor and stays aligned
    // with the review band at the narrow measure too.
    const bio = await bandOf(".editor-book__author");
    expect(Math.abs(bio.left + bio.start - (after.left + after.start))).toBeLessThan(1);
    expect(Math.abs(bio.end - bio.start - (after.end - after.start))).toBeLessThan(1);
  });

  test("the colorcolumn layer stays off on mobile", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 800 });
    await openSite(page, BOOK_1984);
    const content = await page
      .locator(".prose--book")
      .first()
      .evaluate((element) => getComputedStyle(element, "::before").content);
    expect(content).toBe("none");
  });
});
