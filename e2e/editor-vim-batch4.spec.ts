import { expect, test, type Page } from "./fixtures";

async function seed(page: Page): Promise<void> {
  await page.addInitScript(() => {
    localStorage.setItem("theme", "dark");
    localStorage.setItem(
      "fjp-consent",
      JSON.stringify({ version: 1, analytics: false, videos: false, expiresAt: Date.now() + 24 * 60 * 60 * 1000 }),
    );
  });
}

async function openHome(page: Page): Promise<void> {
  await seed(page);
  await page.goto("/es/");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.locator("#shell-buffer").focus();
}

async function ex(page: Page, command: string): Promise<void> {
  await page.keyboard.type(`:${command}`);
  await page.keyboard.press("Enter");
}

const railFile = (href: string): string => `[data-shell-rail] .editor-explorer__file[href="${href}"]`;

test.describe("Vim batch four: buffer list, foldcolumn, gf, half scroll and ruler", () => {
  test(":ls lists the open buffers with %a and #, and its names navigate after client navigation", async ({ page }) => {
    await openHome(page);
    // Arrive at Libros by client navigation, the way a reader does,
    // so the panel opens over a swapped DOM, not a fresh load.
    await page.locator(railFile("/es/libros")).click();
    await expect(page).toHaveURL(/\/es\/libros\/?$/);
    await page.locator("#shell-buffer").focus();

    await ex(page, "ls");
    const panel = page.locator("[data-vim-panel]");
    await expect(panel).toHaveAttribute("data-visible", "true");
    await expect(page.locator("[data-vim-panel-title]")).toHaveText(":ls");
    const output = page.locator("[data-vim-panel-output]");
    await expect(output).toContainText('1 #  "inicio.md" — inicio');
    await expect(output).toContainText('5 %a "libros.md" — Libros');
    await expect(output).toContainText('"tutoriales.md" — Tutoriales');

    await output.locator('a[href="/es/tutoriales"]').click();
    await expect(page).toHaveURL(/\/es\/tutoriales\/?$/);
    await expect(panel).toHaveAttribute("data-visible", "false");
  });

  test("the foldcolumn toggles a fold by mouse and stays in sync with zM/zR", async ({ page }) => {
    await seed(page);
    await page.goto("/es/libros/estadisticas/");
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    const rows = page.locator(".editor-book-stats__rows").first();
    await expect(rows).toBeVisible();
    // The heading of the first stats section owns those rows: it is
    // the fold unit zc would close at the reading line.
    const heading = page.locator(".editor-book-stats__section").first().locator("h2");
    const textStart = (): Promise<number> =>
      heading.evaluate((element) => {
        const range = document.createRange();
        range.selectNodeContents(element);
        return range.getClientRects()[0]?.x ?? -1;
      });

    // The first pointer down in the buffer loads the extras, which
    // paint the column; the heading text must not move a pixel for it.
    const before = await textStart();
    await rows.dispatchEvent("pointerdown");
    const toggle = heading.locator("[data-fold-toggle]");
    await expect(toggle).toBeVisible();
    await expect(toggle).toHaveText("-");
    expect(await textStart()).toBe(before);

    await toggle.click();
    await expect(rows).toBeHidden();
    await expect(toggle).toHaveText("+");
    await toggle.click();
    await expect(rows).toBeVisible();
    await expect(toggle).toHaveText("-");

    await page.locator("#shell-buffer").focus();
    await page.keyboard.type("zM");
    await expect(toggle).toHaveText("+");
    await page.keyboard.type("zR");
    await expect(toggle).toHaveText("-");
  });

  test("gf follows the focused explorer file and a selected .md name, and answers E446 otherwise", async ({ page }) => {
    await openHome(page);
    await page.locator(railFile("/es/libros")).focus();
    await page.keyboard.press("g");
    await page.keyboard.press("f");
    await expect(page).toHaveURL(/\/es\/libros\/?$/);

    // Back home by client navigation, then select the tab's own
    // file name as text: gf opens the buffer it names.
    await page.locator(railFile("/es")).click();
    await expect(page).toHaveURL(/\/es\/?$/);
    await page.locator("#shell-buffer").focus();
    await page.evaluate(() => {
      const tab = document.querySelector('.editor-toolbar__tabs a[href="/es/tutoriales"]');
      if (!tab) throw new Error("tutorials tab missing");
      const range = document.createRange();
      range.selectNodeContents(tab);
      const selection = window.getSelection();
      selection?.removeAllRanges();
      selection?.addRange(range);
    });
    await page.keyboard.press("g");
    await page.keyboard.press("f");
    await expect(page).toHaveURL(/\/es\/tutoriales\/?$/);

    await page.locator("#shell-buffer").focus();
    await page.evaluate(() => window.getSelection()?.removeAllRanges());
    await page.keyboard.press("g");
    await page.keyboard.press("f");
    await expect(page.locator("[data-editor-message]")).toHaveText("E446: No file name under cursor");
  });

  test("Ctrl-d and Ctrl-u scroll the reading buffer half a window", async ({ page }) => {
    await seed(page);
    await page.goto("/es/tutoriales/el-event-loop-el-modelo-mental/");
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    const buffer = page.locator("#shell-buffer");
    await buffer.focus();
    const metrics = await buffer.evaluate((element) => ({
      top: element.scrollTop,
      half: Math.floor(element.clientHeight / 2),
      scrollable: element.scrollHeight > element.clientHeight,
    }));
    expect(metrics.scrollable).toBe(true);
    expect(metrics.top).toBe(0);

    await page.keyboard.press("Control+d");
    await expect.poll(() => buffer.evaluate((element) => element.scrollTop)).toBeGreaterThan(metrics.half - 2);
    const afterDown = await buffer.evaluate((element) => element.scrollTop);
    expect(Math.abs(afterDown - metrics.half)).toBeLessThanOrEqual(2);

    await page.keyboard.press("Control+u");
    await expect.poll(() => buffer.evaluate((element) => element.scrollTop)).toBeLessThanOrEqual(2);
  });

  test("the statusline ruler reads Top, a percentage and Bot, and hides on mobile", async ({ page }) => {
    await openHome(page);
    const ruler = page.locator("[data-editor-ruler]");
    await expect(ruler).toHaveText("Top");
    const buffer = page.locator("#shell-buffer");
    await buffer.evaluate((element) => {
      element.scrollTop = Math.floor((element.scrollHeight - element.clientHeight) / 2);
    });
    await expect(ruler).toHaveText(/^\d+%$/);
    await buffer.evaluate((element) => {
      element.scrollTop = element.scrollHeight;
    });
    await expect(ruler).toHaveText("Bot");

    await page.setViewportSize({ width: 375, height: 667 });
    await expect(ruler).toBeHidden();
  });

  test("the ruler leads the encoding group with its own separator, and Markdown never moves", async ({ page }) => {
    await seed(page);
    await page.goto("/es/tutoriales/el-event-loop-el-modelo-mental/");
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    const ruler = page.locator("[data-editor-ruler]");
    const encoding = page.locator(".editor-statusline__encoding");
    const buffer = page.locator("#shell-buffer");
    await buffer.focus();

    // The ruler sits left of Markdown and carries the group's
    // middot after its value, at the group's own spacing.
    const separator = await ruler.evaluate((element) => getComputedStyle(element, "::after").content);
    expect(separator).toContain("·");
    const rulerBox = await ruler.boundingBox();
    const encodingBox = await encoding.boundingBox();
    expect(rulerBox).not.toBeNull();
    expect(encodingBox).not.toBeNull();
    expect(rulerBox!.x + rulerBox!.width).toBeLessThanOrEqual(encodingBox!.x);

    // The invariance Javi asked for: whatever the ruler shows —
    // Top, a short percentage, a long one, Bot — the encoding
    // segment starts at the exact same x.
    const markdownX = async (): Promise<number> => {
      const box = await encoding.boundingBox();
      if (!box) throw new Error("encoding segment missing");
      return box.x;
    };
    const scrollTo = (ratio: number): Promise<void> =>
      buffer.evaluate((element, r) => {
        element.scrollTop = Math.floor((element.scrollHeight - element.clientHeight) * r);
      }, ratio);

    await expect(ruler).toHaveText("Top");
    const atTop = await markdownX();
    await scrollTo(0.09);
    await expect(ruler).toHaveText(/^\d%$/);
    expect(await markdownX()).toBe(atTop);
    await scrollTo(0.5);
    await expect(ruler).toHaveText(/^\d\d%$/);
    expect(await markdownX()).toBe(atTop);
    await scrollTo(1);
    await expect(ruler).toHaveText("Bot");
    expect(await markdownX()).toBe(atTop);
  });
});
