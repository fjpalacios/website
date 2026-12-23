import fs from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

const NOT_FOUND_PATH = path.resolve(__dirname, "../../pages/404.astro");
const SCSS_PATH = path.resolve(__dirname, "../../styles/components/editor-not-found.scss");
const SPANISH_LOCALE_PATH = path.resolve(__dirname, "../../locales/es/common.json");
const ENGLISH_LOCALE_PATH = path.resolve(__dirname, "../../locales/en/common.json");

describe("404 editor shell contract", () => {
  it("renders in the editor shell as 404.md, not the legacy Layout", () => {
    const source = fs.readFileSync(NOT_FOUND_PATH, "utf8");

    expect(source).toContain('import EditorShell from "@/layouts/EditorShell.astro"');
    expect(source).not.toContain('import Layout from "@layouts/Layout.astro"');
    expect(source).toContain('activeFile="404.md"');
    expect(source).toContain("data-editor-not-found");
  });

  it("publishes a noindex head without hreflang alternates", () => {
    const source = fs.readFileSync(NOT_FOUND_PATH, "utf8");

    expect(source).toContain('robots: "noindex, follow"');
    expect(source).toContain("alternates: []");
  });

  it("keeps the countdown cancellable and off under reduced motion", () => {
    const source = fs.readFileSync(NOT_FOUND_PATH, "utf8");

    expect(source).toContain('t(lang, "notFound.cancelRedirect")');
    expect(source).toContain("prefers-reduced-motion");
    expect(source).toContain('id="redirect-text"');
  });

  it("styles the buffer with editor tokens only", () => {
    const scss = fs.readFileSync(SCSS_PATH, "utf8");

    expect(scss).toContain("var(--editor-");
    expect(scss).not.toContain("!important");
    expect(scss).not.toContain("var(--color-");
    expect(scss).not.toContain("linear-gradient");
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
