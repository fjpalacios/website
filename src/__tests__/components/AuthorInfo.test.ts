// AuthorInfo is one molecule: its photo column comes from the shared
// row token and no page stylesheet re-styles its block.

import fs from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

const MOLECULE_CSS = path.resolve(__dirname, "../../components/molecules/author-info/author-info.css");

describe("AuthorInfo molecule", () => {
  it("aligns the biography text on the shared photo column token", () => {
    const css = fs.readFileSync(MOLECULE_CSS, "utf8");
    expect(css).toContain("grid-template-columns: var(--row-author-photo) minmax(0, 1fr)");
    expect(css).toContain("@layer molecules {");
  });
});
