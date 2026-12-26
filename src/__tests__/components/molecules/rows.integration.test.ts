// Rendered contracts for the row and metadata molecules: one treatment
// per piece, token columns so equivalent rows align, and accessible
// states. Runs with vitest.astro.config.ts.

import { readFileSync } from "node:fs";
import { join } from "node:path";

import EntryList from "@components/molecules/entry-list/EntryList.astro";
import EntryRow from "@components/molecules/entry-row/EntryRow.astro";
import PublicationRow from "@components/molecules/publication-row/PublicationRow.astro";
import ShelfBookRow from "@components/molecules/shelf-book-row/ShelfBookRow.astro";
import StatRow from "@components/molecules/stat-row/StatRow.astro";
import TaxonomyRow from "@components/molecules/taxonomy-row/TaxonomyRow.astro";
import TextArea from "@components/molecules/text-area/TextArea.astro";
import Share from "@components/organisms/share/Share.astro";
import { experimental_AstroContainer as AstroContainer } from "astro/container";
import { Window } from "happy-dom";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

let container: Awaited<ReturnType<typeof AstroContainer.create>>;
const windows: Window[] = [];

beforeAll(async (): Promise<void> => {
  container = await AstroContainer.create();
});

afterAll((): void => {
  for (const testWindow of windows) testWindow.close();
});

async function render(
  component: Parameters<typeof container.renderToString>[0],
  props: Record<string, unknown>,
  slot = "",
): Promise<InstanceType<typeof Window>["document"]> {
  const html = await container.renderToString(component, { props, slots: { default: slot } });
  const testWindow = new Window();
  testWindow.document.body.innerHTML = html;
  windows.push(testWindow);
  return testWindow.document;
}

function moleculeCss(name: string): string {
  return readFileSync(join(process.cwd(), `src/components/molecules/${name}/${name}.css`), "utf8");
}

describe("Share", () => {
  it("renders one section treatment with a ## heading and pagefind opt-out", async () => {
    const document = await render(Share, {
      title: "1984",
      url: "https://fjp.es/es/libros/1984/",
      lang: "es",
      twitterUsername: "fjpalacios",
    });
    const share = document.querySelector("section.share");
    expect(share).not.toBeNull();
    expect(share?.hasAttribute("data-pagefind-ignore")).toBe(true);
    expect(share?.querySelector("h2 .heading__marker")?.textContent).toContain("##");
    expect(share?.querySelector("h2")?.textContent).toContain("## Colabora");
    expect(share?.querySelector(".share__body a")?.getAttribute("href")).toContain("x.com");
    expect(document.querySelector(".editor-book__share")).toBeNull();
    expect(document.querySelector(".text-area")).toBeNull();
  });
});

describe("TextArea", () => {
  it("renders the HTML payload inside its own block", async () => {
    const document = await render(TextArea, { text: "<p>Hola</p>" });
    expect(document.querySelector(".text-area .text-area__content p")?.textContent).toBe("Hola");
  });
});

describe("ShelfBookRow", () => {
  it("links reviewed books and keeps unreviewed rows on the same grid", async () => {
    const linked = await render(ShelfBookRow, {
      title: "1984",
      author: "George Orwell",
      series: "Distopías",
      seriesOrder: 1,
      href: "/es/libros/1984/",
      badge: "EN",
      badgeLabel: "Review in English",
    });
    const link = linked.querySelector("a.shelf-book-row__book--link");
    expect(link?.getAttribute("href")).toBe("/es/libros/1984/");
    expect(link?.querySelector(".shelf-book-row__series")?.textContent?.trim()).toBe("Distopías #1");
    expect(link?.querySelector(".badge")).not.toBeNull();

    const plain = await render(ShelfBookRow, { title: "Dune", author: "Frank Herbert" });
    expect(plain.querySelector("a")).toBeNull();
    expect(plain.querySelector(".shelf-book-row__book")).not.toBeNull();
    // The empty series cell stays so the badge column never moves.
    expect(plain.querySelector(".shelf-book-row__series")).not.toBeNull();
  });
});

describe("PublicationRow", () => {
  const tutorial = {
    type: "tutorial",
    title: "Historia",
    slug: "historia",
    excerpt: "Resumen",
    language: "es",
    date: new Date("2026-01-01T00:00:00.000Z"),
    categories: [],
    courseName: "Curso de Node.js",
    order: 14,
  };

  it("renders the feed row with title, date, excerpt and muted kind context, without a cover", async () => {
    const document = await render(PublicationRow, { publication: tutorial, lang: "es", current: true });
    const row = document.querySelector("li.publication-row.publication-row--current");
    expect(row?.getAttribute("data-publication-row")).not.toBeNull();
    expect(row?.getAttribute("data-publication-type")).toBe("tutorial");
    expect(row?.querySelector("img")).toBeNull();
    expect(row?.querySelectorAll("a")).toHaveLength(1);
    expect(row?.querySelector("h2.publication-row__title a")?.textContent?.trim()).toBe("Historia");
    expect(row?.querySelector("h2.publication-row__title a")?.getAttribute("href")).toBe("/es/tutoriales/historia");
    const time = row?.querySelector("time.publication-row__date--current");
    expect(time?.getAttribute("datetime")).toBe("2026-01-01");
    expect(row?.querySelector(".publication-row__excerpt")?.textContent?.trim()).toBe("Resumen");
    expect(row?.querySelector("[data-publication-kind]")?.textContent?.trim()).toBe(
      "Tutorial \u00B7 Curso de Node.js \u00B7 14",
    );
    expect(row?.querySelector("[data-category-type]")?.textContent?.trim()).toBe("Tutorial");
    // Header first, then excerpt, then the kind context: the same
    // reading order the home entry rows use.
    const lines = [
      ...(row?.querySelectorAll(".publication-row__header, .publication-row__excerpt, .publication-row__meta") ?? []),
    ].map((line) => line.className);
    expect(lines).toEqual(["publication-row__header", "publication-row__excerpt", "publication-row__meta"]);
  });

  it("leads with the lesson in tutorial context and keeps series context for reviews", async () => {
    const lesson = await render(PublicationRow, { publication: tutorial, lang: "es", tutorialContext: true });
    expect(lesson.querySelector("[data-publication-kind]")?.textContent?.trim()).toBe(
      "Lección 14 \u00B7 Curso de Node.js",
    );
    expect(lesson.querySelector(".publication-row--current")).toBeNull();

    const review = await render(PublicationRow, {
      lang: "es",
      publication: {
        type: "book",
        title: "1984",
        slug: "1984-de-george-orwell",
        excerpt: "Distopía",
        language: "es",
        date: new Date("2024-01-15T00:00:00.000Z"),
        cover: undefined,
        seriesName: "Distopías",
        series_order: 2,
      },
    });
    expect(review.querySelector("h2 a")?.getAttribute("href")).toContain("1984-de-george-orwell");
    expect(review.querySelector("[data-publication-kind]")?.textContent?.trim()).toBe(
      "Reseña \u00B7 Distopías \u00B7 2",
    );
  });

  it("renders the compact variant as a list item with title and date columns", async () => {
    const document = await render(PublicationRow, {
      variant: "compact",
      title: "1984",
      href: "/es/libros/1984/",
      dateLabel: "2024",
      dateTime: "2024-01-01",
      dateAriaLabel: "Leído en 2024",
    });
    const row = document.querySelector("li.publication-row--compact");
    expect(row).not.toBeNull();
    expect(row?.querySelector("a.publication-row__link")?.textContent?.trim()).toBe("1984");
    expect(row?.querySelector("time")?.getAttribute("aria-label")).toBe("Leído en 2024");
  });
});

describe("TaxonomyRow", () => {
  it("renders name link and count in the one directory treatment", async () => {
    const directory = await render(TaxonomyRow, {
      name: "Stephen King",
      href: "/es/autores/stephen-king/",
      countLabel: "(10 reseñas)",
    });
    expect(directory.querySelector(".taxonomy-row a.taxonomy-row__name")?.textContent?.trim()).toBe("Stephen King");
    expect(directory.querySelector(".taxonomy-row__count")?.textContent?.trim()).toBe("(10 reseñas)");

    const css = moleculeCss("taxonomy-row");
    expect(css).not.toContain("--category");
    // The cell is a padded surface: name and count share its inset,
    // so the hover tint never touches the text.
    expect(css).toMatch(/\.taxonomy-row\s*\{[^}]*padding: var\(--space-12\)/s);
    expect(css).not.toContain("margin-inline: calc(var(--space-8) * -1)");
    // The whole cell is the link: the name anchor stretches over the
    // count and the cell takes the tint with its accent rail.
    expect(css).toMatch(/\.taxonomy-row__name::after\s*\{[^}]*inset: 0/s);
    expect(css).toMatch(
      /:where\(\.taxonomy-row\):has\(:where\(\.taxonomy-row__name\):hover\)[^}]*background: var\(--editor-tint\)[^}]*box-shadow: inset var\(--border-width-strong\) 0 var\(--editor-accent\)/s,
    );
    expect(css).toMatch(/\.taxonomy-row__name:hover[^{]*\{[^}]*color: var\(--editor-accent\)/s);
  });
});

describe("EntryRow", () => {
  it("renders number, name, date, meta, description and stack in one order", async () => {
    const document = await render(EntryRow, {
      number: 1,
      current: true,
      name: "UST",
      url: "https://www.ust.com/",
      dates: "Dic 2024 - Presente",
      meta: "Automatización · Madrid (remoto)",
      descriptionHtml: "Automatización <strong>operativa</strong>.",
      stack: ["Python", "Bash"],
    });
    const row = document.querySelector("li.entry-row.entry-row--current");
    expect(row).not.toBeNull();
    expect(row?.querySelector('.entry-row__number[aria-hidden="true"]')?.textContent?.trim()).toBe("01");
    expect(row?.querySelector("h3.entry-row__name a")?.getAttribute("href")).toBe("https://www.ust.com/");
    expect(row?.querySelector(".entry-row__dates")?.textContent?.trim()).toBe("Dic 2024 - Presente");
    const lines = [...(row?.querySelectorAll(".entry-row__meta, .entry-row__desc, .entry-row__stack") ?? [])].map(
      (line) => line.className,
    );
    expect(lines).toEqual(["entry-row__meta", "entry-row__desc", "entry-row__stack"]);
    expect(row?.querySelector(".entry-row__desc strong")?.textContent).toBe("operativa");
    expect(row?.querySelector(".entry-row__stack")?.textContent?.trim()).toBe("Python \u00B7 Bash");
  });

  it("renders name meta beside the name, outside the heading", async () => {
    const document = await render(EntryRow, {
      number: 1,
      name: "UST",
      nameMeta: "Madrid (remoto)",
      dates: "Dic 2024 - Presente",
    });
    const header = document.querySelector(".entry-row__header");
    expect(header?.querySelector("h3.entry-row__name")?.textContent?.trim()).toBe("UST");
    expect(header?.querySelector(".entry-row__name-meta")?.textContent).toContain("Madrid (remoto)");
    expect(document.querySelector(".entry-row__meta")).toBeNull();
  });

  it("renders a publication date as time and plain description text", async () => {
    const document = await render(EntryRow, {
      number: 2,
      name: "Un post",
      url: "/es/publicaciones/un-post/",
      dates: "2 dic 2026",
      dateTime: "2026-12-02",
      dateLabel: "2 de diciembre de 2026",
      description: "Extracto <sin> HTML.",
    });
    const time = document.querySelector(".entry-row__dates time");
    expect(time?.getAttribute("datetime")).toBe("2026-12-02");
    expect(time?.getAttribute("aria-label")).toBe("2 de diciembre de 2026");
    expect(document.querySelector(".entry-row__desc")?.textContent?.trim()).toBe("Extracto <sin> HTML.");
    expect(document.querySelector(".entry-row__desc sin")).toBeNull();
  });

  it("renders a nested role as an indented level-four entry without a number", async () => {
    const document = await render(EntryRow, {
      nested: true,
      headingLevel: 4,
      name: "Platform Lead",
      dates: "2025 - Presente",
      descriptionHtml: "Lidera la plataforma.",
      stack: ["Python"],
    });
    const row = document.querySelector("li.entry-row.entry-row--nested");
    expect(row).not.toBeNull();
    expect(row?.querySelector(".entry-row__number")).toBeNull();
    expect(row?.querySelector("h4.entry-row__name")?.textContent?.trim()).toBe("Platform Lead");
    expect(row?.querySelector(".entry-row__dates")?.textContent?.trim()).toBe("2025 - Presente");
  });

  it("marks rail rows plain in print, where the number rail cannot fit", async () => {
    const document = await render(EntryRow, {
      number: 1,
      current: true,
      printPlain: true,
      name: "CIPFP",
      dates: "2017 - 2019",
      descriptionHtml: "Técnico superior.",
    });
    expect(document.querySelector("li.entry-row--print-plain")).not.toBeNull();
    expect(document.querySelector(".entry-row__number--print-plain")).not.toBeNull();
  });

  it("wraps rows in one ordered list", async () => {
    const document = await render(EntryList, {}, "<li>Uno</li><li>Dos</li>");
    const list = document.querySelector("ol.entry-list");
    expect(list?.querySelectorAll(":scope > li")).toHaveLength(2);
  });
});

describe("StatRow", () => {
  it("clamps the bar fill and keeps count, separator and percent in fixed columns", async () => {
    const document = await render(StatRow, {
      label: "Novela",
      count: "16",
      percent: "11",
      fillPercent: 140,
      href: "/es/generos/novela/",
    });
    const row = document.querySelector("a.stat-row.stat-row--link");
    expect(row).not.toBeNull();
    expect(row?.querySelector(".stat-row__bar")?.getAttribute("aria-hidden")).toBe("true");
    expect(row?.querySelector(".stat-row__bar-fill")?.getAttribute("style")).toContain("--stat-row-fill: 100%");
    expect(row?.querySelector(".stat-row__count-value")?.textContent?.trim()).toBe("16");
    expect(row?.querySelector(".stat-row__count-pct")?.textContent?.trim()).toBe("11%");
  });
});

describe("row stylesheet contracts", () => {
  it("paginator controls share the target size and one current treatment", () => {
    const css = moleculeCss("paginator");
    expect(css).toContain("min-inline-size: var(--target-min)");
    expect(css).toContain("min-block-size: var(--target-min)");
    expect(css).toMatch(/\.paginator__page--current\s*\{[^}]*background: var\(--editor-accent\)/);
    expect(css).toMatch(/\.paginator__button--disabled\s*\{[^}]*color: var\(--editor-muted\)/);
  });

  it("paginator is centred with breathing room above it at every width", () => {
    const css = moleculeCss("paginator");
    expect(css).toMatch(/\.paginator\s*\{[^}]*margin-block-start: var\(--space-40\)/);
    expect(css).toMatch(/\.paginator__controls\s*\{[^}]*justify-content: center/);
    expect(css).toMatch(/\.paginator__pages\s*\{[^}]*justify-content: center/);
    expect(css).toMatch(/\.paginator__info\s*\{[^}]*text-align: center/);
  });

  it("book index rows use the shared cover and date columns", () => {
    const css = moleculeCss("book-index-row");
    expect(css).toContain("grid-template-columns: var(--row-index) minmax(0, 1fr) auto");
    expect(css).toContain("inline-size: var(--row-cover-inline)");
  });

  it("shelf rows use the shared author, series and badge columns", () => {
    const css = moleculeCss("shelf-book-row");
    expect(css).toContain("minmax(0, 1fr) var(--row-author) var(--row-series) var(--row-badge)");
  });

  it("stat rows use the shared label, count and sub-columns", () => {
    const css = moleculeCss("stat-row");
    expect(css).toContain("grid-template-columns: var(--row-stat-label) minmax(0, 1fr) var(--row-stat-count)");
    expect(css).toContain("grid-template-columns: var(--row-stat-value) var(--row-stat-sep) var(--row-stat-pct)");
  });

  it("entry rows use the shared rail column, baseline-aligned numbers and card padding", () => {
    const css = moleculeCss("entry-row");
    expect(css).toContain("grid-template-columns: var(--row-rail-desktop) minmax(0, 1fr)");
    expect(css).toMatch(/\.entry-row\s*\{[^}]*align-items: baseline/);
    expect(css).toMatch(/\.entry-row\s*\{[^}]*column-gap: var\(--space-8\)/);
    expect(css).toMatch(/\.entry-row\s*\{[^}]*padding: var\(--space-14\)/);
    // Every name reserves the target height, linked or not, so the
    // description starts at the same offset in equivalent rows.
    expect(css).toMatch(/\.entry-row__name\s*\{[^}]*min-block-size: var\(--target-min\)/s);
    expect(css).toMatch(/\.entry-row__name-link:hover/);
    // Only the current row carries the accent date.
    expect(css).toMatch(/\.entry-row__dates--current\s*\{[^}]*color: var\(--editor-accent\)/s);
    // Nested role text indents by exactly one rail plus its gap;
    // the border box starts a row padding earlier, on the guide,
    // so the current accent rail never strikes the first letters.
    expect(css).toMatch(
      /\.entry-row--nested\s*\{[^}]*margin-inline-start: calc\(var\(--row-rail-desktop\) \+ var\(--space-8\) - var\(--space-14\)\)[^}]*padding-inline: var\(--space-14\) 0/s,
    );
    // Print keeps the compact padding the one-page CV is fitted with.
    expect(css).toMatch(/@media print\s*\{[\s\S]*padding-block: var\(--space-8\)/);
    // Nested roles print with the same step as flat jobs, and the
    // company container adds no second bottom padding under them.
    expect(css).toMatch(/@media print\s*\{[\s\S]*\.entry-row--nested\s*\{[^}]*padding-block: var\(--space-8\)/s);
    expect(css).toMatch(/\.entry-row--grouped\s*\{[^}]*padding-block-end: 0/s);
    expect(css).toMatch(/@media print\s*\{[\s\S]*\.entry-row__name[^}]*\{[^}]*min-block-size: 0/s);
    expect(css).toMatch(/@media print\s*\{[\s\S]*\.entry-row--print-plain\s*\{[^}]*padding: 0/s);
    expect(css).toMatch(/@media print\s*\{[\s\S]*\.entry-row__number--print-plain\s*\{[^}]*display: none/s);
    expect(css).toMatch(/@media print\s*\{[\s\S]*\.entry-row__header--print-plain\s*\{[^}]*flex-direction: column/s);
    expect(css).toMatch(/@media print\s*\{[\s\S]*\.entry-row__name--print-plain\s*\{[^}]*font-size: var\(--text-12\)/s);
  });

  it("entry lists carry no closing rule of their own", () => {
    const css = moleculeCss("entry-list");
    // The next section's rule is the one separator between blocks;
    // a closing rule here would double it with a dead gap between.
    expect(css).not.toContain("border-block-end");
    expect(css).not.toContain("border-inline-start");
  });

  it("publication rows share the entry-row padding and reading measure", () => {
    const css = moleculeCss("publication-row");
    expect(css).toMatch(/\.publication-row\s*\{[^}]*padding: var\(--space-14\)/s);
    expect(css).toMatch(/\.publication-row__excerpt\s*\{[^}]*max-inline-size: var\(--measure-reading\)/s);
    expect(css).not.toContain("--row-feed-meta");
  });

  it("current rows carry the accent rail and date without the hover surface", () => {
    const entry = moleculeCss("entry-row");
    expect(entry).toMatch(
      /\.entry-row--current\s*\{[^}]*box-shadow: inset var\(--border-width-strong\) 0 var\(--editor-accent\)[^}]*\}/s,
    );
    expect(entry).not.toMatch(/\.entry-row--current\s*\{[^}]*background: var\(--editor-tint\)/s);
    const publication = moleculeCss("publication-row");
    expect(publication).toMatch(
      /\.publication-row--current\s*\{[^}]*box-shadow: inset var\(--border-width-strong\) 0 var\(--editor-accent\)[^}]*\}/s,
    );
    expect(publication).not.toMatch(/\.publication-row--current\s*\{[^}]*background: var\(--editor-tint\)/s);
    expect(publication).toMatch(/\.publication-row__date--current\s*\{[^}]*color: var\(--editor-accent\)/s);
  });

  it("author info uses the shared photo column", () => {
    const css = moleculeCss("author-info");
    expect(css).toContain("grid-template-columns: var(--row-author-photo) minmax(0, 1fr)");
  });

  it("author biography links join the textual family", () => {
    const css = readFileSync(join(process.cwd(), "src/templates/authors-detail-page/authors-detail-page.css"), "utf8");
    // Biography Markdown is generated DOM: without this skin its
    // anchors fall back to the browser link colour. The molecule
    // cannot select descendants, so the template that owns the
    // biography section carries the textual declarations.
    expect(css).toMatch(
      /:where\(\.authors-detail-page__biography\) a\[href\]:not\(:has\(img, svg\)\)\s*\{[^}]*color: var\(--editor-accent\)[^}]*text-decoration-line: underline[^}]*text-decoration-color: currentColor[^}]*text-underline-offset: var\(--space-3\)/s,
    );
    expect(css).toMatch(
      /:where\(\.authors-detail-page__biography\) a\[href\]:not\(:has\(img, svg\)\):hover[^}]*color: var\(--editor-accent-hover\)[^}]*text-decoration-thickness: var\(--border-width-strong\)/s,
    );
  });
});

describe("one row language", () => {
  it("links and hovers entry and publication rows as a whole, like the book index", () => {
    const entry = moleculeCss("entry-row");
    // The name anchor stretches over the whole row; nested role links
    // sit above it through the slot instead of nesting anchors.
    expect(entry).toMatch(/\.entry-row__name-link::after\s*\{[^}]*inset: 0/s);
    expect(entry).toMatch(/\.entry-row__slot\s*\{[^}]*z-index: 1/s);
    expect(entry).toMatch(
      /:where\(\.entry-row\):has\(\s*:where\(\.entry-row__name-link:not\(\.entry-row__name-link--nested\)\):hover\s*\)[^}]*background: var\(--editor-tint\)/s,
    );
    expect(entry).toMatch(/\.entry-row__name-link:hover[^}]*color: var\(--editor-accent\)/s);
    const publication = moleculeCss("publication-row");
    expect(publication).toMatch(
      /:where\(\.publication-row\):has\(:where\(\.publication-row__title-link\):hover\)[^}]*background: var\(--editor-tint\)/s,
    );
    expect(publication).toMatch(/:where\(\.publication-row--compact\):has\(:where\(\.publication-row__link\):hover\)/s);
    expect(publication).toMatch(/\.publication-row__title-link::after/);
    expect(publication).toMatch(/\.publication-row__link::after/);
  });

  it("keeps row titles and dates on one scale", () => {
    const book = moleculeCss("book-index-row");
    expect(book).toMatch(/\.book-index-row__title\s*\{[^}]*font-size: var\(--text-14\)/s);
    expect(book).toMatch(/\.book-index-row__date\s*\{[^}]*font-size: var\(--text-11\)/s);
    const publication = moleculeCss("publication-row");
    expect(publication).toMatch(/\.publication-row__title\s*\{[^}]*font-size: var\(--text-14\)/s);
    expect(publication).toMatch(/\.publication-row__date\s*\{[^}]*font-size: var\(--text-11\)/s);
    // Feed titles are plain at rest; the accent underline is the
    // hover answer, and the kind context stays muted, never accent.
    expect(publication).toMatch(/\.publication-row__title-link\s*\{[^}]*text-decoration: none/s);
    expect(publication).toMatch(
      /\.publication-row__title-link:hover[^}]*color: var\(--editor-accent\)[^}]*text-decoration-line: underline/s,
    );
    expect(publication).toMatch(/\.publication-row__meta\s*\{[^}]*color: var\(--editor-muted\)/s);
  });

  it("keeps the paginator on the shared hover", () => {
    const css = moleculeCss("paginator");
    expect(css).toMatch(
      /\.paginator__page:hover\s*\{[^}]*background: var\(--editor-tint\)[^}]*color: var\(--editor-accent\)/s,
    );
  });
});
