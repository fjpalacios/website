/**
 * Unit tests for src/utils/taxonomyPages.ts
 *
 * Every case below imports and invokes the real exported production functions.
 * Only the `astro:content` virtual module is mocked (via src/__mocks__/astro-content.ts)
 * so that collection loading can be controlled; TAXONOMY_CONFIGS, the `@/utils/blog`
 * transforms, `config/languages` and `config/pagination` stay real.
 */

import { getCollection, type CollectionEntry } from "astro:content";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { createMockContact } from "@/__tests__/__helpers__";
import type { LanguageKey } from "@/types";
import {
  countItemsForTaxonomy,
  generateTaxonomyDetailPaths,
  getAllContentForTaxonomy,
  getAllTaxonomyItems,
  getTaxonomyItemsWithCount,
  hasTargetContent,
  ITEMS_PER_PAGE,
  prepareContentSummary,
  TAXONOMY_CONFIGS,
} from "@/utils/taxonomyPages";

// ============================================================================
// Fixture builders (shaped like the real collections, no filtering logic)
// ============================================================================

interface PostOverrides {
  language?: LanguageKey;
  title?: string;
  date?: string;
  categories?: string[];
}

const post = (slug: string, overrides: PostOverrides = {}): CollectionEntry<"posts"> =>
  ({
    id: `${slug}.mdx`,
    collection: "posts",
    data: {
      title: overrides.title ?? `Title ${slug}`,
      post_slug: slug,
      excerpt: `Excerpt ${slug}`,
      language: overrides.language ?? "es",
      date: new Date(overrides.date ?? "2025-01-01"),
      categories: overrides.categories ?? [],
    },
  }) as CollectionEntry<"posts">;

interface TutorialOverrides extends PostOverrides {
  course?: string;
  order?: number;
}

const tutorial = (slug: string, overrides: TutorialOverrides = {}): CollectionEntry<"tutorials"> =>
  ({
    id: `${slug}.mdx`,
    collection: "tutorials",
    data: {
      title: overrides.title ?? `Title ${slug}`,
      post_slug: slug,
      excerpt: `Excerpt ${slug}`,
      language: overrides.language ?? "es",
      date: new Date(overrides.date ?? "2025-01-01"),
      categories: overrides.categories ?? [],
      course: overrides.course,
      order: overrides.order,
    },
  }) as CollectionEntry<"tutorials">;

interface BookOverrides extends PostOverrides {
  genres?: string[];
  challenges?: string[];
  author?: string;
  publisher?: string;
  series?: string;
  series_order?: number;
  score?: number;
}

const book = (slug: string, overrides: BookOverrides = {}): CollectionEntry<"books"> =>
  ({
    id: `${slug}.mdx`,
    collection: "books",
    data: {
      title: overrides.title ?? `Title ${slug}`,
      post_slug: slug,
      excerpt: `Excerpt ${slug}`,
      language: overrides.language ?? "es",
      date: new Date(overrides.date ?? "2025-01-01"),
      categories: overrides.categories ?? [],
      genres: overrides.genres ?? [],
      challenges: overrides.challenges ?? [],
      author: overrides.author,
      publisher: overrides.publisher,
      series: overrides.series,
      series_order: overrides.series_order,
      score: overrides.score ?? 3,
    },
  }) as unknown as CollectionEntry<"books">;

type TaxonomyCollection = "categories" | "genres" | "publishers" | "authors" | "series" | "challenges" | "courses";

const taxonomyItem = <C extends TaxonomyCollection>(
  collection: C,
  slugField: string,
  slug: string,
  language: LanguageKey,
  i18n?: string,
): CollectionEntry<C> =>
  ({
    id: `${slug}.json`,
    collection,
    data: {
      name: `Name ${slug}`,
      [slugField]: slug,
      language,
      ...(i18n === undefined ? {} : { i18n }),
    },
  }) as CollectionEntry<C>;

/** Replace the mocked collection loader for the current test. */
function mockCollections(collections: Record<string, unknown[]>): void {
  vi.mocked(getCollection).mockImplementation((async (collection: string) => collections[collection] ?? []) as never);
}

beforeEach(() => {
  vi.clearAllMocks();
  mockCollections({});
});

/** `count` posts in the "libros" category, dated one day apart (post-0 is the oldest). */
const categorisedPosts = (count: number): CollectionEntry<"posts">[] =>
  Array.from({ length: count }, (_, index) =>
    post(`post-${index}`, { categories: ["libros"], date: `2025-01-${String(index + 1).padStart(2, "0")}` }),
  );

// ============================================================================
// countItemsForTaxonomy
// ============================================================================

describe("countItemsForTaxonomy", () => {
  it("counts only content whose array field contains the slug", () => {
    const content = [
      book("book-a", { categories: ["libros", "resenas"] }),
      book("book-b", { categories: ["resenas"] }),
      post("post-a", { categories: ["libros"] }),
    ];

    expect(countItemsForTaxonomy(content, "libros", TAXONOMY_CONFIGS.categories)).toBe(2);
  });

  it("matches singular fields by exact value only", () => {
    const content = [
      book("book-a", { author: "stephen-king" }),
      book("book-b", { author: "camilla-lackberg" }),
      book("book-c"),
    ];

    expect(countItemsForTaxonomy(content, "stephen-king", TAXONOMY_CONFIGS.authors)).toBe(1);
    expect(countItemsForTaxonomy(content, "stephen", TAXONOMY_CONFIGS.authors)).toBe(0);
  });

  it("ignores a non-array value stored in a plural field", () => {
    const malformed = {
      id: "malformed.mdx",
      collection: "books",
      data: { categories: "libros" },
    } as unknown as CollectionEntry<"books">;

    expect(countItemsForTaxonomy([malformed], "libros", TAXONOMY_CONFIGS.categories)).toBe(0);
  });

  it("returns zero for an empty content list", () => {
    expect(countItemsForTaxonomy([], "libros", TAXONOMY_CONFIGS.categories)).toBe(0);
  });
});

// ============================================================================
// Collection loaders
// ============================================================================

describe("getAllTaxonomyItems", () => {
  it("returns only taxonomy items of the requested language", async () => {
    mockCollections({
      genres: [
        taxonomyItem("genres", "genre_slug", "ficcion", "es", "fiction"),
        taxonomyItem("genres", "genre_slug", "fiction", "en", "ficcion"),
      ],
    });

    const items = await getAllTaxonomyItems(TAXONOMY_CONFIGS.genres, "es");

    expect(items.map((item) => (item.data as { genre_slug: string }).genre_slug)).toEqual(["ficcion"]);
  });

  it("returns an empty list when the collection has no items in that language", async () => {
    mockCollections({ genres: [taxonomyItem("genres", "genre_slug", "fiction", "en", "ficcion")] });

    await expect(getAllTaxonomyItems(TAXONOMY_CONFIGS.genres, "es")).resolves.toEqual([]);
  });
});

describe("getAllContentForTaxonomy", () => {
  it("collects language-matching content from every collection the taxonomy declares", async () => {
    mockCollections({
      posts: [post("post-es", { categories: ["libros"], date: "2025-01-02" }), post("post-en", { language: "en" })],
      tutorials: [tutorial("tutorial-es", { categories: ["libros"] })],
      books: [book("book-es", { categories: ["libros"] })],
    });

    const content = await getAllContentForTaxonomy(TAXONOMY_CONFIGS.categories, "es");

    expect(content.map((item) => item.data.post_slug)).toEqual(["post-es", "tutorial-es", "book-es"]);
  });

  it("loads only the collections defined for the taxonomy", async () => {
    mockCollections({ books: [book("book-es", { genres: ["ficcion"] })] });

    await getAllContentForTaxonomy(TAXONOMY_CONFIGS.genres, "es");

    expect(vi.mocked(getCollection).mock.calls.map((call: string[]) => call[0])).toEqual(["books"]);
  });
});

describe("getTaxonomyItemsWithCount", () => {
  it("pairs each language item with the number of content items that use it", async () => {
    mockCollections({
      genres: [
        taxonomyItem("genres", "genre_slug", "ficcion", "es", "fiction"),
        taxonomyItem("genres", "genre_slug", "terror", "es", "horror"),
      ],
      books: [
        book("book-a", { genres: ["ficcion"] }),
        book("book-b", { genres: ["ficcion", "terror"] }),
        book("book-en", { language: "en", genres: ["fiction"] }),
      ],
    });

    const result = await getTaxonomyItemsWithCount(TAXONOMY_CONFIGS.genres, "es");

    expect(result.map(({ item, count }) => [(item.data as { genre_slug: string }).genre_slug, count])).toEqual([
      ["ficcion", 2],
      ["terror", 1],
    ]);
  });

  it("reports zero for a taxonomy item no content uses", async () => {
    mockCollections({
      genres: [
        taxonomyItem("genres", "genre_slug", "ficcion", "es", "fiction"),
        taxonomyItem("genres", "genre_slug", "poesia", "es"),
      ],
      books: [book("book-a", { genres: ["ficcion"] })],
    });

    const result = await getTaxonomyItemsWithCount(TAXONOMY_CONFIGS.genres, "es");

    expect(result.map(({ item, count }) => [(item.data as { genre_slug: string }).genre_slug, count])).toEqual([
      ["ficcion", 1],
      ["poesia", 0],
    ]);
  });
});

// ============================================================================
// hasTargetContent
// ============================================================================

describe("hasTargetContent", () => {
  it("follows the i18n slug when the taxonomy item declares a translation", async () => {
    mockCollections({
      genres: [
        taxonomyItem("genres", "genre_slug", "terror", "es", "horror"),
        taxonomyItem("genres", "genre_slug", "horror", "en", "terror"),
      ],
      books: [book("book-en", { language: "en", genres: ["horror"] })],
    });

    await expect(hasTargetContent(TAXONOMY_CONFIGS.genres, "en")).resolves.toBe(true);
  });

  it("returns false when the translated slug does not exist in the target language", async () => {
    mockCollections({
      genres: [taxonomyItem("genres", "genre_slug", "biografia", "es", "biography")],
      books: [book("book-es", { genres: ["biografia"] })],
    });

    await expect(hasTargetContent(TAXONOMY_CONFIGS.genres, "en")).resolves.toBe(false);
  });

  it("falls back to the identical slug when no translation is declared", async () => {
    mockCollections({
      genres: [
        taxonomyItem("genres", "genre_slug", "poetry", "es"),
        taxonomyItem("genres", "genre_slug", "poetry", "en"),
      ],
      books: [book("book-en", { language: "en", genres: ["poetry"] })],
    });

    await expect(hasTargetContent(TAXONOMY_CONFIGS.genres, "en")).resolves.toBe(true);
  });

  it("returns false when the target-language item exists but no target-language content uses it", async () => {
    mockCollections({
      genres: [
        taxonomyItem("genres", "genre_slug", "poetry", "es"),
        taxonomyItem("genres", "genre_slug", "poetry", "en"),
      ],
      books: [book("book-es", { genres: ["poetry"] })],
    });

    await expect(hasTargetContent(TAXONOMY_CONFIGS.genres, "en")).resolves.toBe(false);
  });

  it("returns false when the target language has no taxonomy items at all", async () => {
    mockCollections({ genres: [taxonomyItem("genres", "genre_slug", "ficcion", "es", "fiction")] });

    await expect(hasTargetContent(TAXONOMY_CONFIGS.genres, "en")).resolves.toBe(false);
  });
});

// ============================================================================
// prepareContentSummary
// ============================================================================

describe("prepareContentSummary", () => {
  it("maps a post entry to a post summary", () => {
    const summary = prepareContentSummary(post("post-a", { date: "2025-02-03", categories: ["libros"] }));

    expect(summary).toMatchObject({ type: "post", title: "Title post-a", slug: "post-a", language: "es" });
    expect(summary.date).toEqual(new Date("2025-02-03"));
  });

  it("maps a tutorial entry to a tutorial summary", () => {
    const summary = prepareContentSummary(tutorial("tutorial-a", { course: "basics", order: 2 }));

    expect(summary).toMatchObject({ type: "tutorial", slug: "tutorial-a", course: "basics", order: 2 });
  });

  it("maps a book entry to a book summary", () => {
    const summary = prepareContentSummary(book("book-a", { score: 5 }));

    expect(summary).toMatchObject({ type: "book", slug: "book-a", score: 5 });
    expect(summary.date).toEqual(new Date("2025-01-01"));
  });
});

// ============================================================================
// generateTaxonomyDetailPaths
// ============================================================================

describe("generateTaxonomyDetailPaths", () => {
  const contact = createMockContact();

  it("returns one page of prepared content, sorted newest first", async () => {
    mockCollections({
      categories: [taxonomyItem("categories", "category_slug", "libros", "es", "books")],
      posts: [
        post("post-a", { categories: ["libros"], date: "2025-01-05" }),
        post("post-b", { categories: ["libros"], date: "2025-01-09" }),
        post("post-c", { categories: ["resenas"], date: "2025-01-10" }),
      ],
    });

    const paths = await generateTaxonomyDetailPaths(TAXONOMY_CONFIGS.categories, "es", contact);

    expect(paths).toHaveLength(1);
    expect(paths[0].slug).toBe("libros");
    expect(paths[0].page).toBeUndefined();
    expect(paths[0].props).toMatchObject({
      currentPage: 1,
      totalPages: 1,
      totalItems: 2,
      lang: "es",
      contact,
      hasTargetContent: false,
    });
    expect(paths[0].props.content.map((summary) => summary.slug)).toEqual(["post-b", "post-a"]);
    expect(paths[0].props.content[0]).toMatchObject({ type: "post", title: "Title post-b" });
  });

  it("flags the taxonomy in props when the target language publishes the translation", async () => {
    mockCollections({
      genres: [
        taxonomyItem("genres", "genre_slug", "ficcion", "es", "fiction"),
        taxonomyItem("genres", "genre_slug", "fiction", "en", "ficcion"),
      ],
      books: [book("book-es", { genres: ["ficcion"] }), book("book-en", { language: "en", genres: ["fiction"] })],
    });

    const paths = await generateTaxonomyDetailPaths(TAXONOMY_CONFIGS.genres, "es", contact);

    expect(paths[0].props.hasTargetContent).toBe(true);
  });

  it("fits exactly one page when the taxonomy has ITEMS_PER_PAGE items", async () => {
    mockCollections({
      categories: [taxonomyItem("categories", "category_slug", "libros", "es", "books")],
      posts: categorisedPosts(ITEMS_PER_PAGE),
    });

    const paths = await generateTaxonomyDetailPaths(TAXONOMY_CONFIGS.categories, "es", contact);

    expect(paths).toHaveLength(1);
    expect(paths[0].props.totalItems).toBe(ITEMS_PER_PAGE);
    expect(paths[0].props.totalPages).toBe(1);
    expect(paths[0].props.content).toHaveLength(ITEMS_PER_PAGE);
  });

  it("spills into a second page one item past the page size", async () => {
    mockCollections({
      categories: [taxonomyItem("categories", "category_slug", "libros", "es", "books")],
      posts: categorisedPosts(ITEMS_PER_PAGE + 1),
    });

    const paths = await generateTaxonomyDetailPaths(TAXONOMY_CONFIGS.categories, "es", contact);

    expect(paths.map((path) => path.page)).toEqual([undefined, "2"]);
    expect(paths[0].props.content).toHaveLength(ITEMS_PER_PAGE);
    expect(paths[1].props).toMatchObject({ currentPage: 2, totalPages: 2, totalItems: ITEMS_PER_PAGE + 1 });
    expect(paths[1].props.content.map((summary) => summary.slug)).toEqual(["post-0"]);
  });

  it("still emits a single empty page for a taxonomy item no content uses", async () => {
    mockCollections({
      categories: [taxonomyItem("categories", "category_slug", "libros", "es", "books")],
      posts: [],
      tutorials: [],
      books: [],
    });

    const paths = await generateTaxonomyDetailPaths(TAXONOMY_CONFIGS.categories, "es", contact);

    expect(paths).toHaveLength(1);
    expect(paths[0].props).toMatchObject({ currentPage: 1, totalPages: 1, totalItems: 0 });
    expect(paths[0].props.content).toEqual([]);
  });

  it("returns no paths when the language has no taxonomy items", async () => {
    mockCollections({ categories: [taxonomyItem("categories", "category_slug", "books", "en", "libros")] });

    await expect(generateTaxonomyDetailPaths(TAXONOMY_CONFIGS.categories, "es", contact)).resolves.toEqual([]);
  });

  it("groups books by a singular taxonomy field such as the author", async () => {
    mockCollections({
      authors: [
        taxonomyItem("authors", "author_slug", "stephen-king", "es"),
        taxonomyItem("authors", "author_slug", "camilla-lackberg", "es"),
      ],
      books: [
        book("apocalipsis", { author: "stephen-king", date: "2024-05-01" }),
        book("it", { author: "stephen-king", date: "2024-06-01" }),
        book("la-princesa-de-hielo", { author: "camilla-lackberg", date: "2024-07-01" }),
      ],
    });

    const paths = await generateTaxonomyDetailPaths(TAXONOMY_CONFIGS.authors, "es", contact);

    expect(paths.map((path) => [path.slug, path.props.totalItems])).toEqual([
      ["stephen-king", 2],
      ["camilla-lackberg", 1],
    ]);
    expect(paths[0].props.content.map((summary) => summary.slug)).toEqual(["it", "apocalipsis"]);
  });

  it("orders course tutorials by their order field instead of by date", async () => {
    mockCollections({
      courses: [taxonomyItem("courses", "course_slug", "basics", "es")],
      tutorials: [
        tutorial("tutorial-first", { course: "basics", order: 1, date: "2024-01-01" }),
        tutorial("tutorial-second", { course: "basics", order: 2, date: "2025-06-01" }),
        tutorial("tutorial-other", { course: "other", date: "2025-07-01" }),
      ],
    });

    const paths = await generateTaxonomyDetailPaths(TAXONOMY_CONFIGS.courses, "es", contact);

    expect(paths[0].props.content.map((summary) => summary.slug)).toEqual(["tutorial-first", "tutorial-second"]);
  });

  it("orders series books by series_order instead of by date", async () => {
    mockCollections({
      series: [taxonomyItem("series", "series_slug", "torre-oscura", "es")],
      books: [
        book("book-first", { series: "torre-oscura", series_order: 1, date: "2024-01-01" }),
        book("book-second", { series: "torre-oscura", series_order: 2, date: "2025-01-01" }),
      ],
    });

    const paths = await generateTaxonomyDetailPaths(TAXONOMY_CONFIGS.series, "es", contact);

    expect(paths[0].props.content.map((summary) => summary.slug)).toEqual(["book-first", "book-second"]);
  });
});

// ============================================================================
// Failure paths
// ============================================================================

describe("collection loading failures", () => {
  it("propagates a collection loading error from getTaxonomyItemsWithCount", async () => {
    vi.mocked(getCollection).mockRejectedValueOnce(new Error("Collection unavailable"));

    await expect(getTaxonomyItemsWithCount(TAXONOMY_CONFIGS.genres, "es")).rejects.toThrow("Collection unavailable");
  });
});
