/**
 * Integration tests for the taxonomy pipeline exposed by src/utils/taxonomyPages.ts
 *
 * These tests cross real module boundaries: the `astro:content` collection loader is the
 * only mock, while `@/utils/blog` summary mapping, `config/languages` (alternate language
 * resolution), `config/pagination` and the taxonomy configs are the production ones. The
 * fixtures describe a bilingual catalogue (ES/EN genres, books and posts) so the assertions
 * describe what the generated taxonomy pages actually publish, not how filtering is coded.
 */

import { getCollection, type CollectionEntry } from "astro:content";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { createMockContact } from "@/__tests__/__helpers__";
import type { LanguageKey } from "@/types";
import { generateTaxonomyDetailPaths, TAXONOMY_CONFIGS } from "@/utils/taxonomyPages";

interface ContentOverrides {
  title?: string;
  date?: string;
  categories?: string[];
  genres?: string[];
}

const book = (slug: string, language: LanguageKey, overrides: ContentOverrides = {}): CollectionEntry<"books"> =>
  ({
    id: `${slug}.mdx`,
    collection: "books",
    data: {
      title: overrides.title ?? slug,
      post_slug: slug,
      excerpt: `Excerpt ${slug}`,
      language,
      date: new Date(overrides.date ?? "2024-01-01"),
      categories: overrides.categories ?? [],
      genres: overrides.genres ?? [],
      challenges: [],
      score: 4,
    },
  }) as unknown as CollectionEntry<"books">;

const post = (slug: string, language: LanguageKey, overrides: ContentOverrides = {}): CollectionEntry<"posts"> =>
  ({
    id: `${slug}.mdx`,
    collection: "posts",
    data: {
      title: overrides.title ?? slug,
      post_slug: slug,
      excerpt: `Excerpt ${slug}`,
      language,
      date: new Date(overrides.date ?? "2024-01-01"),
      categories: overrides.categories ?? [],
    },
  }) as CollectionEntry<"posts">;

const genre = (slug: string, language: LanguageKey, i18n?: string): CollectionEntry<"genres"> =>
  ({
    id: `${slug}.json`,
    collection: "genres",
    data: { name: slug, genre_slug: slug, language, ...(i18n === undefined ? {} : { i18n }) },
  }) as CollectionEntry<"genres">;

const category = (slug: string, language: LanguageKey, i18n?: string): CollectionEntry<"categories"> =>
  ({
    id: `${slug}.json`,
    collection: "categories",
    data: { name: slug, category_slug: slug, language, ...(i18n === undefined ? {} : { i18n }) },
  }) as CollectionEntry<"categories">;

// Bilingual catalogue: two genres translated both ways, one genre translated but unused in
// English, one genre that only exists in Spanish, and a book-review category on both types.
const genres = [
  genre("ficcion", "es", "fiction"),
  genre("terror", "es", "horror"),
  genre("fantastico", "es", "fantasy"),
  genre("poesia", "es"),
  genre("fiction", "en", "ficcion"),
  genre("horror", "en", "terror"),
  genre("fantasy", "en", "fantastico"),
];

const categories = [category("libros", "es", "books"), category("books", "en", "libros")];

const books = [
  book("apocalipsis", "es", { genres: ["ficcion", "terror"], categories: ["libros"], date: "2024-05-01" }),
  book("it", "es", { genres: ["ficcion"], date: "2024-06-01" }),
  book("el-resplandor", "es", { categories: ["libros"], date: "2024-07-01" }),
  book("holly", "en", { genres: ["fiction"], date: "2025-01-01" }),
  book("misery", "en", { genres: ["horror"], date: "2025-02-01" }),
];

const posts = [post("resena-apocalipsis", "es", { categories: ["libros"], date: "2024-04-01" })];

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(getCollection).mockImplementation(async (collection: string) => {
    if (collection === "genres") return genres;
    if (collection === "categories") return categories;
    if (collection === "books") return books;
    if (collection === "posts") return posts;
    return [];
  });
});

const contact = createMockContact();

describe("taxonomy detail pages for a bilingual catalogue", () => {
  it("publishes the Spanish genre content as book summaries, newest first, with its translation flag", async () => {
    const paths = await generateTaxonomyDetailPaths(TAXONOMY_CONFIGS.genres, "es", contact);

    const fictionPage = paths.find((path) => path.slug === "ficcion");

    expect(fictionPage?.props.hasTargetContent).toBe(true);
    expect(fictionPage?.props.totalItems).toBe(2);
    expect(fictionPage?.props.content.map((summary) => [summary.type, summary.slug])).toEqual([
      ["book", "it"],
      ["book", "apocalipsis"],
    ]);
  });

  it("resolves the translation the other way round, from English into Spanish", async () => {
    const paths = await generateTaxonomyDetailPaths(TAXONOMY_CONFIGS.genres, "en", contact);

    const horrorPage = paths.find((path) => path.slug === "horror");

    expect(horrorPage?.props.hasTargetContent).toBe(true);
    expect(horrorPage?.props.content.map((summary) => summary.slug)).toEqual(["misery"]);
  });

  it("keeps the translation flag for a genre whose translated counterpart exists but has no books", async () => {
    // The detail-page flag tracks taxonomy existence only: the ES page links to /en/genres/fantasy
    // because that genre is published in English, independently of how many books use it.
    const paths = await generateTaxonomyDetailPaths(TAXONOMY_CONFIGS.genres, "es", contact);

    const fantasyPage = paths.find((path) => path.slug === "fantastico");

    expect(fantasyPage?.props.content).toEqual([]);
    expect(fantasyPage?.props.hasTargetContent).toBe(true);
  });

  it("withholds the translation flag when the genre has no translated counterpart at all", async () => {
    const paths = await generateTaxonomyDetailPaths(TAXONOMY_CONFIGS.genres, "es", contact);

    expect(paths.find((path) => path.slug === "poesia")?.props.hasTargetContent).toBe(false);
  });

  it("merges posts and books for a category taxonomy page, ordered by date", async () => {
    const paths = await generateTaxonomyDetailPaths(TAXONOMY_CONFIGS.categories, "es", contact);

    const booksPage = paths.find((path) => path.slug === "libros");

    expect(booksPage?.props.totalItems).toBe(3);
    expect(booksPage?.props.content.map((summary) => [summary.type, summary.slug])).toEqual([
      ["book", "el-resplandor"],
      ["book", "apocalipsis"],
      ["post", "resena-apocalipsis"],
    ]);
  });

  it("advertises the same translated genre from both language pages", async () => {
    const spanishPaths = await generateTaxonomyDetailPaths(TAXONOMY_CONFIGS.genres, "es", contact);
    const englishPaths = await generateTaxonomyDetailPaths(TAXONOMY_CONFIGS.genres, "en", contact);

    expect(spanishPaths.find((path) => path.slug === "terror")?.props.hasTargetContent).toBe(true);
    expect(englishPaths.find((path) => path.slug === "horror")?.props.hasTargetContent).toBe(true);
  });
});
