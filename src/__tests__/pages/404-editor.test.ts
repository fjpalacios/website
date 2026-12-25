import fs from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

const NOT_FOUND_PATH = path.resolve(__dirname, "../../pages/404.astro");
const TEMPLATE_PATH = path.resolve(__dirname, "../../templates/not-found/NotFound.astro");
const CSS_PATH = path.resolve(__dirname, "../../templates/not-found/not-found.css");
const SPANISH_LOCALE_PATH = path.resolve(__dirname, "../../locales/es/common.json");
const ENGLISH_LOCALE_PATH = path.resolve(__dirname, "../../locales/en/common.json");

describe("404 editor shell contract", () => {
  it("renders in the editor shell as 404.md, not the legacy Layout", () => {
    const source = fs.readFileSync(NOT_FOUND_PATH, "utf8");

    expect(source).toContain('import EditorShell from "@components/organisms/editor-shell/EditorShell.astro"');
    expect(source).not.toContain('import Layout from "@layouts/Layout.astro"');
    expect(source).toContain('activeFile="404.md"');
    expect(source).toContain("NotFound");
    expect(fs.readFileSync(TEMPLATE_PATH, "utf8")).toContain("data-editor-not-found");
  });

  it("publishes a noindex head without hreflang alternates", () => {
    const source = fs.readFileSync(NOT_FOUND_PATH, "utf8");

    expect(source).toContain('robots: "noindex, follow"');
    expect(source).toContain("alternates: []");
  });

  it("keeps the countdown cancellable and off under reduced motion", () => {
    const source = fs.readFileSync(TEMPLATE_PATH, "utf8");

    expect(source).toContain('t(lang, "notFound.cancelRedirect")');
    expect(source).toContain("prefers-reduced-motion");
    expect(source).toContain('id="redirect-text"');
  });

  it("styles the buffer with editor tokens only", () => {
    const css = fs.readFileSync(CSS_PATH, "utf8");

    expect(css).toContain("var(--editor-");
    expect(css).not.toContain("!important");
    expect(css).not.toContain("var(--color-");
    expect(css).not.toContain("linear-gradient");
  });

  it("composes the buffer from the atoms inside the frame molecule", () => {
    const source = fs.readFileSync(TEMPLATE_PATH, "utf8");

    for (const atom of ["heading/Heading", "link/Link", "button/Button", "badge/Badge"]) {
      expect(source).toContain(`@components/atoms/${atom}.astro`);
    }
    expect(source).toContain("@components/molecules/buffer-frame/BufferFrame.astro");
  });

  it("localizes the cancel action in both languages", () => {
    const spanish = JSON.parse(fs.readFileSync(SPANISH_LOCALE_PATH, "utf8")) as {
      notFound: { cancelRedirect: string };
    };
    const english = JSON.parse(fs.readFileSync(ENGLISH_LOCALE_PATH, "utf8")) as {
      notFound: { cancelRedirect: string };
    };

    expect(spanish.notFound.cancelRedirect).toBe("Cancelar la redirección");
    expect(english.notFound.cancelRedirect).toBe("Cancel the redirect");
  });
});
