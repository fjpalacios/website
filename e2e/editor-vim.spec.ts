import { expect, test, type Page } from "./fixtures";

async function openHome(page: Page, theme: "dark" | "light" = "dark"): Promise<void> {
  await page.addInitScript((pinnedTheme) => {
    localStorage.setItem("theme", pinnedTheme);
    localStorage.setItem(
      "fjp-consent",
      JSON.stringify({ version: 1, analytics: false, videos: false, expiresAt: Date.now() + 24 * 60 * 60 * 1000 }),
    );
  }, theme);
  await page.goto("/es/");
  await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
}

test.describe("Vim furniture", () => {
  test("search is a Telescope prompt with marker, counter and keyboard travel", async ({ page }) => {
    await openHome(page);
    await page.locator("#search-toggle").click();
    const input = page.locator(".pagefind-ui__search-input");
    await expect(input).toBeVisible();
    await expect(input).toBeFocused();

    await expect(page.locator(".search-modal__prompt")).toHaveText(">");
    await expect(page.locator(".search-modal__prompt")).toBeVisible();

    await input.fill("Orwell");
    const results = page.locator(".pagefind-ui__result");
    await expect(results.first()).toBeVisible({ timeout: 10000 });
    const loaded = await results.count();
    expect(loaded).toBeGreaterThan(1);
    // The counter denominator is Pagefind's reported total, which
    // can exceed the first loaded page of results.
    const total = Number.parseInt((await page.locator(".pagefind-ui__message").textContent()) ?? "", 10);
    expect(total).toBeGreaterThanOrEqual(loaded);
    await expect(page.locator("[data-search-counter]")).toHaveText(`1/${total}`);
    await expect(results.first()).toHaveAttribute("aria-selected", "true");
    await expect(results.first()).toHaveClass(/search-modal__result--selected/);
    await expect(input).toHaveAttribute("aria-activedescendant", "search-result-0");

    await page.keyboard.press("ArrowDown");
    await expect(page.locator("[data-search-counter]")).toHaveText(`2/${total}`);
    await expect(results.nth(1)).toHaveAttribute("aria-selected", "true");
    await expect(input).toBeFocused();

    // Ctrl-j/Ctrl-k are the pair the browser lets the page keep;
    // the hint promises those, never Ctrl-n/Ctrl-p.
    await expect(page.locator(".search-modal__telescope-hint")).toHaveText("Flechas/Ctrl-j/k · Enter · Esc");
    await page.keyboard.press("Control+k");
    await expect(page.locator("[data-search-counter]")).toHaveText(`1/${total}`);
    await expect(input).toBeFocused();
    await page.keyboard.press("Control+j");
    await expect(page.locator("[data-search-counter]")).toHaveText(`2/${total}`);
    await expect(input).toBeFocused();
    await page.keyboard.press("ArrowUp");
    await expect(page.locator("[data-search-counter]")).toHaveText(`1/${total}`);

    await page.keyboard.press("ArrowUp");
    await expect(page.locator("[data-search-counter]")).toHaveText(`${loaded}/${total}`);

    const selectedHref = await results
      .nth(loaded - 1)
      .locator(".pagefind-ui__result-link")
      .getAttribute("href");
    await page.keyboard.press("Enter");
    await expect.poll(() => new URL(page.url()).pathname).toBe(new URL(selectedHref!, page.url()).pathname);
  });

  test("Escape closes search and returns focus to the toggle", async ({ page }) => {
    await openHome(page);
    await page.locator("#search-toggle").click();
    const input = page.locator(".pagefind-ui__search-input");
    await expect(input).toBeFocused();
    await input.fill("Orwell");
    await expect(page.locator(".pagefind-ui__result").first()).toBeVisible({ timeout: 10000 });
    await page.keyboard.press("Escape");
    await expect(page.locator("#searchModal")).toHaveAttribute("aria-hidden", "true");
    await expect(page.locator("#search-toggle")).toBeFocused();
  });

  test("copying text yanks it in the message line without stealing focus", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await openHome(page);
    await page.locator("#shell-buffer").focus();
    await page.evaluate(() => {
      const heading = document.querySelector("h1")!;
      const range = document.createRange();
      range.selectNodeContents(heading);
      const selection = window.getSelection()!;
      selection.removeAllRanges();
      selection.addRange(range);
    });
    await page.keyboard.press("Control+c");
    const message = page.locator("[data-editor-message]");
    await expect(message).toHaveText("1 line yanked");
    await expect(message).toHaveAttribute("data-visible", "true");
    await expect(page.locator("#shell-buffer")).toBeFocused();
    const transition = await message.evaluate((element) => getComputedStyle(element).transitionDuration);
    expect(Number.parseFloat(transition)).toBeLessThan(0.01);
  });

  test("copying a code block reports its yanked lines", async ({ page, context }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await openHome(page);
    await page.goto("/es/tutoriales/modulos-literales-y-metodos-de-array");
    const copyButton = page.locator(".code-copy-button").first();
    await expect(copyButton).toBeVisible({ timeout: 10000 });
    const codeLines = await copyButton.evaluate((button) => {
      const code = button.closest("pre")?.querySelector("code");
      const text = (code?.textContent ?? "").replace(/\n$/, "");
      return text ? text.split("\n").length : 0;
    });
    expect(codeLines).toBeGreaterThan(1);
    await copyButton.click();
    await expect(page.locator("[data-editor-message]")).toHaveText(`${codeLines} lines yanked`);
    const clipboard = await page.evaluate(() => navigator.clipboard.readText());
    expect(clipboard.replace(/\n$/, "").split("\n")).toHaveLength(codeLines);
  });

  test("yank follows every copy: multiline selection, feed address and cut", async ({ page }) => {
    await openHome(page);
    const message = page.locator("[data-editor-message]");

    // A selection spanning blocks counts the rows it covers.
    await page.evaluate(() => {
      const headings = document.querySelectorAll("main h1, main h2");
      const range = document.createRange();
      range.setStartBefore(headings[0]);
      range.setEndAfter(headings[1]);
      const selection = window.getSelection()!;
      selection.removeAllRanges();
      selection.addRange(range);
    });
    await page.keyboard.press("Control+c");
    await expect(message).toHaveText(/^[2-9]\d* lines yanked$/);

    // The feed address selects whole in one click; copying it yanks.
    await page.goto("/es/feeds/");
    const feedUrl = page.locator(".feeds-page__item-url").first();
    await expect(feedUrl).toContainText("/es/rss.xml");
    await feedUrl.click();
    await page.keyboard.press("Control+c");
    await expect(message).toHaveText("1 line yanked");

    // Cutting from the search prompt puts text on the clipboard too.
    await page.locator("#search-toggle").click();
    const input = page.locator(".pagefind-ui__search-input");
    await expect(input).toBeFocused();
    await input.fill("Orwell");
    await page.keyboard.press("Control+a");
    await page.keyboard.press("Control+x");
    await expect(input).toHaveValue("");
    await expect(message).toHaveText("1 line yanked");
  });

  test("yank counts the visual rows of a selection, not its copied text lines", async ({ page }) => {
    await openHome(page);
    await page.goto("/es/acerca-de/");
    const message = page.locator("[data-editor-message]");

    // Three whole paragraphs: the copied text holds five lines (the
    // paragraphs and the blank lines between them), while the screen
    // shows every wrapped row. The expected rows are measured from
    // the paragraphs themselves, grouping fragment tops per paragraph.
    const measured = await page.evaluate(() => {
      const paragraphs = [...document.querySelectorAll(".buffer-text > p")].slice(0, 3);
      const range = document.createRange();
      range.setStartBefore(paragraphs[0]);
      range.setEndAfter(paragraphs[2]);
      const selection = window.getSelection()!;
      selection.removeAllRanges();
      selection.addRange(range);
      const textLines = selection.toString().replace(/\n$/, "").split("\n").length;
      let visualRows = 0;
      for (const paragraph of paragraphs) {
        const tops: number[] = [];
        const walker = document.createTreeWalker(paragraph, NodeFilter.SHOW_TEXT);
        let node = walker.nextNode();
        while (node) {
          const fragment = document.createRange();
          fragment.selectNodeContents(node);
          for (const rect of fragment.getClientRects()) {
            if (rect.width > 0) tops.push(rect.top);
          }
          node = walker.nextNode();
        }
        tops.sort((a, b) => a - b);
        let rowTop = Number.NEGATIVE_INFINITY;
        for (const top of tops) {
          if (top - rowTop > 4) {
            visualRows += 1;
            rowTop = top;
          }
        }
      }
      return { textLines, visualRows };
    });
    expect(measured.textLines).toBe(5);
    expect(measured.visualRows).toBeGreaterThan(measured.textLines);
    await page.keyboard.press("Control+c");
    await expect(message).toHaveText(`${measured.visualRows} lines yanked`);

    // A partial line yanks one line, however long its paragraph runs.
    await page.evaluate(() => {
      const paragraph = document.querySelector(".buffer-text > p")!;
      const walker = document.createTreeWalker(paragraph, NodeFilter.SHOW_TEXT);
      let node = walker.nextNode() as Text | null;
      while (node && !node.data.includes("Francisco")) node = walker.nextNode() as Text | null;
      const start = node!.data.indexOf("Francisco");
      const range = document.createRange();
      range.setStart(node!, start);
      range.setEnd(node!, start + "Francisco".length);
      const selection = window.getSelection()!;
      selection.removeAllRanges();
      selection.addRange(range);
    });
    await page.keyboard.press("Control+c");
    await expect(message).toHaveText("1 line yanked");

    // Starting and ending mid-line counts the partial rows at both
    // ends and every whole row between them.
    const partialRows = await page.evaluate(() => {
      const paragraphs = [...document.querySelectorAll(".buffer-text > p")].slice(0, 3);
      const textNodeOf = (paragraph: Element, needle: string): { node: Text; offset: number } => {
        const walker = document.createTreeWalker(paragraph, NodeFilter.SHOW_TEXT);
        let node = walker.nextNode() as Text | null;
        while (node && !node.data.includes(needle)) node = walker.nextNode() as Text | null;
        return { node: node!, offset: node!.data.indexOf(needle) };
      };
      const start = textNodeOf(paragraphs[0], "Francisco");
      const end = textNodeOf(paragraphs[2], "trabajos");
      const range = document.createRange();
      range.setStart(start.node, start.offset);
      range.setEnd(end.node, end.offset);
      const selection = window.getSelection()!;
      selection.removeAllRanges();
      selection.addRange(range);
      const tops: number[] = [];
      const walker = document.createTreeWalker(range.commonAncestorContainer, NodeFilter.SHOW_TEXT);
      let node = walker.nextNode() as Text | null;
      while (node) {
        if (range.intersectsNode(node)) {
          const fragment = document.createRange();
          fragment.setStart(node, node === range.startContainer ? range.startOffset : 0);
          fragment.setEnd(node, node === range.endContainer ? range.endOffset : node.length);
          for (const rect of fragment.getClientRects()) {
            if (rect.width > 0) tops.push(rect.top);
          }
        }
        node = walker.nextNode() as Text | null;
      }
      tops.sort((a, b) => a - b);
      let rows = 0;
      let rowTop = Number.NEGATIVE_INFINITY;
      for (const top of tops) {
        if (top - rowTop > 4) {
          rows += 1;
          rowTop = top;
        }
      }
      return rows;
    });
    expect(partialRows).toBeGreaterThan(2);
    expect(partialRows).toBeLessThan(measured.visualRows);
    await page.keyboard.press("Control+c");
    await expect(message).toHaveText(`${partialRows} lines yanked`);
  });

  test("yank counts a blank code line inside a selection", async ({ page }) => {
    await openHome(page);
    await page.goto("/es/tutoriales/por-que-vim-filosofia-edicion-modal");
    const selected = await page.evaluate(() => {
      for (const pre of document.querySelectorAll("pre[data-language]")) {
        const lines = [...pre.querySelectorAll("[data-line]")];
        const blank = lines.findIndex(
          (line, index) => index > 0 && index < lines.length - 1 && (line.textContent ?? "").trim() === "",
        );
        if (blank === -1) continue;
        const trio = lines.slice(blank - 1, blank + 2);
        const lineHeight = Number.parseFloat(getComputedStyle(trio[0]).lineHeight);
        // Wrapped lines would render more rows than source lines;
        // this case is about the blank line, so keep to single rows.
        if (trio.some((line) => line.getBoundingClientRect().height > lineHeight * 1.1)) continue;
        trio[0].scrollIntoView({ block: "center" });
        const range = document.createRange();
        range.setStartBefore(trio[0]);
        range.setEndAfter(trio[2]);
        const selection = window.getSelection()!;
        selection.removeAllRanges();
        selection.addRange(range);
        return selection.toString();
      }
      return "";
    });
    expect(selected).not.toBe("");
    await page.keyboard.press("Control+c");
    await expect(page.locator("[data-editor-message]")).toHaveText("3 lines yanked");
  });

  test(":wq, ZZ and :q! on the pinned home buffer answer E37 and leave navigation intact", async ({ page }) => {
    await openHome(page);
    await page.locator("#shell-buffer").focus();
    const message = page.locator("[data-editor-message]");

    await page.keyboard.type(":wq");
    await expect(message).toHaveText(":wq");
    await page.keyboard.press("Enter");
    await expect(message).toContainText("E37: No write since last change");
    await expect(message).toHaveAttribute("data-kind", "error");

    await page.keyboard.type("ZZ");
    await expect(message).toContainText("E37");

    await page.keyboard.type(":q!");
    await page.keyboard.press("Enter");
    await expect(message).toContainText("E37");

    await page.keyboard.type(":q");
    await page.keyboard.press("Escape");
    await expect(message).toHaveAttribute("data-visible", "false");

    // The pane shortcuts still answer after the command line.
    await page.keyboard.press("G");
    await expect.poll(() => page.locator("#shell-buffer").evaluate((buffer) => buffer.scrollTop)).toBeGreaterThan(0);
    await page.keyboard.press("g");
    await page.keyboard.press("g");
    await expect.poll(() => page.locator("#shell-buffer").evaluate((buffer) => buffer.scrollTop)).toBe(0);
  });

  test("typing a command inside search stays search text", async ({ page }) => {
    await openHome(page);
    await page.locator("#search-toggle").click();
    const input = page.locator(".pagefind-ui__search-input");
    await expect(input).toBeFocused();
    await page.keyboard.type(":wq");
    await expect(input).toHaveValue(":wq");
    await expect(page.locator("[data-editor-message]")).not.toContainText("E37");
  });

  test("every buffer ends with tildes, and print drops them", async ({ page }) => {
    await openHome(page);
    for (const path of ["/es/", "/es/libros", "/es/acerca-de", "/es/no-existe-esta-pagina"]) {
      await page.goto(path);
      const eof = page.locator(".buffer-eof:visible");
      await expect(eof, path).toHaveCount(1);
      await expect(eof.locator("span")).toHaveText([
        "<!-- vim: set filetype=markdown commentstring=<!--\\ %s\\ --\\> expandtab shiftwidth=2 readonly: -->",
        "~",
        "~",
        "~",
      ]);
      await expect(eof).toHaveAttribute("aria-hidden", "true");
    }
    await page.emulateMedia({ media: "print" });
    await expect(page.locator(".buffer-eof:visible")).toHaveCount(0);
    await page.emulateMedia({ media: "screen" });
    await page.goto("/es/cv/");
    await expect(page.locator(".buffer-eof:visible")).toHaveCount(1);
    await page.emulateMedia({ media: "print" });
    await expect(page.locator(".buffer-eof:visible")).toHaveCount(0);
  });

  test(":colorscheme switches, names the current one and answers E185", async ({ page }) => {
    await openHome(page);
    await page.locator("#shell-buffer").focus();
    const message = page.locator("[data-editor-message]");

    await page.keyboard.type(":colorscheme");
    await page.keyboard.press("Enter");
    await expect(message).toHaveText("fjp-dark");
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");

    await page.keyboard.type(":colorscheme fjp-light");
    await page.keyboard.press("Enter");
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    await expect(message).toHaveText(":colorscheme fjp-light");
    expect(await page.evaluate(() => localStorage.getItem("theme"))).toBe("light");

    await page.keyboard.type(":colorscheme");
    await page.keyboard.press("Enter");
    await expect(message).toHaveText("fjp-light");

    await page.keyboard.type(":colorscheme tokyonight");
    await page.keyboard.press("Enter");
    await expect(message).toHaveText("E185: Cannot find color scheme 'tokyonight'");
    await expect(message).toHaveAttribute("data-kind", "error");
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");

    await page.keyboard.type(":colo fjp-dark");
    await page.keyboard.press("Enter");
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await expect(message).toHaveText(":colorscheme fjp-dark");
  });

  test(":colorscheme obeys the shortcuts switch, and the help keeps the eggs hidden", async ({ page }) => {
    await openHome(page);
    await page.locator("#shell-buffer").focus();
    await page.keyboard.press("?");
    const dialog = page.locator(".editor-statusline__shortcut-dialog");
    await expect(dialog).toBeVisible();
    // Search and section navigation are documented; the other Vim
    // eggs stay discoverable instead of documented.
    await expect(dialog).toContainText("Ctrl/Cmd-K");
    await expect(dialog).toContainText("Abrir el buscador");
    await expect(dialog).toContainText(":sección");
    await expect(dialog).toContainText("Ir a una sección");
    await expect(dialog).not.toContainText(":wq");
    await expect(dialog).not.toContainText(":q");
    await expect(dialog).not.toContainText("Ctrl-j/k");
    await expect(dialog).not.toContainText(":colorscheme");
    await expect(dialog).not.toContainText("yank");
    await expect(dialog).not.toContainText("Ctrl-n");

    await page.keyboard.press("Escape");
    await page.goto("/en/");
    await page.locator("#shell-buffer").focus();
    await page.keyboard.press("?");
    await expect(dialog).toBeVisible();
    await expect(dialog).toContainText(":section");
    await expect(dialog).toContainText("Go to a section");
    await expect(dialog).not.toContainText(":wq");
    await expect(dialog).not.toContainText(":q");
    await expect(dialog).not.toContainText(":colorscheme");
    await expect(dialog).not.toContainText("yank");

    await page.locator(".editor-statusline__shortcuts").click();
    await expect(page.locator(".editor-statusline__shortcuts")).toHaveAttribute("aria-pressed", "false");
    await page.keyboard.press("Escape");
    await page.locator("#shell-buffer").focus();
    await page.keyboard.type(":colorscheme fjp-light");
    await page.keyboard.press("Enter");
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await expect(page.locator("[data-editor-message]")).not.toContainText("fjp-light");
  });

  test("the ex command line recalls history with arrows and completes with Tab", async ({ page }) => {
    await openHome(page);
    await page.locator("#shell-buffer").focus();
    const message = page.locator("[data-editor-message]");

    for (const command of [":wq", ":colorscheme fjp-light", ":q"]) {
      await page.keyboard.type(command);
      await page.keyboard.press("Enter");
    }
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");

    // ArrowUp walks the executed commands newest first and stops at
    // the oldest; ArrowDown walks back to the empty draft.
    await page.keyboard.type(":");
    await page.keyboard.press("ArrowUp");
    await expect(message).toHaveText(":q");
    await page.keyboard.press("ArrowUp");
    await expect(message).toHaveText(":colorscheme fjp-light");
    await page.keyboard.press("ArrowUp");
    await expect(message).toHaveText(":wq");
    await page.keyboard.press("ArrowUp");
    await expect(message).toHaveText(":wq");
    await page.keyboard.press("ArrowDown");
    await expect(message).toHaveText(":colorscheme fjp-light");
    await page.keyboard.press("ArrowDown");
    await expect(message).toHaveText(":q");
    await page.keyboard.press("ArrowDown");
    await expect(message).toHaveText(":");
    await page.keyboard.press("Escape");

    // A typed prefix narrows recall, and ArrowDown returns to it.
    await page.keyboard.type(":col");
    await page.keyboard.press("ArrowUp");
    await expect(message).toHaveText(":colorscheme fjp-light");
    await page.keyboard.press("ArrowDown");
    await expect(message).toHaveText(":col");
    await page.keyboard.press("Escape");

    // Tab lands on the shared prefix first, then cycles candidates.
    await page.keyboard.type(":col");
    await page.keyboard.press("Tab");
    await expect(message).toHaveText(":colo");
    await page.keyboard.press("Tab");
    await expect(message).toHaveText(":colorscheme");
    await page.keyboard.press("Tab");
    await expect(message).toHaveText(":colo");
    await page.keyboard.press("Shift+Tab");
    await expect(message).toHaveText(":colorscheme");
    await page.keyboard.press("Escape");

    // Scheme names complete after colorscheme, cycling both.
    await page.keyboard.type(":colorscheme fjp-");
    await page.keyboard.press("Tab");
    await expect(message).toHaveText(":colorscheme fjp-dark");
    await page.keyboard.press("Tab");
    await expect(message).toHaveText(":colorscheme fjp-light");
    await page.keyboard.press("Enter");
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");

    // An exact name with a longer sibling steps to the sibling, and
    // an unknown prefix completes to nothing.
    await page.keyboard.type(":q");
    await page.keyboard.press("Tab");
    await expect(message).toHaveText(":q!");
    await page.keyboard.press("Tab");
    await expect(message).toHaveText(":q");
    await page.keyboard.press("Escape");
    await page.keyboard.type(":zzz");
    await page.keyboard.press("Tab");
    await expect(message).toHaveText(":zzz");
    await page.keyboard.press("Escape");
    await expect(message).toHaveAttribute("data-visible", "false");
  });

  test("changing theme names its colorscheme", async ({ page }) => {
    await openHome(page);
    await page.locator("#theme-toggle").click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    await expect(page.locator("[data-editor-message]")).toHaveText(":colorscheme fjp-light");
    await page.locator("#theme-toggle").click();
    await expect(page.locator("[data-editor-message]")).toHaveText(":colorscheme fjp-dark");
  });

  test("the statusline mode wears its mode colour", async ({ page }) => {
    await openHome(page);
    const mode = page.locator(".editor-statusline__mode");
    await expect(mode).toHaveText("NORMAL");
    await expect(mode).toHaveAttribute("data-editor-mode", "normal");
    const background = (): Promise<string> => mode.evaluate((element) => getComputedStyle(element).backgroundColor);
    expect(await background()).toBe("rgb(239, 187, 53)");
    await mode.evaluate((element) => element.setAttribute("data-editor-mode", "insert"));
    expect(await background()).toBe("rgb(166, 226, 46)");
    await mode.evaluate((element) => element.setAttribute("data-editor-mode", "visual"));
    expect(await background()).toBe("rgb(199, 146, 234)");
  });

  test("the furniture fits a phone", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await openHome(page);
    await expect(page.locator(".buffer-eof:visible")).toHaveCount(1);
    await page.locator("#search-toggle").click();
    const input = page.locator(".pagefind-ui__search-input");
    await expect(input).toBeVisible();
    await input.fill("Orwell");
    await expect(page.locator(".pagefind-ui__result").first()).toBeVisible({ timeout: 10000 });
    await expect(page.locator("[data-search-counter]")).toBeVisible();
    const dialog = await page.locator(".search-modal__content").boundingBox();
    expect(dialog!.x).toBeGreaterThanOrEqual(0);
    expect(dialog!.x + dialog!.width).toBeLessThanOrEqual(390);
  });
});
