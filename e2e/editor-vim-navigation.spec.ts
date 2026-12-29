import { expect, test, type Page } from "./fixtures";

async function openHome(page: Page): Promise<void> {
  await page.addInitScript(() => {
    localStorage.setItem("theme", "dark");
    localStorage.setItem(
      "fjp-consent",
      JSON.stringify({ version: 1, analytics: false, videos: false, expiresAt: Date.now() + 24 * 60 * 60 * 1000 }),
    );
  });
  await page.goto("/es/");
}

const tabNames = (page: Page): Promise<string[]> =>
  page.locator(".editor-toolbar__tabs a").evaluateAll((links) => links.map((link) => link.textContent?.trim() ?? ""));

test.describe("Vim navigation furniture", () => {
  test("the bufferline opens visited sections, closes tabs and persists", async ({ page }) => {
    await openHome(page);
    await expect(page.locator(".editor-toolbar__tabs a")).toHaveCount(5);
    expect(await tabNames(page)).toEqual([
      "inicio.md",
      "experiencia.md",
      "publicaciones.md",
      "tutoriales.md",
      "libros.md",
    ]);

    // Closing a background buffer keeps the reader where they are.
    await page.getByRole("button", { name: "Cerrar búfer libros.md" }).click();
    await expect(page.locator("[data-editor-message]")).toHaveText(":bdelete libros.md");
    await expect(page).toHaveURL(/\/es\/$/);
    expect(await tabNames(page)).not.toContain("libros.md");

    // The closed line survives a reload; visiting a section opens it.
    await page.reload();
    expect(await tabNames(page)).not.toContain("libros.md");
    await page.goto("/es/autores/");
    const authors = page.locator(".editor-toolbar__tabs a", { hasText: "autores.md" });
    await expect(authors).toHaveAttribute("aria-current", "page");
    expect(await tabNames(page)).toContain("autores.md");

    // Closing the active buffer lands on its neighbour, and the
    // bdelete notice is still readable there instead of flashing
    // during the switch; it then leaves on the message timing.
    await page.getByRole("button", { name: "Cerrar búfer autores.md" }).click();
    await expect.poll(() => new URL(page.url()).pathname).toBe("/es/tutoriales");
    expect(await tabNames(page)).not.toContain("autores.md");
    const message = page.locator("[data-editor-message]");
    await expect(message).toHaveText(":bdelete autores.md");
    await expect(message).toHaveAttribute("data-visible", "true");
    await expect(message).toHaveAttribute("data-visible", "false", { timeout: 5000 });
  });

  test(":q closes the current buffer, :q! announces it, pinned buffers answer E37", async ({ page }) => {
    await openHome(page);
    const message = page.locator("[data-editor-message]");

    // Home and experience are pinned: the E37 joke, grace included.
    await page.locator("#shell-buffer").focus();
    await page.keyboard.type(":q");
    await page.keyboard.press("Enter");
    await expect(message).toHaveText("E37: No write since last change (add ! to override)");
    await page.keyboard.type(":q!");
    await page.keyboard.press("Enter");
    await expect(message).toContainText("ni con !, este búfer se queda");
    await page.goto("/es/#home-experience-buffer");
    await page.locator("#shell-buffer").focus();
    await page.keyboard.type(":q");
    await page.keyboard.press("Enter");
    await expect(message).toContainText("E37");
    expect(await tabNames(page)).toContain("inicio.md");
    expect(await tabNames(page)).toContain("experiencia.md");

    // A closable buffer: :wq still has nowhere to write, :q closes
    // it silently and lands on the neighbour.
    await page.goto("/es/libros/");
    await page.locator("#shell-buffer").focus();
    await page.keyboard.type(":wq");
    await page.keyboard.press("Enter");
    await expect(message).toContainText("E37");
    await expect(page).toHaveURL(/\/es\/libros\/?$/);
    await page.keyboard.type(":q");
    await page.keyboard.press("Enter");
    await expect.poll(() => new URL(page.url()).pathname).toBe("/es/tutoriales");
    expect(await tabNames(page)).not.toContain("libros.md");
    await expect(message).toHaveAttribute("data-visible", "false");

    // :q! closes the same way and announces the bdelete on landing.
    await page.locator("#shell-buffer").focus();
    await page.keyboard.type(":q!");
    await page.keyboard.press("Enter");
    await expect.poll(() => new URL(page.url()).pathname).toBe("/es/publicaciones");
    expect(await tabNames(page)).not.toContain("tutoriales.md");
    await expect(message).toHaveText(":bdelete tutoriales.md");
    await expect(message).toHaveAttribute("data-visible", "true");

    // History recalls the quit and Tab still completes q to q!.
    await page.locator("#shell-buffer").focus();
    await page.keyboard.type(":");
    await page.keyboard.press("ArrowUp");
    await expect(message).toHaveText(":q!");
    await page.keyboard.press("Escape");
    await page.keyboard.type(":q");
    await page.keyboard.press("Tab");
    await expect(message).toHaveText(":q!");
    await page.keyboard.press("Escape");
  });

  test("the bufferline evicts the least recently visited section past its cap", async ({ page }) => {
    await openHome(page);
    for (const path of [
      "/es/autores/",
      "/es/acerca-de/",
      "/es/feeds/",
      "/es/categorias/",
      "/es/generos/",
      "/es/editoriales/",
    ]) {
      await page.goto(path);
    }
    const names = await tabNames(page);
    // Two pinned home buffers plus eight section buffers at most.
    expect(names).toHaveLength(10);
    expect(names).toContain("editoriales.md");
    expect(names).not.toContain("publicaciones.md");
    await expect(page.locator(".editor-toolbar__tabs a", { hasText: "editoriales.md" })).toHaveAttribute(
      "aria-current",
      "page",
    );
  });

  test("without script the static tabs stand alone", async ({ browser }) => {
    const context = await browser.newContext({ javaScriptEnabled: false });
    const page = await context.newPage();
    await page.goto("/es/");
    await expect(page.locator(".editor-toolbar__tabs a")).toHaveCount(5);
    await expect(page.locator(".editor-toolbar__tab-close:visible")).toHaveCount(0);
    await context.close();
  });

  test("ex commands navigate by section name and file", async ({ page }) => {
    await openHome(page);
    await page.locator("#shell-buffer").focus();
    const message = page.locator("[data-editor-message]");

    await page.keyboard.type(":libros");
    await page.keyboard.press("Enter");
    await expect.poll(() => new URL(page.url()).pathname).toBe("/es/libros");
    await expect(page.locator(".editor-toolbar__tabs a", { hasText: "libros.md" })).toHaveAttribute(
      "aria-current",
      "page",
    );

    await page.locator("#shell-buffer").focus();
    await page.keyboard.type(":e autores.md");
    await page.keyboard.press("Enter");
    await expect.poll(() => new URL(page.url()).pathname).toBe("/es/autores");

    await page.locator("#shell-buffer").focus();
    await page.keyboard.type(":cv");
    await page.keyboard.press("Enter");
    await expect.poll(() => new URL(page.url()).pathname).toBe("/es/cv/");

    await page.locator(".cv__buffer").focus();
    await page.keyboard.type(":inicio");
    await page.keyboard.press("Enter");
    await expect.poll(() => new URL(page.url()).pathname).toBe("/es/");

    // Tab completes section names and :e files; unknown names answer E492/E484.
    await page.locator("#shell-buffer").focus();
    await page.keyboard.type(":lib");
    await page.keyboard.press("Tab");
    await expect(message).toHaveText(":libros");
    await page.keyboard.press("Escape");
    await page.keyboard.type(":e aut");
    await page.keyboard.press("Tab");
    await expect(message).toHaveText(":e autores.md");
    await page.keyboard.press("Escape");
    await page.keyboard.type(":frobnicate");
    await page.keyboard.press("Enter");
    await expect(message).toHaveText("E492: Not an editor command: frobnicate");
    await expect(page).toHaveURL(/\/es\/$/);
    await page.keyboard.type(":e no-existe.md");
    await page.keyboard.press("Enter");
    await expect(message).toContainText("E484");
  });

  test("the statusline mode follows typing and selection", async ({ page }) => {
    await openHome(page);
    const mode = page.locator(".editor-statusline__mode");
    const background = (): Promise<string> => mode.evaluate((element) => getComputedStyle(element).backgroundColor);
    await expect(mode).toHaveText("NORMAL");
    expect(await background()).toBe("rgb(239, 187, 53)");

    await page.locator("#search-toggle").click();
    await expect(page.locator(".pagefind-ui__search-input")).toBeFocused();
    await expect(mode).toHaveText("INSERT");
    await expect(mode).toHaveAttribute("data-editor-mode", "insert");
    expect(await background()).toBe("rgb(166, 226, 46)");

    await page.keyboard.press("Escape");
    await expect(mode).toHaveText("NORMAL");

    await page.evaluate(() => {
      const heading = document.querySelector("h1")!;
      const range = document.createRange();
      range.selectNodeContents(heading);
      const selection = window.getSelection()!;
      selection.removeAllRanges();
      selection.addRange(range);
    });
    await expect(mode).toHaveText("VISUAL");
    await expect(mode).toHaveAttribute("data-editor-mode", "visual");
    expect(await background()).toBe("rgb(199, 146, 234)");

    await page.evaluate(() => window.getSelection()?.removeAllRanges());
    await expect(mode).toHaveText("NORMAL");
  });

  test("reading prose wears the colorcolumn and no line-number gutter", async ({ page }) => {
    await openHome(page);

    // The wash sits on the eightieth of the eighty-four columns,
    // on every prose block of the kind (a book has two).
    const expectColorcolumn = async (selector: string): Promise<void> => {
      const blocks = await page.locator(selector).evaluateAll((elements) =>
        elements.map((element) => ({
          stops: [...getComputedStyle(element, "::before").backgroundImage.matchAll(/([\d.]+)px/g)].map((match) =>
            Number.parseFloat(match[1]),
          ),
          width: element.getBoundingClientRect().width,
        })),
      );
      expect(blocks.length).toBeGreaterThan(0);
      for (const { stops, width } of blocks) {
        const expected = (width / 84) * 80;
        expect(stops.some((stop) => Math.abs(stop - expected) < 2)).toBe(true);
      }
    };

    await page.goto("/es/publicaciones/historia-de-la-informatica-1");
    await expect(page.locator(".prose__gutter")).toHaveCount(0);
    await expect(page.locator("[data-line-numbers]")).toHaveCount(0);
    await expectColorcolumn(".prose--article");

    await page.goto("/es/libros/1984-de-george-orwell");
    await expect(page.locator(".prose__gutter")).toHaveCount(0);
    await expectColorcolumn(".prose--book");

    await page.goto("/es/tutoriales/primeros-pasos-con-git/");
    await expect(page.locator(".prose__gutter")).toHaveCount(0);
    await expectColorcolumn(".prose--tutorial");

    // Furniture stays off paper.
    await page.emulateMedia({ media: "print" });
    const printed = await page
      .locator(".prose--tutorial")
      .evaluate((element) => getComputedStyle(element, "::before").content);
    expect(printed).toBe("none");
    await page.emulateMedia({ media: "screen" });
  });

  test("home wears the block cursor and every buffer ends with a modeline", async ({ page }) => {
    await openHome(page);
    const cursor = page.locator("[data-editor-cursor]");
    await expect(cursor).toBeVisible();
    await expect(cursor).toHaveAttribute("aria-hidden", "true");
    expect(await cursor.evaluate((element) => getComputedStyle(element).animationName)).toContain("cursor-blink");
    await page.emulateMedia({ reducedMotion: "reduce" });
    expect(await cursor.evaluate((element) => getComputedStyle(element).animationName)).toBe("none");
    await page.emulateMedia({ reducedMotion: "no-preference" });

    const modeline = page.locator(".buffer-eof__modeline:visible");
    await expect(modeline).toHaveCount(1);
    await expect(modeline).toHaveText(
      "<!-- vim: set filetype=markdown commentstring=<!--\\ %s\\ --\\> expandtab shiftwidth=2 readonly: -->",
    );

    // Reading buffers wear the wider modeline: their prose reads on the
    // 84ch measure with the colorcolumn wash on column 80.
    for (const path of [
      "/es/publicaciones/historia-de-la-informatica-1",
      "/es/libros/1984-de-george-orwell",
      "/es/tutoriales/primeros-pasos-con-git/",
      // Privacy reads on the same measure: its prose is article prose.
      "/es/privacidad/",
    ]) {
      await page.goto(path);
      const readingModeline = page.locator(".buffer-eof__modeline:visible");
      await expect(readingModeline, path).toHaveCount(1);
      await expect(readingModeline, path).toHaveText(
        "<!-- vim: set filetype=markdown commentstring=<!--\\ %s\\ --\\> textwidth=84 colorcolumn=80 expandtab shiftwidth=2 readonly: -->",
      );
    }
    await page.goto("/es/");
    await page.emulateMedia({ media: "print" });
    await expect(page.locator(".buffer-eof:visible")).toHaveCount(0);
    await expect(page.locator("[data-editor-cursor]:visible")).toHaveCount(0);
    await page.emulateMedia({ media: "screen" });

    // The CV sheet keeps neither cursor nor modeline on paper.
    await page.goto("/es/cv/");
    await expect(page.locator("[data-editor-cursor]")).toHaveCount(0);
    await page.emulateMedia({ media: "print" });
    await expect(page.locator(".buffer-eof:visible")).toHaveCount(0);
  });

  const bufferTab = (page: Page, file: string) => page.locator(".editor-toolbar__tabs a", { hasText: file });
  const pathname = (page: Page): string => new URL(page.url()).pathname.replace(/\/$/, "") || "/";
  const storedBufferline = (page: Page): Promise<{ details?: Record<string, string> }> =>
    page.evaluate(
      () => JSON.parse(localStorage.getItem("editor-bufferline") ?? "{}") as { details?: Record<string, string> },
    );

  test("a section buffer remembers its last detail across tab switches", async ({ page }) => {
    const book = "/es/libros/el-amante-japones-de-isabel-allende";
    const tutorial = "/es/tutoriales/primeros-pasos-con-git";
    const post = "/es/publicaciones/historia-de-la-informatica-1";
    await openHome(page);

    await page.goto(`${book}/`);
    await bufferTab(page, "tutoriales.md").click();
    await expect.poll(() => pathname(page)).toBe("/es/tutoriales");
    await bufferTab(page, "libros.md").click();
    await expect.poll(() => pathname(page)).toBe(book);
    await expect(bufferTab(page, "libros.md")).toHaveAttribute("aria-current", "page");
    await expect(bufferTab(page, "libros.md")).toHaveAttribute("href", book);

    await page.goto(`${tutorial}/`);
    await bufferTab(page, "publicaciones.md").click();
    await expect.poll(() => pathname(page)).toBe("/es/publicaciones");
    await page.goto(post);
    await bufferTab(page, "libros.md").click();
    await expect.poll(() => pathname(page)).toBe(book);
    await bufferTab(page, "tutoriales.md").click();
    await expect.poll(() => pathname(page)).toBe(tutorial);
    await bufferTab(page, "publicaciones.md").click();
    await expect.poll(() => pathname(page)).toBe(post);

    // The remembered details persist between visits.
    await page.reload();
    await bufferTab(page, "libros.md").click();
    await expect.poll(() => pathname(page)).toBe(book);

    // gt and gT land on the remembered detail, not the index.
    await page.locator("#shell-buffer").focus();
    await page.keyboard.press("g");
    await page.keyboard.press("Shift+t");
    await expect.poll(() => pathname(page)).toBe(tutorial);
    await expect(bufferTab(page, "tutoriales.md")).toHaveAttribute("aria-current", "page");
    await page.locator("#shell-buffer").focus();
    await page.keyboard.press("g");
    await page.keyboard.press("t");
    await expect.poll(() => pathname(page)).toBe(book);

    // Opening the index itself makes the index the buffer content again.
    await page.locator('[data-shell-rail] [data-buffer-section="books"]').click();
    await expect.poll(() => pathname(page)).toBe("/es/libros");
    await bufferTab(page, "tutoriales.md").click();
    await expect.poll(() => pathname(page)).toBe(tutorial);
    await expect(bufferTab(page, "libros.md")).toHaveAttribute("href", "/es/libros");
    await bufferTab(page, "libros.md").click();
    await expect.poll(() => pathname(page)).toBe("/es/libros");
  });

  test("closing a buffer forgets its detail and :q lands on the neighbour detail", async ({ page }) => {
    const book = "/es/libros/el-amante-japones-de-isabel-allende";
    const tutorial = "/es/tutoriales/primeros-pasos-con-git";
    await openHome(page);
    await page.goto(`${book}/`);
    await page.goto(`${tutorial}/`);
    await bufferTab(page, "libros.md").click();
    await expect.poll(() => pathname(page)).toBe(book);

    // The cross on a background buffer forgets its detail at once.
    await page.getByRole("button", { name: "Cerrar búfer tutoriales.md" }).click();
    await expect.poll(() => pathname(page)).toBe(book);
    expect(await tabNames(page)).not.toContain("tutoriales.md");
    const afterClose = await storedBufferline(page);
    expect(afterClose.details?.tutorials).toBeUndefined();
    expect(afterClose.details?.books).toBe(book);
    await page.goto("/es/tutoriales/");
    await expect(bufferTab(page, "tutoriales.md")).toHaveAttribute("href", "/es/tutoriales");
    await bufferTab(page, "libros.md").click();
    await expect.poll(() => pathname(page)).toBe(book);

    // :q on the book closes it, forgets it and lands on the tutorial
    // detail its neighbour buffer still holds.
    await page.goto(`${tutorial}/`);
    await bufferTab(page, "libros.md").click();
    await expect.poll(() => pathname(page)).toBe(book);
    await page.locator("#shell-buffer").focus();
    await page.keyboard.type(":q");
    await page.keyboard.press("Enter");
    await expect.poll(() => pathname(page)).toBe(tutorial);
    expect(await tabNames(page)).not.toContain("libros.md");
    const afterQuit = await storedBufferline(page);
    expect(afterQuit.details?.books).toBeUndefined();
    expect(afterQuit.details?.tutorials).toBe(tutorial);
  });

  test("a remembered detail from the other language falls back to the index", async ({ page }) => {
    await openHome(page);
    await page.goto("/es/tutoriales/primeros-pasos-con-git/");
    await page.goto("/en/");
    await expect(bufferTab(page, "tutorials.md")).toHaveAttribute("href", "/en/tutorials");
    await bufferTab(page, "tutorials.md").click();
    await expect.poll(() => pathname(page)).toBe("/en/tutorials");
    await expect(bufferTab(page, "tutorials.md")).toHaveAttribute("aria-current", "page");

    // Visiting the English index made it the buffer content, so the
    // Spanish tab answers with its index too.
    await page.goto("/es/");
    await expect(bufferTab(page, "tutoriales.md")).toHaveAttribute("href", "/es/tutoriales");
  });

  test("a remembered detail that no longer exists falls back to the index", async ({ page }) => {
    await openHome(page);
    await page.evaluate(() => {
      localStorage.setItem(
        "editor-bufferline",
        JSON.stringify({
          ids: ["posts", "tutorials", "books"],
          recent: ["posts", "tutorials", "books"],
          details: { books: "/es/libros/este-libro-ya-no-existe" },
        }),
      );
    });
    await page.reload();
    await expect(bufferTab(page, "libros.md")).toHaveAttribute("href", "/es/libros/este-libro-ya-no-existe");
    await bufferTab(page, "libros.md").click();
    await expect.poll(() => pathname(page)).toBe("/es/libros");
    await expect(bufferTab(page, "libros.md")).toHaveAttribute("href", "/es/libros");
    expect((await storedBufferline(page)).details?.books).toBeUndefined();
  });

  test("evicting a buffer forgets its remembered detail", async ({ page }) => {
    await openHome(page);
    await page.evaluate(() => {
      localStorage.setItem(
        "editor-bufferline",
        JSON.stringify({
          ids: ["posts", "tutorials", "books"],
          recent: ["posts", "tutorials", "books"],
          details: { posts: "/es/publicaciones/historia-de-la-informatica-1" },
        }),
      );
    });
    await page.reload();
    for (const path of [
      "/es/autores/",
      "/es/acerca-de/",
      "/es/feeds/",
      "/es/categorias/",
      "/es/generos/",
      "/es/editoriales/",
    ]) {
      await page.goto(path);
    }
    expect(await tabNames(page)).not.toContain("publicaciones.md");
    expect((await storedBufferline(page)).details?.posts).toBeUndefined();
  });

  test("the author biography wears the colorcolumn on the review column", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 1000 });
    await openHome(page);
    await page.goto("/es/libros/el-amante-japones-de-isabel-allende/");
    const measured = await page.evaluate(() => {
      const author = document.querySelector<HTMLElement>(".editor-book__author")!;
      author.scrollIntoView({ block: "center" });
      const review = document.querySelector<HTMLElement>(".editor-book__review .prose--book")!;
      const photo = author.querySelector<HTMLImageElement>(".author-info__photo")!;
      const bioText = author.querySelector<HTMLElement>(".author-info__text")!;
      const band = (element: HTMLElement): { left: number; start: number; end: number; width: number } => {
        const stops = [...getComputedStyle(element, "::before").backgroundImage.matchAll(/([\d.]+)px/g)].map((match) =>
          Number.parseFloat(match[1]),
        );
        const unique = [...new Set(stops)].sort((a, b) => a - b);
        const rect = element.getBoundingClientRect();
        return { left: rect.left, start: unique[0] ?? -1, end: unique[1] ?? -1, width: rect.width };
      };
      const photoRect = photo.getBoundingClientRect();
      const atPhoto = document.elementFromPoint(
        photoRect.left + photoRect.width / 2,
        photoRect.top + photoRect.height / 2,
      );
      return {
        author: band(author),
        review: band(review),
        photoRight: photoRect.right,
        bioTextRight: bioText.getBoundingClientRect().right,
        photoOnTop: atPhoto === photo || Boolean(atPhoto?.closest(".author-info__image")),
      };
    });

    // The band starts at the same x in the biography as in the review,
    // on column 80 of the 84-column measure, with the same width.
    expect(
      Math.abs(measured.author.left + measured.author.start - (measured.review.left + measured.review.start)),
    ).toBeLessThan(1);
    expect(
      Math.abs(measured.author.end - measured.author.start - (measured.review.end - measured.review.start)),
    ).toBeLessThan(1);
    expect(Math.abs(measured.author.start - (measured.author.width / 84) * 80)).toBeLessThan(2);
    // It crosses the biography text and never veils the portrait.
    expect(measured.bioTextRight).toBeGreaterThan(measured.author.left + measured.author.start);
    expect(measured.photoRight).toBeLessThan(measured.author.left + measured.author.start);
    expect(measured.photoOnTop).toBe(true);

    await page.emulateMedia({ media: "print" });
    const printed = await page
      .locator(".editor-book__author")
      .evaluate((element) => getComputedStyle(element, "::before").content);
    expect(printed).toBe("none");
    await page.emulateMedia({ media: "screen" });
  });
});
