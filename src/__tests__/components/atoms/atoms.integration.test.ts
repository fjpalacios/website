// Rendered contracts for the editor atoms: semantics, variants and the
// accessibility hooks (hidden decoration, accessible names, focus and
// target size) that callers rely on. Runs with vitest.astro.config.ts.

import { readFileSync } from "node:fs";
import { join } from "node:path";

import Badge from "@components/atoms/badge/Badge.astro";
import Button from "@components/atoms/button/Button.astro";
import Heading from "@components/atoms/heading/Heading.astro";
import Link from "@components/atoms/link/Link.astro";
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
  slot: string,
): Promise<InstanceType<typeof Window>["document"]> {
  const html = await container.renderToString(component, { props, slots: { default: slot } });
  const testWindow = new Window();
  testWindow.document.body.innerHTML = html;
  windows.push(testWindow);
  return testWindow.document;
}

function atomCss(name: string): string {
  return readFileSync(join(process.cwd(), `src/components/atoms/${name}/${name}.css`), "utf8");
}

describe("Heading", () => {
  it("renders a display h1 with a decorative # marker", async () => {
    const document = await render(Heading, { level: 1, size: "display" }, "404");
    const heading = document.querySelector("h1.heading--display");
    expect(heading?.textContent).toContain("404");
    expect(heading?.querySelector('.heading__marker[aria-hidden="true"]')?.textContent).toBe("#");
    // The marker is decoration for the eye only: Pagefind must not index
    // it into the result title or the excerpt.
    expect(heading?.querySelector(".heading__marker")?.hasAttribute("data-pagefind-ignore")).toBe(true);
  });

  it("defaults a level 2 heading to the section size with a ## marker", async () => {
    const document = await render(Heading, { level: 2 }, "Libros");
    const heading = document.querySelector("h2.heading--section");
    expect(heading?.querySelector(".heading__marker")?.textContent).toBe("##");
    expect(heading?.textContent).toBe("## Libros");
  });

  it("keeps the compact section size and caller hooks (id, tabindex, class)", async () => {
    const document = await render(
      Heading,
      { level: 2, size: "section-compact", id: "cv-title", tabindex: "-1", className: "cv__section-title" },
      "Experiencia",
    );
    const heading = document.querySelector("h2#cv-title");
    expect(heading?.classList.contains("heading--section-compact")).toBe(true);
    expect(heading?.classList.contains("cv__section-title")).toBe(true);
    expect(heading?.getAttribute("tabindex")).toBe("-1");
  });

  it("defaults a level 1 heading to the page size", async () => {
    const document = await render(Heading, { level: 1 }, "Libros");
    expect(document.querySelector("h1.heading--page")).not.toBeNull();
  });
});

describe("Link", () => {
  it("renders an inline link by default", async () => {
    const document = await render(Link, { href: "/es/" }, "Inicio");
    const link = document.querySelector("a.link--inline");
    expect(link?.getAttribute("href")).toBe("/es/");
    expect(link?.textContent?.trim()).toBe("Inicio");
  });

  it("keeps one textual treatment and one quiet treatment", () => {
    const css = atomCss("link");
    // In text, hover strengthens the link itself; the tint surface is
    // reserved for rows and standalone navigation.
    expect(css).toMatch(
      /\.link--inline:hover[^{]*\{[^}]*color: var\(--editor-accent-hover\)[^}]*text-decoration-thickness: var\(--border-width-strong\)/s,
    );
    expect(css).not.toMatch(/\.link--inline:hover[^{]*\{[^}]*background/s);
    expect(css).toMatch(/\.link--quiet\s*\{[^}]*padding-inline: var\(--space-8\)/s);
    expect(css).toMatch(
      /\.link--quiet:hover\s*\{[^}]*background: var\(--editor-tint\)[^}]*color: var\(--editor-accent\)/s,
    );
    expect(css).not.toContain("link--action");
  });

  it("renders the quiet variant and an explicit accessible name when given", async () => {
    const document = await render(Link, { href: "/es/", variant: "quiet", ariaLabel: "Inicio" }, "Inicio");
    const link = document.querySelector("a.link--quiet");
    expect(link?.getAttribute("aria-label")).toBe("Inicio");
  });
});

describe("Button", () => {
  it("renders the same action geometry as an anchor when it navigates", async () => {
    const document = await render(
      Button,
      {
        variant: "primary",
        href: "/es/",
        className: "not-found__action",
        attributes: { "data-action": "home" },
      },
      ":e Ir a inicio",
    );
    const link = document.querySelector("a.button.button--primary.not-found__action");
    expect(link?.getAttribute("href")).toBe("/es/");
    expect(link?.getAttribute("data-action")).toBe("home");
    expect(link?.hasAttribute("type")).toBe(false);
  });

  it("keeps every button variant on the tint-and-accent hover", () => {
    const css = atomCss("button");
    expect(css).toMatch(/\.button:hover\s*\{[^}]*background: var\(--editor-tint\)[^}]*color: var\(--editor-accent\)/s);
    expect(css).not.toMatch(/\.button--ghost:hover\s*\{[^}]*color: var\(--editor-foreground\)/s);
    expect(css).toContain("text-decoration: none");
  });

  it("renders a plain button by default, never an implicit submit", async () => {
    const document = await render(Button, {}, "Cancelar");
    const button = document.querySelector("button.button");
    expect(button?.getAttribute("type")).toBe("button");
    expect(button?.textContent?.trim()).toBe("Cancelar");
    expect(button?.hasAttribute("hidden")).toBe(false);
  });

  it("renders the primary, secondary and ghost variants of one button system", async () => {
    for (const variant of ["primary", "secondary", "ghost"] as const) {
      const document = await render(Button, { variant }, "Cerrar");
      expect(document.querySelector(`button.button--${variant}`)?.textContent?.trim()).toBe("Cerrar");
    }
    const plain = await render(Button, {}, "Cancelar");
    expect(plain.querySelector("button.button--secondary")).not.toBeNull();
  });

  it("carries disabled, pressed, labelledby and autofocus for dialog controls", async () => {
    const document = await render(
      Button,
      { variant: "secondary", disabled: true, ariaPressed: true, ariaLabelledby: "title state", autofocus: true },
      "[ ON ]",
    );
    const button = document.querySelector("button.button--secondary");
    expect(button?.hasAttribute("disabled")).toBe(true);
    expect(button?.getAttribute("aria-pressed")).toBe("true");
    expect(button?.getAttribute("aria-labelledby")).toBe("title state");
    expect(button?.hasAttribute("autofocus")).toBe(true);
  });

  it("keeps id and hidden so a script can reveal and wire it", async () => {
    const document = await render(Button, { id: "cancel-redirect", hidden: true }, "Cancelar la redirección");
    const button = document.querySelector("button#cancel-redirect");
    expect(button?.hasAttribute("hidden")).toBe(true);
  });
});

describe("Badge", () => {
  it("renders the outline badge used for review language", async () => {
    const document = await render(Badge, {}, "EN");
    const badge = document.querySelector(".badge--outline");
    expect(badge?.textContent?.trim()).toBe("EN");
  });

  it("hides the visible code and exposes the full label when one is given", async () => {
    const document = await render(Badge, { ariaLabel: "Reseña en inglés", className: "shelf__badge" }, "EN");
    const badge = document.querySelector(".badge.shelf__badge");
    expect(badge?.querySelector('[aria-hidden="true"]')?.textContent).toBe("EN");
    expect(badge?.querySelector(".badge__label")?.textContent).toBe("Reseña en inglés");
  });

  it("renders the filled badge used for status codes", async () => {
    const document = await render(Badge, { variant: "filled" }, "E484");
    expect(document.querySelector(".badge--filled")?.textContent?.trim()).toBe("E484");
  });
});

describe("atom stylesheet contracts", () => {
  it("gives standalone link and button targets the shared minimum size", () => {
    expect(atomCss("link")).toContain("min-block-size: var(--target-min)");
    expect(atomCss("button")).toContain("min-block-size: var(--target-min)");
  });

  it("keeps a visible focus ring on link and button", () => {
    expect(atomCss("link")).toContain(":focus-visible");
    expect(atomCss("button")).toContain(":focus-visible");
    expect(atomCss("link")).toContain("var(--editor-focus)");
    expect(atomCss("button")).toContain("var(--editor-focus)");
  });

  it("gives the primary button the accent fill and the ghost button no fill", () => {
    expect(atomCss("button")).toMatch(
      /\.button--primary\s*\{[^}]*background: var\(--editor-accent\)[^}]*color: var\(--editor-accent-contrast\)/s,
    );
    expect(atomCss("button")).toMatch(
      /\.button--ghost\s*\{[^}]*border-color: transparent[^}]*background: transparent[^}]*color: var\(--editor-muted\)/s,
    );
    expect(atomCss("button")).toMatch(/\.button--secondary\s*\{[^}]*background: var\(--editor-surface\)/s);
  });

  it("hides a hidden button despite its flex display", () => {
    expect(atomCss("button")).toMatch(/\.button\[hidden\]\s*\{\s*display:\s*none/);
  });
});
