import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

// A preload whose URL matches no srcset candidate downloads the cover
// twice; the rendered cover is already eager with fetchpriority=high,
// so detail pages publish no image preload at all. The OG/JSON-LD image
// still comes from getImage() so social cards serve WebP, not the raw JPG.
const read = (path: string): string => readFileSync(join(process.cwd(), path), "utf8");

const DETAIL_TEMPLATES = [
  "src/templates/books-detail-page/BooksDetailPage.astro",
  "src/templates/tutorials-detail-page/TutorialsDetailPage.astro",
  "src/templates/posts-detail-page/PostsDetailPage.astro",
];

describe("cover image contract", () => {
  it.each(DETAIL_TEMPLATES)("%s publishes no image preload", (path) => {
    expect(read(path)).not.toMatch(/preloadImage|rel="preload" as="image"/);
  });

  it("the layout emits no image preload either", () => {
    expect(read("src/layouts/EditorLayout.astro")).not.toMatch(/as="image"/);
  });

  it.each(DETAIL_TEMPLATES)("%s derives its social image with getImage webp", (path) => {
    expect(read(path)).toMatch(/getImage\(\{[^}]*format: "webp"/);
  });

  it("the book cover renders eager at high priority with matching widths", () => {
    const masthead = read("src/components/organisms/editor-book/EditorBookMasthead.astro");
    expect(masthead).toContain('loading="eager"');
    expect(masthead).toContain('fetchpriority="high"');
    expect(masthead).toContain("widths={[100, 200]}");
    expect(masthead).toContain('sizes="100px"');
  });
});
