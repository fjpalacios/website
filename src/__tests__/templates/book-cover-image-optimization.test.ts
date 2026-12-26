import fs from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

const MASTHEAD_PATH = path.resolve(__dirname, "../../components/organisms/editor-book/EditorBookMasthead.astro");
const BOOK_DETAIL_PATH = path.resolve(__dirname, "../../templates/books-detail-page/BooksDetailPage.astro");

describe("Book cover image optimization source guards", () => {
  it("keeps the masthead cover srcset limited to 1x and 2x widths", () => {
    const masthead = fs.readFileSync(MASTHEAD_PATH, "utf8");

    expect(masthead).toMatch(/widths=\{\[100,\s*200\]\}/);
    expect(masthead).not.toMatch(/widths=\{\[400,\s*800,\s*1200,\s*1600\]\}/);
  });

  it("computes the optimized WebP from the selected cover image", () => {
    const template = fs.readFileSync(BOOK_DETAIL_PATH, "utf8");

    expect(template).toMatch(/import\s*\{[^}]*getImage[^}]*\}\s*from\s*["']astro:assets["']/);
    expect(template).toMatch(/getImage\s*\(\s*\{[^}]*src:\s*cover[^}]*format:\s*["']webp["'][^}]*\}\s*\)/);
  });
});
