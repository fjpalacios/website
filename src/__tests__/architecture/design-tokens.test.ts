import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, it, expect } from "vitest";

/**
 * Architecture Test: Editor design tokens
 *
 * The "Búfer activo" language is shared between the CV and, later, the site
 * shell (odd/tasks/site-editor-shell.md). Its palette, geometry and typography
 * live in src/styles/design/_tokens.scss, so a page stylesheet that keeps its
 * own literals silently forks the design system.
 */

const TOKENS = join(process.cwd(), "src/styles/design/_tokens.scss");
const CV = join(process.cwd(), "src/styles/pages/cv.scss");

const read = (path: string): string => readFileSync(path, "utf8");

describe("editor design tokens", () => {
  it("defines the shared palette, geometry and typography in one module", () => {
    const tokens = read(TOKENS);
    for (const name of [
      "$accent:",
      "$accent-ink:",
      "$surface:",
      "$ink:",
      "$muted:",
      "$line:",
      "$paper:",
      "$rail-paper:",
      "$tint:",
      "$rail-width:",
      "$a4-width:",
      "$print-frame:",
      "$font:",
    ]) {
      expect(tokens).toContain(name);
    }
  });

  it("keeps cv.scss free of palette and geometry literals", () => {
    const cv = read(CV);
    expect(cv).toContain('@use "../design/tokens" as editor;');
    expect(cv).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    expect(cv).not.toMatch(/\$cv-[a-z-]+/);
    for (const geometry of ["176px", "210mm", "296mm"]) {
      expect(cv).not.toContain(geometry);
    }
  });
});
