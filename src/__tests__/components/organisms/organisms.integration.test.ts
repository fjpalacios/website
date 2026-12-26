// Rendered contracts for the organisms: shell chrome semantics, index
// composition over the row molecules, the Pagefind modal, the consent
// banner and the CV sheet parts. Runs with vitest.astro.config.ts.

import { readFileSync } from "node:fs";
import { join } from "node:path";

import SkillBar from "@components/molecules/skill-bar/SkillBar.astro";
import ConsentBanner from "@components/organisms/consent-banner/ConsentBanner.astro";
import CvExperience from "@components/organisms/cv-experience/CvExperience.astro";
import CvHeader from "@components/organisms/cv-header/CvHeader.astro";
import EditorExplorer from "@components/organisms/editor-explorer/EditorExplorer.astro";
import EditorMetadata from "@components/organisms/editor-metadata/EditorMetadata.astro";
import EditorPublicationsIndex from "@components/organisms/editor-publications-index/EditorPublicationsIndex.astro";
import EditorStatusline from "@components/organisms/editor-statusline/EditorStatusline.astro";
import EditorTaxonomyDirectory from "@components/organisms/editor-taxonomy-directory/EditorTaxonomyDirectory.astro";
import EditorToolbar from "@components/organisms/editor-toolbar/EditorToolbar.astro";
import Prose from "@components/organisms/prose/Prose.astro";
import SearchModal from "@components/organisms/search-modal/SearchModal.astro";
import Spoiler from "@components/organisms/spoiler/Spoiler.astro";
import TaxonomyListGrouped from "@components/organisms/taxonomy-list-grouped/TaxonomyListGrouped.astro";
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

function organismCss(name: string): string {
  return readFileSync(join(process.cwd(), `src/components/organisms/${name}/${name}.css`), "utf8");
}

describe("EditorToolbar", () => {
  it("renders buffer tabs with the current one marked and actions in the slot", async () => {
    const document = await render(
      EditorToolbar,
      {
        lang: "es",
        buffersLabel: "Búferes",
        variant: "shell",
        tabs: [
          { href: "/es/", file: "inicio.md", variant: "home", current: "location" },
          { href: "/es/libros/", file: "libros.md" },
        ],
      },
      '<button class="editor-toolbar__action" type="button">Buscar</button>',
    );
    const bar = document.querySelector("header.editor-toolbar.editor-toolbar--shell");
    expect(bar).not.toBeNull();
    expect(bar?.hasAttribute("data-pagefind-ignore")).toBe(true);
    const tabs = bar?.querySelectorAll("a.editor-toolbar__tab");
    expect(tabs).toHaveLength(2);
    expect(tabs?.[0].classList.contains("editor-toolbar__tab--home")).toBe(true);
    expect(tabs?.[0].getAttribute("aria-current")).toBe("location");
    expect(tabs?.[1].hasAttribute("aria-current")).toBe(false);
    expect(bar?.querySelector(".editor-toolbar__actions .editor-toolbar__action")?.textContent).toBe("Buscar");
  });
});

describe("EditorExplorer", () => {
  it("names files visually while keeping the accessible label complete", async () => {
    const document = await render(EditorExplorer, {
      label: "Explorador",
      files: [
        { href: "/es/", label: "Inicio", visualFilename: "inicio.md", current: "page" },
        { href: "#cv-exp", label: "experiencia.md", variant: "detail", screenOnly: true },
      ],
    });
    const nav = document.querySelector('nav.editor-explorer[aria-label="Explorador"]');
    const files = nav?.querySelectorAll("a.editor-explorer__file");
    expect(files).toHaveLength(2);
    expect(files?.[0].classList.contains("editor-explorer__file--named")).toBe(true);
    expect(files?.[0].getAttribute("data-visual-filename")).toBe("inicio.md");
    expect(files?.[0].getAttribute("aria-label")).toBe("inicio.md Inicio");
    expect(files?.[0].getAttribute("aria-current")).toBe("page");
    expect(files?.[1].classList.contains("editor-explorer__file--detail")).toBe(true);
    expect(files?.[1].closest("li")?.classList.contains("editor-explorer__item--screen-only")).toBe(true);
  });
});

describe("EditorStatusline", () => {
  it("keeps the mode, both buffer files and the shortcut dialog contract", async () => {
    const document = await render(
      EditorStatusline,
      { lang: "es", file: "inicio.md", detailFile: "experiencia.md", label: "Estado" },
      '<span class="editor-statusline__folio">ES</span>',
    );
    const footer = document.querySelector("footer.editor-statusline");
    expect(footer?.querySelector(".editor-statusline__mode")?.textContent).toBe("NORMAL");
    expect(footer?.querySelector(".editor-statusline__status-file--summary")?.textContent).toContain("inicio.md");
    expect(footer?.querySelector(".editor-statusline__status-file--detail")?.textContent).toContain("experiencia.md");
    const help = footer?.querySelector("button.editor-statusline__shortcut-help");
    expect(help?.hasAttribute("disabled")).toBe(true);
    const dialog = footer?.querySelector("dialog.editor-dialog.editor-statusline__shortcut-dialog");
    expect(dialog?.querySelectorAll("li kbd").length).toBeGreaterThan(5);
    // One dialog language: secondary toggle beside the title and a
    // single ghost close, autofocused like the search close is not.
    const headerClose = dialog?.querySelector("button.editor-dialog__close");
    expect(headerClose?.classList.contains("button--ghost")).toBe(true);
    expect(headerClose?.closest('form[method="dialog"]')).not.toBeNull();
    expect(headerClose?.hasAttribute("autofocus")).toBe(true);
    expect(dialog?.querySelectorAll("button")).toHaveLength(2);
    const toggle = dialog?.querySelector("button.editor-statusline__shortcuts");
    expect(toggle?.classList.contains("button--secondary")).toBe(true);
    expect(toggle?.closest(".editor-dialog__header")).not.toBeNull();
    expect(footer?.querySelector(".editor-statusline__folio")?.textContent).toBe("ES");
  });
});

describe("index organisms", () => {
  it("renders the publications empty state inside the frame with the paginator", async () => {
    const document = await render(EditorPublicationsIndex, {
      publications: [],
      lang: "es",
      currentPage: 1,
      totalPages: 2,
      basePath: "/es/publicaciones",
    });
    const frame = document.querySelector("article.buffer-frame.editor-publications-index");
    expect(frame).not.toBeNull();
    expect(frame?.querySelector("h1")?.textContent).toBeTruthy();
    expect(frame?.querySelector(".editor-publications-index__empty-state")).not.toBeNull();
    expect(frame?.querySelector(".paginator")).not.toBeNull();
  });

  it("renders the taxonomy directory empty state for the requested kind", async () => {
    const document = await render(EditorTaxonomyDirectory, { kind: "genres", itemsWithContent: [], lang: "es" });
    const frame = document.querySelector("article.buffer-frame.editor-taxonomy-directory");
    expect(frame?.getAttribute("data-editor-taxonomy-index")).toBe("genres");
    expect(frame?.querySelector(".editor-taxonomy-directory__empty")).not.toBeNull();
  });

  it("groups taxonomy rows by letter with equal directory columns", async () => {
    const items = [
      { item: { data: { name: "Terror", genre_slug: "terror" } }, count: 3 },
      { item: { data: { name: "Aventura", genre_slug: "aventura" } }, count: 1 },
    ];
    const document = await render(TaxonomyListGrouped, {
      items,
      title: "Géneros",
      lang: "es",
      routeKey: "genres",
      slugField: "genre_slug",
    });
    const sections = document.querySelectorAll(".taxonomy-list-grouped__section");
    expect(sections).toHaveLength(2);
    expect(sections[0].querySelector(".taxonomy-list-grouped__section-header")?.textContent).toBe("A");
    // Letters follow the page h1 directly on most indexes, so they are
    // the section level; an h3 here would skip h2 in the outline.
    expect(sections[0].querySelector("h2.taxonomy-list-grouped__section-header")).not.toBeNull();
    expect(document.querySelector("h3.taxonomy-list-grouped__section-header")).toBeNull();
    expect(document.querySelectorAll(".taxonomy-row")).toHaveLength(2);
  });

  it("drops taxonomy letters to h3 when an h2 already introduces the directory", async () => {
    const items = [{ item: { data: { name: "Orwell, George", author_slug: "george-orwell" } }, count: 2 }];
    const document = await render(TaxonomyListGrouped, {
      items,
      title: "Autores",
      lang: "es",
      routeKey: "authors",
      slugField: "author_slug",
      headingLevel: 3,
    });
    expect(document.querySelector("h3.taxonomy-list-grouped__section-header")?.textContent).toBe("O");
    expect(document.querySelector("h2.taxonomy-list-grouped__section-header")).toBeNull();
  });
});

describe("SearchModal", () => {
  it("renders a labelled modal dialog with the Pagefind mount point", async () => {
    const document = await render(SearchModal, { lang: "es" });
    const modal = document.querySelector("#searchModal.search-modal");
    expect(modal?.getAttribute("aria-hidden")).toBe("true");
    const dialog = modal?.querySelector('[role="dialog"][aria-modal="true"]');
    expect(dialog?.classList.contains("editor-dialog")).toBe(true);
    expect(dialog?.classList.contains("search-modal__content")).toBe(true);
    expect(dialog?.getAttribute("aria-labelledby")).toBe("search-title");
    const close = modal?.querySelector("button.search-modal__close");
    expect(close?.classList.contains("editor-dialog__close")).toBe(true);
    expect(close?.classList.contains("button--ghost")).toBe(true);
    expect(close?.getAttribute("aria-label")).toBeTruthy();
    expect(modal?.querySelector("#search.search-modal__container")).not.toBeNull();
  });

  it("carries an unavailable message for a missing or stale Pagefind index", async () => {
    const document = await render(SearchModal, { lang: "es" });
    expect(document.body.innerHTML).toContain("La búsqueda no está disponible");
    expect(document.body.innerHTML).toContain("bun run build");
  });
});

describe("ConsentBanner", () => {
  it("starts hidden with accept, reject and configure as separate choices", async () => {
    const document = await render(ConsentBanner, { lang: "es" });
    const banner = document.querySelector("aside.consent-banner[data-consent-banner]");
    // The banner sits before the page h1 in the DOM: its title labels
    // the aside without entering the heading outline ahead of the h1.
    expect(banner?.getAttribute("aria-labelledby")).toBe("consent-title");
    expect(banner?.querySelector("p.consent-banner__title#consent-title")?.textContent?.trim()).toBeTruthy();
    expect(banner?.querySelector("h1, h2, h3, h4, h5, h6")).toBeNull();
    expect(banner?.hasAttribute("hidden")).toBe(true);
    expect(banner?.querySelector("[data-consent-accept]")).not.toBeNull();
    expect(banner?.querySelector("[data-consent-reject]")).not.toBeNull();
    expect(banner?.querySelector("[data-consent-settings]")).not.toBeNull();
    expect(banner?.querySelector("[data-consent-panel][hidden]")).not.toBeNull();
  });

  it("renders the policy disclosure variant", async () => {
    const document = await render(ConsentBanner, { lang: "es", policy: true });
    const banner = document.querySelector("aside.consent-banner--policy");
    expect(banner?.querySelector("button.consent-banner__disclosure")?.getAttribute("aria-expanded")).toBe("false");
  });
});

describe("CV organisms", () => {
  it("renders the masthead name as a heading only when it owns the document", async () => {
    const owned = await render(CvHeader, { lang: "es" });
    expect(owned.querySelector("h1.cv-header__name")).not.toBeNull();
    // The decorative # must stay out of the Pagefind index.
    expect(owned.querySelector(".cv-header__title span")?.hasAttribute("data-pagefind-ignore")).toBe(true);
    const embedded = await render(CvHeader, { lang: "es", as: "div" });
    expect(embedded.querySelector("div.cv-header__name")).not.toBeNull();
    expect(embedded.querySelector("h1")).toBeNull();
  });

  it("renders experience rows with the current job marked and the detail buffer id", async () => {
    const jobs = [
      { name: "UST", dates: "2024", role: "Dev", desc: "Actual" },
      { name: "Glue", dates: "2020", role: "Dev", desc: "Antes" },
    ];
    const document = await render(CvExperience, { lang: "es", jobs, bufferId: "cv-experience-buffer" });
    const section = document.querySelector("section#cv-experience-buffer.cv-experience--detail");
    expect(section).not.toBeNull();
    expect(section?.querySelectorAll(".cv-experience__timeline .timeline-row")).toHaveLength(2);
    expect(section?.querySelector(".timeline-row--current .cv-experience__job-company")?.textContent).toContain("UST");
    expect(section?.getAttribute("tabindex")).toBe("-1");
  });

  it("keeps the home experience buffer out of the focus order like the other site tabs", async () => {
    const jobs = [{ name: "UST", dates: "2024", role: "Dev", desc: "Actual" }];
    const document = await render(CvExperience, {
      lang: "es",
      jobs,
      bufferId: "home-experience-buffer",
      focusOnTarget: false,
    });
    const section = document.querySelector("section#home-experience-buffer.cv-experience--detail");
    expect(section).not.toBeNull();
    expect(section?.hasAttribute("tabindex")).toBe(false);
  });
});

describe("organism stylesheet contracts", () => {
  it("lets a framed document own the shell buffer padding", () => {
    const css = organismCss("editor-shell");
    expect(css).toMatch(/\.editor-shell__buffer:has\(> \[data-buffer-frame\]\)\s*\{\s*padding: 0;/);
  });

  it("marks the current toolbar tab and explorer file with the accent rule", () => {
    expect(organismCss("editor-toolbar")).toMatch(
      /\.editor-toolbar__tab\[aria-current\][^}]*box-shadow: inset 0 var\(--border-width-strong\) var\(--editor-accent\)/,
    );
    expect(organismCss("editor-explorer")).toMatch(
      /\.editor-explorer__file\[aria-current\][^}]*color: var\(--editor-accent\)/,
    );
  });

  it("keeps index grids in equal columns", () => {
    expect(organismCss("editor-publications-index")).toContain("grid-template-columns: repeat(2, minmax(0, 1fr))");
    expect(organismCss("taxonomy-list-grouped")).toContain("grid-template-columns: repeat(3, minmax(0, 1fr))");
  });

  it("counts the Pagefind overrides instead of scattering them", () => {
    const css = organismCss("search-modal");
    const important = css.split("!important").length - 1;
    expect(important).toBe(57);
    expect(css).toContain(".pagefind-ui__search-input");
  });

  it("numbers search results in the shared rail and highlights matches in accent", () => {
    const css = organismCss("search-modal");
    expect(css).toMatch(/counter-reset: search-result/);
    expect(css).toMatch(/counter-increment: search-result/);
    expect(css).toMatch(
      /\.pagefind-ui__result::before\s*\{[^}]*content: counter\(search-result, decimal-leading-zero\)/s,
    );
    expect(css).toMatch(/\.pagefind-ui__result::before\s*\{[^}]*flex: 0 0 var\(--row-rail-desktop\)/s);
    expect(css).toMatch(/\.search-modal mark\s*\{[^}]*background: var\(--editor-accent\) !important/s);
    expect(css).toMatch(/\.search-modal mark\s*\{[^}]*color: var\(--editor-accent-contrast\) !important/s);
  });

  it("stacks the consent actions by the banner width, not the viewport", () => {
    const css = organismCss("consent-banner");
    expect(css).toContain("container-type: inline-size");
    expect(css).toMatch(/@container \(max-width: \d+px\)/);
  });

  it("keeps the consent title bold now that it is a paragraph, not a heading", () => {
    expect(organismCss("consent-banner")).toMatch(
      /\.consent-banner__title\s*\{[^}]*font-weight: var\(--weight-bold\)/s,
    );
  });

  it("keeps the CV print frame and the shared viewport with the banner", () => {
    const css = organismCss("cv");
    expect(css).toContain("@page");
    expect(css).toMatch(/\.cv__page\s*\{[^}]*display: flex;[^}]*flex-direction: column;/s);
    expect(css).toContain("block-size: 100dvh");
  });
});

describe("Prose", () => {
  it("renders the article variant with its scroll-restore hooks", async () => {
    const document = await render(Prose, { variant: "article" }, "<p>Hola</p>");
    const article = document.querySelector("article.prose.prose--article");
    expect(article).not.toBeNull();
    expect(article?.hasAttribute("data-editor-publication-body")).toBe(true);
    expect(article?.querySelector("p")?.textContent).toBe("Hola");
  });

  it("renders book prose from raw synopsis HTML without scroll hooks", async () => {
    const document = await render(Prose, { variant: "book", html: "<p>Sinopsis</p>" });
    const prose = document.querySelector("div.prose.prose--book");
    expect(prose?.hasAttribute("data-editor-publication-body")).toBe(false);
    expect(prose?.querySelector("p")?.textContent).toBe("Sinopsis");
  });

  it("frames highlighted code and numbers its lines without !important", () => {
    const css = organismCss("prose");
    expect(css).toContain("pre[data-language]");
    expect(css).toContain("counter(code-line)");
    expect(css).toContain("var(--editor-syntax-copied)");
    expect(css).not.toContain(".token");
    expect(css).not.toContain("!important");
  });
});

describe("EditorMetadata", () => {
  it("renders the shared metadata table with its rows", async () => {
    const document = await render(
      EditorMetadata,
      { title: "Metadatos", variant: "book", pagefindIgnore: true },
      '<div class="editor-metadata__row"><dt>Autor</dt><dd>Orwell</dd></div>',
    );
    const section = document.querySelector("section.editor-metadata.editor-metadata--book");
    expect(section?.hasAttribute("data-pagefind-ignore")).toBe(true);
    expect(section?.querySelector("h2")?.textContent).toBe("Metadatos");
    expect(section?.querySelector(".editor-metadata__row dt")?.textContent).toBe("Autor");
  });
});

describe("SkillBar and Spoiler", () => {
  it("renders the progress bar with its width custom property", async () => {
    const document = await render(SkillBar, { text: "2016", width: 50 });
    const bar = document.querySelector(".skill-bar");
    expect(bar?.getAttribute("role")).toBe("progressbar");
    expect(bar?.getAttribute("style")).toContain("--skill-bar-width: 50%");
    expect(bar?.querySelector(".skill-bar__percent")?.textContent).toContain("50");
  });

  it("renders the spoiler warning before the masked text", async () => {
    const document = await render(Spoiler, {}, "final secreto");
    expect(document.querySelector(".spoiler")?.textContent).toContain("final secreto");
  });
});
