import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, it, expect } from "vitest";

/**
 * Architecture Test: Editor design tokens
 *
 * The "Búfer activo" language is shared between the CV and the site
 * shell. Its palette, geometry and typography live in
 * src/styles/tokens.css, so a component stylesheet that keeps its own
 * literals silently forks the design system.
 */

const RUNTIME_TOKENS = join(process.cwd(), "src/styles/tokens.css");
const CV = join(process.cwd(), "src/components/organisms/cv/cv.css");

const read = (path: string): string => readFileSync(path, "utf8");

describe("editor design tokens", () => {
  it("keeps the CV organism free of palette and geometry literals", () => {
    const cv = read(CV);
    expect(cv).toContain("@layer organisms {");
    expect(cv).toContain("var(--print-paper)");
    expect(cv).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    for (const geometry of ["176px", "210mm", "296mm"]) {
      expect(cv).not.toContain(geometry);
    }
  });

  it("keeps one focus offset for every component", () => {
    const runtime = read(RUNTIME_TOKENS);
    expect(runtime).toContain("--focus-offset: 2px;");
    expect(runtime).not.toContain("--focus-offset-wide");
  });

  it("pins the print palette in the runtime tokens", () => {
    const runtime = read(RUNTIME_TOKENS);
    for (const declaration of [
      "--print-ink: #1a1a2e;",
      "--print-paper: #ffffff;",
      "--print-rail: #f0f2f5;",
      "--print-muted: #4a5568;",
      "--print-rule: #e2e8f0;",
      "--print-accent: #8b6914;",
      "--a4-width: 210mm;",
      "--print-frame: 297mm;",
      "--rail-width: 248px;",
      "--rail-width-compact: 176px;",
    ]) {
      expect(runtime).toContain(declaration);
    }
  });
});
