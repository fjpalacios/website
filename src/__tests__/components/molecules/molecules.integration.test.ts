// Rendered contracts for the frame molecules: breadcrumb semantics and
// link states, the single buffer frame geometry, and the YAML
// frontmatter rows callers rely on. Runs with vitest.astro.config.ts.

import { readFileSync } from "node:fs";
import { join } from "node:path";

import Breadcrumbs from "@components/molecules/breadcrumbs/Breadcrumbs.astro";
import BufferFrame from "@components/molecules/buffer-frame/BufferFrame.astro";
import EditorDialog from "@components/molecules/editor-dialog/EditorDialog.astro";
import Frontmatter from "@components/molecules/frontmatter/Frontmatter.astro";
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

async function renderWithSlots(
  component: Parameters<typeof container.renderToString>[0],
  props: Record<string, unknown>,
  slots: Record<string, string>,
): Promise<InstanceType<typeof Window>["document"]> {
  const html = await container.renderToString(component, { props, slots });
  const testWindow = new Window();
  testWindow.document.body.innerHTML = html;
  windows.push(testWindow);
  return testWindow.document;
}

function moleculeCss(name: string): string {
  return readFileSync(join(process.cwd(), `src/components/molecules/${name}/${name}.css`), "utf8");
}

const trail = [{ label: "Inicio", url: "/es/" }, { label: "Libros", url: "/es/libros/" }, { label: "Estantería" }];

describe("Breadcrumbs", () => {
  it("renders the trail with hidden separators and a non-linked current page", async () => {
    const document = await render(Breadcrumbs, { items: trail, ariaLabel: "migas de pan" });
    const nav = document.querySelector('nav.breadcrumbs[aria-label="migas de pan"]');
    expect(nav).not.toBeNull();
    const links = nav?.querySelectorAll("a.breadcrumbs__link");
    expect(links).toHaveLength(2);
    expect(links?.[0].getAttribute("href")).toBe("/es/");
    expect(links?.[1].textContent?.trim()).toBe("Libros");
    const separators = nav?.querySelectorAll('.breadcrumbs__separator[aria-hidden="true"]');
    expect(separators).toHaveLength(2);
    expect(separators?.[0].textContent?.trim()).toBe("/");
    const current = nav?.querySelector('.breadcrumbs__current[aria-current="page"]');
    expect(current?.textContent?.trim()).toBe("Estantería");
    expect(nav?.querySelector('a[aria-current="page"]')).toBeNull();
    expect(nav?.getAttribute("data-pagefind-ignore")).toBe("");
  });

  it("renders the trail as an ordered list with one item per entry", async () => {
    const document = await render(Breadcrumbs, { items: trail, ariaLabel: "migas de pan" });
    const list = document.querySelector("nav.breadcrumbs > ol.breadcrumbs__list");
    expect(list).not.toBeNull();
    const entries = list ? [...list.children] : [];
    expect(entries).toHaveLength(3);
    expect(entries.every((entry) => entry.tagName === "LI" && entry.classList.contains("breadcrumbs__item"))).toBe(
      true,
    );
    // The first entry opens the trail bare; each later entry carries its
    // own hidden separator, and the current page closes its item unlinked.
    expect(entries[0].querySelector(".breadcrumbs__separator")).toBeNull();
    expect(entries[1].querySelector('.breadcrumbs__separator[aria-hidden="true"]')).not.toBeNull();
    expect(entries[2].querySelector(".breadcrumbs__separator--current")).not.toBeNull();
    expect(entries[2].querySelector('.breadcrumbs__current[aria-current="page"]')).not.toBeNull();
  });

  it("keeps the pagefind opt-out and caller placement class when given", async () => {
    const document = await render(Breadcrumbs, {
      items: trail,
      ariaLabel: "migas de pan",
      pagefindIgnore: true,
      className: "about-page__breadcrumbs",
    });
    const nav = document.querySelector("nav.breadcrumbs.about-page__breadcrumbs");
    expect(nav?.getAttribute("data-pagefind-ignore")).toBe("");
  });
});

describe("BufferFrame", () => {
  it("renders the requested element with caller class, data hooks and breadcrumbs", async () => {
    const document = await render(
      BufferFrame,
      {
        as: "article",
        className: "book-shelf-page",
        attributes: { "data-editor-book-shelf": true },
        breadcrumbs: { items: trail, ariaLabel: "migas de pan" },
      },
      "<h1>Mi estantería</h1>",
    );
    const frame = document.querySelector("article.buffer-frame.book-shelf-page");
    expect(frame).not.toBeNull();
    expect(frame?.hasAttribute("data-editor-book-shelf")).toBe(true);
    expect(frame?.querySelector("nav.breadcrumbs")).not.toBeNull();
    expect(frame?.querySelector("h1")?.textContent).toBe("Mi estantería");
  });

  it("defaults to a plain div without breadcrumbs", async () => {
    const document = await render(BufferFrame, {}, "<p>Contenido</p>");
    const frame = document.querySelector("div.buffer-frame");
    expect(frame).not.toBeNull();
    expect(frame?.querySelector("nav.breadcrumbs")).toBeNull();
  });
});

describe("Frontmatter", () => {
  it("renders YAML fences around aligned label and value rows", async () => {
    const document = await render(Frontmatter, {
      ariaLabel: "Mi estantería",
      items: [
        { label: "Libros físicos", value: 165 },
        { label: "Total", value: "165" },
      ],
    });
    const frontmatter = document.querySelector('.frontmatter[aria-label="Mi estantería"]');
    expect(frontmatter).not.toBeNull();
    const fences = frontmatter?.querySelectorAll('.frontmatter__fence[aria-hidden="true"]');
    expect(fences).toHaveLength(2);
    expect(fences?.[0].textContent?.trim()).toBe("---");
    const rows = frontmatter?.querySelectorAll(".frontmatter__row");
    expect(rows).toHaveLength(2);
    expect(rows?.[0].querySelector("dt.frontmatter__label")?.textContent?.trim()).toBe("Libros físicos");
    expect(rows?.[0].querySelector("dd.frontmatter__value")?.textContent?.trim()).toBe("165");
    expect(rows?.[1].querySelector("dd.frontmatter__value")?.textContent?.trim()).toBe("165");
  });
});

describe("EditorDialog", () => {
  it("renders the shared frame, header and ghost close around the body", async () => {
    const document = await renderWithSlots(
      EditorDialog,
      {
        title: "Buscar en el sitio",
        titleId: "search-title",
        closeLabel: "Cerrar búsqueda",
        className: "search-modal__content",
        closeClassName: "search-modal__close",
        attributes: { role: "dialog", "aria-modal": "true", "aria-labelledby": "search-title" },
      },
      { default: '<div id="search"></div>' },
    );
    const frame = document.querySelector("div.editor-dialog.search-modal__content");
    expect(frame?.getAttribute("role")).toBe("dialog");
    expect(frame?.querySelector("h2#search-title.editor-dialog__title")?.textContent?.trim()).toBe(
      "Buscar en el sitio",
    );
    const close = frame?.querySelector("button.editor-dialog__close.search-modal__close");
    expect(close?.classList.contains("button--ghost")).toBe(true);
    expect(close?.getAttribute("aria-label")).toBe("Cerrar búsqueda");
    expect(close?.querySelector('svg[aria-hidden="true"]')).not.toBeNull();
    expect(frame?.querySelector("#search")).not.toBeNull();
    expect(frame?.querySelector(".editor-dialog__close")?.hasAttribute("autofocus")).toBe(false);
  });

  it("renders a native dialog whose autofocus close submits the dialog form, with header actions", async () => {
    const document = await renderWithSlots(
      EditorDialog,
      {
        as: "dialog",
        title: "Atajos de teclado",
        titleId: "shortcut-help-title-es",
        closeLabel: "Cerrar",
        closeForm: true,
        closeAutofocus: true,
        className: "editor-statusline__shortcut-dialog",
        attributes: { "aria-labelledby": "shortcut-help-title-es" },
      },
      { default: "<ul></ul>", "header-actions": '<button type="button">[ ON ]</button>' },
    );
    const frame = document.querySelector("dialog.editor-dialog.editor-dialog--native");
    expect(frame).not.toBeNull();
    const form = frame?.querySelector('form[method="dialog"].editor-dialog__close-form');
    expect(form?.querySelector("button.editor-dialog__close")?.getAttribute("type")).toBe("submit");
    expect(form?.querySelector("button.editor-dialog__close")?.hasAttribute("autofocus")).toBe(true);
    expect(frame?.querySelector(".editor-dialog__header button")?.textContent).toBe("[ ON ]");
  });
});

describe("molecule stylesheet contracts", () => {
  it("gives breadcrumb links the shared target size and a visible focus ring", () => {
    const css = moleculeCss("breadcrumbs");
    expect(css).toContain("min-block-size: var(--target-min)");
    expect(css).toContain("min-inline-size: var(--target-min)");
    expect(css).toMatch(/\.breadcrumbs__link:focus-visible\s*\{[^}]*outline:[^}]*var\(--editor-focus\)/);
  });

  it("keeps breadcrumb links muted at rest, accent and underlined on hover", () => {
    const css = moleculeCss("breadcrumbs");
    expect(css).toMatch(/\.breadcrumbs__link\s*\{[^}]*color: var\(--editor-muted\)/);
    expect(css).toMatch(/\.breadcrumbs__link\s*\{[^}]*text-decoration: none/);
    expect(css).toMatch(
      /\.breadcrumbs__link:hover[^{]*\{[^}]*color: var\(--editor-accent\)[^}]*text-decoration-line: underline/s,
    );
    expect(css).not.toContain("--editor-tint");
    expect(css).toMatch(/\.breadcrumbs__current\s*\{[^}]*color: var\(--editor-foreground\)/);
  });

  it("frames the buffer at the shared measure with one padding scale", () => {
    const css = moleculeCss("buffer-frame");
    expect(css).toContain("max-inline-size: var(--measure-frame)");
    expect(css).toContain("padding-inline: var(--space-32)");
    expect(css).toContain("@media (max-width: 767px)");
    expect(css).toContain("padding-inline: var(--space-16)");
  });

  it("frames every editor dialog with the accent rule, one header and a thin accent scrollbar", () => {
    const css = moleculeCss("editor-dialog");
    expect(css).toMatch(/\.editor-dialog\s*\{[^}]*border: var\(--border-width\) solid var\(--editor-accent\)/s);
    expect(css).toMatch(/\.editor-dialog\s*\{[^}]*background: var\(--editor-surface\)/s);
    expect(css).toMatch(/\.editor-dialog\s*\{[^}]*scrollbar-width: thin/s);
    expect(css).toMatch(/\.editor-dialog\s*\{[^}]*scrollbar-color: var\(--editor-accent\) var\(--editor-surface\)/s);
    expect(css).toMatch(/\.editor-dialog__close\s*\{[^}]*inline-size: var\(--target-min\)/s);
    expect(css).toMatch(/\.editor-dialog__close\s*\{[^}]*block-size: var\(--target-min\)/s);
    // A closed native dialog stays hidden: only the open one becomes flex.
    expect(css).toMatch(/\.editor-dialog--native\[open\]\s*\{[^}]*display: flex/s);
  });

  it("lets the summary box fill its context instead of capping it", () => {
    const css = moleculeCss("editor-box");
    // Stats and shelf boxes end on the same edge as their rows; the
    // book facts box is bounded by its masthead, not by the box.
    expect(css).not.toContain("max-inline-size");
    expect(css).toMatch(/\.editor-box\s*\{[^}]*border: var\(--border-width\) solid var\(--editor-rule\)/s);
  });

  it("aligns frontmatter values in one tabular column", () => {
    const css = moleculeCss("frontmatter");
    expect(css).toContain("grid-template-columns: repeat(2, minmax(0, 1fr))");
    expect(css).toContain("grid-template-columns: minmax(0, 1fr) var(--frontmatter-value)");
    expect(css).toMatch(/\.frontmatter__value\s*\{[^}]*font-variant-numeric: tabular-nums/);
    expect(css).toMatch(/\.frontmatter__value\s*\{[^}]*text-align: end/);
  });
});
