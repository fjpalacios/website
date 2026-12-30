import fs from "fs";
import path from "path";

import { expect, test, type Page } from "./fixtures";

/**
 * The git signs and the :diff panel read the manifest the build
 * generated from the real git history, so this spec does the same:
 * it picks its post out of dist/git-changes instead of hardcoding
 * a file whose history could move on.
 */

interface ManifestEntry {
  modified: string;
  previous: string | null;
  lang: "es" | "en";
  slug: string;
}

const manifest = JSON.parse(fs.readFileSync(path.join("dist", "git-changes", "manifest.json"), "utf8")) as {
  files: Record<string, ManifestEntry>;
};

function postWithRealDiff(): { contentPath: string; slug: string; entry: ManifestEntry } {
  for (const [contentPath, entry] of Object.entries(manifest.files)) {
    if (!contentPath.startsWith("posts/") || entry.lang !== "es" || !entry.previous) continue;
    const diff = JSON.parse(
      fs.readFileSync(path.join("dist", "git-changes", "diffs", contentPath.replace(/\.mdx$/, ".json")), "utf8"),
    ) as { lines: { kind: string }[] };
    const kinds = new Set(diff.lines.map((line) => line.kind));
    if (kinds.has("add") && kinds.has("del")) {
      return { contentPath, slug: path.basename(contentPath).replace(/\.mdx$/, ""), entry };
    }
  }
  throw new Error("no ES post with an add/del diff in the built manifest");
}

const post = postWithRealDiff();
const postUrl = `/es/publicaciones/${post.slug}/`;

async function seedConsent(page: Page): Promise<void> {
  await page.addInitScript(() => {
    localStorage.setItem("theme", "dark");
    localStorage.setItem(
      "fjp-consent",
      JSON.stringify({ version: 1, analytics: false, videos: false, expiresAt: Date.now() + 24 * 60 * 60 * 1000 }),
    );
  });
}

async function ex(page: Page, command: string): Promise<void> {
  await page.keyboard.type(`:${command}`);
  await page.keyboard.press("Enter");
}

test.describe("Git signs and the last-change diff", () => {
  test("a first visit only sets the baseline and paints no signs", async ({ page }) => {
    await seedConsent(page);
    await page.goto("/es/");
    await expect(page.locator("aside[data-shell-rail] [data-git-sign]")).toHaveCount(0);
    const baseline = await page.evaluate(() => localStorage.getItem("editor-git-signs"));
    expect(baseline).toContain(post.contentPath);
  });

  test("a file changed since the last visit marks its section until the section is visited", async ({ page }) => {
    const seen: Record<string, string> = {};
    for (const [contentPath, entry] of Object.entries(manifest.files)) seen[contentPath] = entry.modified;
    seen[post.contentPath] = post.entry.previous as string;

    await seedConsent(page);
    await page.addInitScript((baseline: Record<string, string>) => {
      if (!localStorage.getItem("editor-git-signs")) {
        localStorage.setItem("editor-git-signs", JSON.stringify(baseline));
      }
    }, seen);

    await page.goto("/es/");
    const postsEntry = page.locator('aside[data-shell-rail] [data-buffer-section="posts"]');
    await expect(postsEntry.locator('[data-git-sign="changed"]')).toHaveCount(1);

    await page.goto("/es/publicaciones/");
    await page.goto("/es/");
    await expect(postsEntry.locator("[data-git-sign]")).toHaveCount(0);
  });

  test("the detail offers its last change and opens the real diff in the panel", async ({ page }) => {
    await seedConsent(page);
    await page.goto(postUrl);

    const slot = page.locator("[data-git-changes]");
    await expect(slot).toBeVisible();
    await expect(page.locator(".frontmatter [data-git-changes]")).toHaveCount(1);
    await expect(slot.locator("dt")).toHaveText("Último cambio");
    const expectedDate = new Intl.DateTimeFormat("es-ES", {
      timeZone: "UTC",
      day: "numeric",
      month: "short",
      year: "numeric",
    }).format(new Date(post.entry.modified));
    await expect(slot.locator("time")).toHaveText(expectedDate);
    await expect(slot.locator("[data-git-changes-open]")).toContainText("ver diff");

    // The action is a value of the box, so it wears the textual
    // family of the category link beside it, not the quiet family.
    const family = await page.evaluate(() => {
      const read = (element: Element) => {
        const style = getComputedStyle(element);
        return {
          color: style.color,
          decoration: style.textDecorationLine,
          offset: style.textUnderlineOffset,
        };
      };
      const button = document.querySelector("[data-git-changes-open]")!;
      const category = document.querySelector(".editor-publication-article__frontmatter dd a[href]")!;
      return { button: read(button), category: read(category) };
    });
    expect(family.button).toEqual(family.category);

    await slot.locator("[data-git-changes-open]").click();
    const panel = page.locator("[data-vim-panel]");
    await expect(panel).toHaveAttribute("data-visible", "true");
    await expect(page.locator("[data-vim-panel-title]")).toHaveText(":diff");
    await expect(page.locator(".editor-vim-panel__diff-line--add").first()).toBeVisible();
    await expect(page.locator(".editor-vim-panel__diff-line--del").first()).toBeVisible();

    await page.keyboard.press("Escape");
    await expect(panel).toHaveAttribute("data-visible", "false");

    await page.locator("#shell-buffer").focus();
    await ex(page, "diff");
    await expect(panel).toHaveAttribute("data-visible", "true");
    await expect(page.locator(".editor-vim-panel__diff-line--hunk").first()).toContainText("Último cambio");
  });

  test("the diff button opens the panel after client-side navigation", async ({ page }) => {
    await seedConsent(page);
    // A real visitor's path in: the author page links the book, and
    // following it swaps the buffer without a full page load, which
    // is where a binding made on the first page's DOM is lost.
    await page.goto("/es/autores/george-orwell");
    await page.locator('a[href="/es/libros/1984-de-george-orwell"]').first().click();
    await expect(page).toHaveURL(/\/es\/libros\/1984-de-george-orwell$/);

    const slot = page.locator(".frontmatter [data-git-changes]");
    await expect(slot).toBeVisible();
    await slot.locator("[data-git-changes-open]").click();
    const panel = page.locator("[data-vim-panel]");
    await expect(panel).toHaveAttribute("data-visible", "true");
    await expect(page.locator("[data-vim-panel-title]")).toHaveText(":diff");
    await expect(page.locator(".editor-vim-panel__diff-line--hunk").first()).toContainText("Último cambio");
  });

  test(":diff on a buffer without content answers honestly instead of opening an empty panel", async ({ page }) => {
    await seedConsent(page);
    await page.goto("/es/");
    await page.locator("#shell-buffer").focus();
    await ex(page, "diff");
    await expect(page.locator("[data-editor-message]")).toContainText("no tiene diff");
    await expect(page.locator("[data-vim-panel]")).toHaveAttribute("data-visible", "false");
  });
});

function bookEntry(): { contentPath: string; slug: string; entry: ManifestEntry } {
  for (const [contentPath, entry] of Object.entries(manifest.files)) {
    if (contentPath.startsWith("books/") && entry.lang === "es") {
      return { contentPath, slug: path.basename(contentPath).replace(/\.mdx$/, ""), entry };
    }
  }
  throw new Error("no ES book in the built manifest");
}

function htmlCategoryEntry(): { contentPath: string; entry: ManifestEntry } {
  const contentPath = "categories/html-es.json";
  const entry = manifest.files[contentPath];
  if (!entry) throw new Error("no ES HTML category in the built manifest");
  return { contentPath, entry };
}

function baselineWith(overrides: Map<string, string | null>): Record<string, string> {
  const seen: Record<string, string> = {};
  for (const [contentPath, entry] of Object.entries(manifest.files)) {
    if (overrides.has(contentPath)) {
      const override = overrides.get(contentPath);
      if (override !== null && override !== undefined) seen[contentPath] = override;
    } else {
      seen[contentPath] = entry.modified;
    }
  }
  return seen;
}

async function seedBaseline(page: Page, baseline: Record<string, string>): Promise<void> {
  await seedConsent(page);
  await page.addInitScript((seen: Record<string, string>) => {
    if (!localStorage.getItem("editor-git-signs")) {
      localStorage.setItem("editor-git-signs", JSON.stringify(seen));
    }
  }, baseline);
}

test.describe("Git changes discoverability", () => {
  test("the statusline counts a change, the sign names itself and the count opens the list", async ({ page }) => {
    await seedBaseline(page, baselineWith(new Map([[post.contentPath, post.entry.previous as string]])));
    await page.goto("/es/");

    const counter = page.locator("[data-git-changes-count]");
    await expect(counter).toBeVisible();
    await expect(counter).toHaveText("~ 1 cambio");
    const postsEntry = page.locator('aside[data-shell-rail] [data-buffer-section="posts"]');
    await expect(postsEntry.locator("[data-git-sign]")).toHaveAttribute("title", "Cambiado desde tu última visita");

    await counter.click();
    const panel = page.locator("[data-vim-panel]");
    await expect(panel).toHaveAttribute("data-visible", "true");
    await expect(page.locator("[data-vim-panel-title]")).toHaveText(":GitStatus");
    await expect(panel).toContainText("Cambios desde tu última visita");
    const link = panel.locator('a[href="/es/publicaciones/' + post.slug + '"]');
    await expect(link).toHaveText(post.contentPath);
    const expectedDate = new Intl.DateTimeFormat("es-ES", {
      timeZone: "UTC",
      day: "numeric",
      month: "short",
      year: "numeric",
    }).format(new Date(post.entry.modified));
    await expect(panel).toContainText(expectedDate);
  });

  test("the list opens from the count after client-side navigation, and :GitStatus reopens it", async ({ page }) => {
    await seedBaseline(page, baselineWith(new Map([[post.contentPath, post.entry.previous as string]])));
    await page.goto("/es/autores/george-orwell");
    await page.locator('a[href="/es/libros/1984-de-george-orwell"]').first().click();
    await expect(page).toHaveURL(/\/es\/libros\/1984-de-george-orwell$/);

    const counter = page.locator("[data-git-changes-count]");
    await expect(counter).toHaveText("~ 1 cambio");
    await counter.click();
    const panel = page.locator("[data-vim-panel]");
    await expect(panel).toHaveAttribute("data-visible", "true");
    await expect(page.locator("[data-vim-panel-title]")).toHaveText(":GitStatus");
    await expect(panel.locator('a[href="/es/publicaciones/' + post.slug + '"]')).toHaveText(post.contentPath);

    await page.keyboard.press("Escape");
    await expect(panel).toHaveAttribute("data-visible", "false");
    await page.locator("#shell-buffer").focus();
    await ex(page, "GitStatus");
    await expect(panel).toHaveAttribute("data-visible", "true");
    await expect(page.locator("[data-vim-panel-title]")).toHaveText(":GitStatus");
  });

  test("visiting the changed section lowers the count without a reload", async ({ page }) => {
    await seedBaseline(page, baselineWith(new Map([[post.contentPath, post.entry.previous as string]])));
    await page.goto("/es/");
    const counter = page.locator("[data-git-changes-count]");
    await expect(counter).toHaveText("~ 1 cambio");

    await page.locator('aside[data-shell-rail] [data-buffer-section="posts"]').click();
    await expect(page).toHaveURL(/\/es\/publicaciones$/);
    await expect(counter).toBeHidden();
  });

  test("a file missing from the baseline counts as new and its sign explains itself", async ({ page }) => {
    const book = bookEntry();
    await seedBaseline(page, baselineWith(new Map([[book.contentPath, null]])));
    await page.goto("/es/");

    const counter = page.locator("[data-git-changes-count]");
    await expect(counter).toHaveText("+ 1 nuevo");
    const booksEntry = page.locator('aside[data-shell-rail] [data-buffer-section="books"]');
    await expect(booksEntry.locator("[data-git-sign]")).toHaveAttribute("title", "Nuevo desde tu última visita");

    await counter.click();
    const panel = page.locator("[data-vim-panel]");
    await expect(panel).toHaveAttribute("data-visible", "true");
    await expect(panel.locator('a[href="/es/libros/' + book.slug + '"]')).toHaveText(book.contentPath);
  });

  test("a changed category links to the slug it declares, not to its file name", async ({ page }) => {
    const category = htmlCategoryEntry();
    expect(category.entry.slug).toBe("html");
    await seedBaseline(page, baselineWith(new Map([[category.contentPath, category.entry.previous]])));
    await page.goto("/es/");

    const counter = page.locator("[data-git-changes-count]");
    await expect(counter).toBeVisible();
    await counter.click();
    const panel = page.locator("[data-vim-panel]");
    await expect(panel).toHaveAttribute("data-visible", "true");
    await expect(panel.locator('a[href="/es/categorias/html"]')).toHaveText(category.contentPath);
  });
});
