// Rendered contracts for the row and metadata molecules: one treatment
// per piece, token columns so equivalent rows align, and accessible
// states. Runs with vitest.astro.config.ts.

import { readFileSync } from "node:fs";
import { join } from "node:path";

import PublicationRow from "@components/molecules/publication-row/PublicationRow.astro";
import Share from "@components/molecules/share/Share.astro";
import ShelfBookRow from "@components/molecules/shelf-book-row/ShelfBookRow.astro";
import StatRow from "@components/molecules/stat-row/StatRow.astro";
import TaxonomyRow from "@components/molecules/taxonomy-row/TaxonomyRow.astro";
import TextArea from "@components/molecules/text-area/TextArea.astro";
import TimelineRow from "@components/molecules/timeline-row/TimelineRow.astro";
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
  it("renders the feed variant with kind, date, title link and excerpt", async () => {
    const document = await render(PublicationRow, {
      title: "Historia",
      href: "/es/publicaciones/historia/",
      kind: "Publicación",
      dateLabel: "1 ene 2026",
      dateTime: "2026-01-01",
      excerpt: "Resumen",
    });
    const row = document.querySelector("article.publication-row");
    expect(row?.querySelector(".publication-row__type")?.textContent?.trim()).toBe("Publicación");
    expect(row?.querySelector("time")?.getAttribute("datetime")).toBe("2026-01-01");
    expect(row?.querySelector("h2.publication-row__title a")?.getAttribute("href")).toBe("/es/publicaciones/historia/");
    expect(row?.querySelector(".publication-row__excerpt")?.textContent?.trim()).toBe("Resumen");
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
  it("renders name link and count in both variants", async () => {
    const directory = await render(TaxonomyRow, {
      name: "Stephen King",
      href: "/es/autores/stephen-king/",
      countLabel: "(10 reseñas)",
    });
    expect(directory.querySelector(".taxonomy-row a.taxonomy-row__name")?.textContent?.trim()).toBe("Stephen King");
    expect(directory.querySelector(".taxonomy-row__count")?.textContent?.trim()).toBe("(10 reseñas)");

    const category = await render(TaxonomyRow, {
      variant: "category",
      name: "Ensayo",
      href: "/es/categorias/ensayo/",
      countLabel: "(3 publicaciones)",
    });
    expect(category.querySelector(".taxonomy-row--category")).not.toBeNull();
  });
});

describe("TimelineRow", () => {
  it("renders a padded line number and marks the current row", async () => {
    const document = await render(TimelineRow, { number: 3, current: true }, "<p>Trabajo</p>");
    const row = document.querySelector("li.timeline-row.timeline-row--current");
    expect(row).not.toBeNull();
    expect(row?.querySelector('.timeline-row__number[aria-hidden="true"]')?.textContent?.trim()).toBe("03");
    expect(row?.querySelector(".timeline-row__content p")?.textContent).toBe("Trabajo");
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
    expect(css).toMatch(/\.paginator\s*\{[^}]*margin-block-start: var\(--space-32\)/);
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

  it("timeline rows use the shared rail column", () => {
    const css = moleculeCss("timeline-row");
    expect(css).toContain("grid-template-columns: var(--row-rail-desktop) minmax(0, 1fr)");
  });

  it("publication rows use the shared feed meta column", () => {
    const css = moleculeCss("publication-row");
    expect(css).toContain("grid-template-columns: var(--row-feed-meta) minmax(0, 1fr)");
  });

  it("author info uses the shared photo column", () => {
    const css = moleculeCss("author-info");
    expect(css).toContain("grid-template-columns: var(--row-author-photo) minmax(0, 1fr)");
  });
});
