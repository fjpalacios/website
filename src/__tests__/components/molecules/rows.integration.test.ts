// Rendered contracts for the row and metadata molecules: one treatment
// per piece, token columns so equivalent rows align, and accessible
// states. Runs with vitest.astro.config.ts.

import { readFileSync } from "node:fs";
import { join } from "node:path";

import Share from "@components/molecules/share/Share.astro";
import TextArea from "@components/molecules/text-area/TextArea.astro";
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
    expect(share?.querySelector("h2.share__title")?.textContent).toContain("##");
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

  it("author info uses the shared photo column", () => {
    const css = moleculeCss("author-info");
    expect(css).toContain("grid-template-columns: var(--row-author-photo) minmax(0, 1fr)");
  });
});
