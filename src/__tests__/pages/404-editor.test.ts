import fs from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

const ROOT_PAGE_PATH = path.resolve(__dirname, "../../pages/404.astro");
const SPANISH_PAGE_PATH = path.resolve(__dirname, "../../pages/es/404.astro");
const ENGLISH_PAGE_PATH = path.resolve(__dirname, "../../pages/en/404.astro");
const PAGE_TEMPLATE_PATH = path.resolve(__dirname, "../../templates/not-found-page/NotFoundPage.astro");
const TEMPLATE_PATH = path.resolve(__dirname, "../../templates/not-found/NotFound.astro");
const CSS_PATH = path.resolve(__dirname, "../../templates/not-found/not-found.css");
const ASTRO_CONFIG_PATH = path.resolve(__dirname, "../../../astro.config.mjs");

describe("404 editor shell contract", () => {
  it("renders every language through the shared editor shell page as 404.md", () => {
    const page = fs.readFileSync(PAGE_TEMPLATE_PATH, "utf8");

    expect(page).toContain('import EditorShell from "@components/organisms/editor-shell/EditorShell.astro"');
    expect(page).not.toContain('import Layout from "@layouts/Layout.astro"');
    expect(page).toContain('activeFile="404.md"');
    expect(page).toContain("NotFound");
    expect(fs.readFileSync(TEMPLATE_PATH, "utf8")).toContain("data-editor-not-found");
  });

  it("builds one 404 document per language plus the root fallback", () => {
    expect(fs.readFileSync(ROOT_PAGE_PATH, "utf8")).toContain("NotFoundPage");
    expect(fs.readFileSync(SPANISH_PAGE_PATH, "utf8")).toContain('lang="es"');
    expect(fs.readFileSync(ENGLISH_PAGE_PATH, "utf8")).toContain('lang="en"');
    // Cloudflare Pages picks the closest 404.html, so the build must
    // place one under each language prefix, not only at the root.
    expect(fs.readFileSync(ASTRO_CONFIG_PATH, "utf8")).toContain("localized404()");
  });

  it("publishes a noindex head without hreflang alternates", () => {
    const page = fs.readFileSync(PAGE_TEMPLATE_PATH, "utf8");

    expect(page).toContain('robots: "noindex, follow"');
    expect(page).toContain("alternates: []");
  });

  it("never auto-redirects and keeps the :e exit to the language home", () => {
    const template = fs.readFileSync(TEMPLATE_PATH, "utf8");

    expect(template).not.toContain("cancelRedirect");
    expect(template).not.toContain("setInterval");
    expect(template).not.toContain("window.location.href");
    expect(template).toContain("not-found__command");
    expect(template).toContain(":e");
    // The baked path is the 404 document itself; the real missing
    // route is what the E484 diagnostic must show.
    expect(template).toContain("window.location.pathname");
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

    for (const atom of ["heading/Heading", "button/Button", "badge/Badge"]) {
      expect(source).toContain(`@components/atoms/${atom}.astro`);
    }
    expect(source).toContain("@components/molecules/buffer-frame/BufferFrame.astro");
  });
});
