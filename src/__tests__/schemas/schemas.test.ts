import { describe, expect, it } from "vitest";
import type { ZodType } from "zod";

import {
  authorsSchema,
  booksSchema,
  categoriesSchema,
  challengesSchema,
  coursesSchema,
  genresSchema,
  postsSchema,
  publishersSchema,
  seriesSchema,
  tutorialsSchema,
} from "@/schemas/blog";

// One contract per collection: a minimal valid entry parses, every
// required field is required, empty strings and unknown languages are
// rejected. Field-by-field permutations of zod itself prove nothing.
const book = {
  title: "Apocalipsis",
  post_slug: "apocalipsis",
  date: "2017-05-02",
  excerpt: "Excelente.",
  language: "es",
  score: 5,
  author: "stephen-king",
};
const post = {
  title: "Post",
  post_slug: "post",
  date: "2024-01-15",
  excerpt: "Excerpt",
  language: "es",
  categories: ["dev"],
};

const COLLECTIONS: Array<{ name: string; schema: ZodType; valid: Record<string, unknown>; required: string[] }> = [
  {
    name: "books",
    schema: booksSchema,
    valid: book,
    required: ["title", "post_slug", "date", "excerpt", "language", "score", "author"],
  },
  {
    name: "posts",
    schema: postsSchema,
    valid: post,
    required: ["title", "post_slug", "date", "excerpt", "language", "categories"],
  },
  {
    name: "tutorials",
    schema: tutorialsSchema,
    valid: post,
    required: ["title", "post_slug", "date", "excerpt", "language", "categories"],
  },
  {
    name: "authors",
    schema: authorsSchema,
    valid: { name: "Stephen King", author_slug: "stephen-king", language: "en" },
    required: ["name", "author_slug", "language"],
  },
  {
    name: "categories",
    schema: categoriesSchema,
    valid: { name: "Dev", category_slug: "dev", language: "es" },
    required: ["name", "category_slug", "language"],
  },
  {
    name: "publishers",
    schema: publishersSchema,
    valid: { name: "Debolsillo", publisher_slug: "debolsillo", language: "es" },
    required: ["name", "publisher_slug", "language"],
  },
  {
    name: "series",
    schema: seriesSchema,
    valid: { name: "Fjällbacka", series_slug: "fjallbacka", language: "es" },
    required: ["name", "series_slug", "language"],
  },
  {
    name: "challenges",
    schema: challengesSchema,
    valid: { name: "King", challenge_slug: "king", language: "es" },
    required: ["name", "challenge_slug", "language"],
  },
  {
    name: "courses",
    schema: coursesSchema,
    valid: { name: "Git", course_slug: "git", language: "es" },
    required: ["name", "course_slug", "language"],
  },
  {
    name: "genres",
    schema: genresSchema,
    valid: { name: "Horror", genre_slug: "horror", language: "es", type: "fiction" },
    required: ["name", "genre_slug", "language", "type"],
  },
];

describe.each(COLLECTIONS)("$name schema", ({ schema, valid, required }) => {
  it("parses a minimal valid entry in both languages", () => {
    expect(schema.safeParse(valid).success).toBe(true);
    expect(schema.safeParse({ ...valid, language: valid.language === "es" ? "en" : "es" }).success).toBe(true);
  });

  it("rejects each missing required field, empty strings and unknown language", () => {
    for (const field of required) {
      const { [field]: _omitted, ...rest } = valid;
      expect(schema.safeParse(rest).success, `missing ${field}`).toBe(false);
      if (typeof valid[field] === "string") {
        expect(schema.safeParse({ ...valid, [field]: "" }).success, `empty ${field}`).toBe(false);
      }
    }
    expect(schema.safeParse({ ...valid, language: "fr" }).success).toBe(false);
  });
});

describe("books schema edges", () => {
  it.each([1, 5, "fav"])("accepts score %s", (score) => {
    expect(booksSchema.safeParse({ ...book, score }).success).toBe(true);
  });

  it.each([0, 6, 3.5, "good"])("rejects score %s", (score) => {
    expect(booksSchema.safeParse({ ...book, score }).success).toBe(false);
  });

  it("requires series_order when series is set, and only then", () => {
    expect(booksSchema.safeParse({ ...book, series: "fjallbacka" }).success).toBe(false);
    expect(booksSchema.safeParse({ ...book, series: "fjallbacka", series_order: 1 }).success).toBe(true);
    expect(booksSchema.safeParse({ ...book, series: null }).success).toBe(true);
    expect(booksSchema.safeParse({ ...book, series: "fjallbacka", series_order: 0 }).success).toBe(false);
  });

  it("defaults taxonomy arrays and rejects empty entries", () => {
    const parsed = booksSchema.parse(book);
    expect(parsed.genres).toEqual([]);
    expect(parsed.challenges).toEqual([]);
    expect(parsed.categories).toEqual([]);
    expect(booksSchema.safeParse({ ...book, genres: [""] }).success).toBe(false);
  });

  it("rejects non-http buy and book_card links", () => {
    expect(booksSchema.safeParse({ ...book, buy: [{ type: "paper", link: "javascript:alert(1)" }] }).success).toBe(
      false,
    );
    expect(booksSchema.safeParse({ ...book, buy: [{ type: "paper", link: "https://example.com" }] }).success).toBe(
      true,
    );
    expect(booksSchema.safeParse({ ...book, buy: [{ type: "audio", link: "https://example.com" }] }).success).toBe(
      false,
    );
    expect(booksSchema.safeParse({ ...book, book_card: "ftp://example.com" }).success).toBe(false);
  });

  it("rejects non-positive pages and fractional publishedYear", () => {
    expect(booksSchema.safeParse({ ...book, pages: 0 }).success).toBe(false);
    expect(booksSchema.safeParse({ ...book, pages: 100 }).success).toBe(true);
    expect(booksSchema.safeParse({ ...book, publishedYear: 2015.5 }).success).toBe(false);
  });
});

describe("posts and tutorials edges", () => {
  it.each([
    ["posts", postsSchema],
    ["tutorials", tutorialsSchema],
  ])("%s requires at least one non-empty category", (_name, schema) => {
    expect(schema.safeParse({ ...post, categories: [] }).success).toBe(false);
    expect(schema.safeParse({ ...post, categories: [""] }).success).toBe(false);
  });

  it("tutorial order must be positive when present", () => {
    expect(tutorialsSchema.safeParse({ ...post, course: "git", order: 2.5 }).success).toBe(true);
    expect(tutorialsSchema.safeParse({ ...post, course: "git", order: 0 }).success).toBe(false);
  });
});

describe("taxonomy edges", () => {
  it("author gender and genre type are closed enums", () => {
    expect(authorsSchema.safeParse({ name: "A", author_slug: "a", language: "es", gender: "other" }).success).toBe(
      true,
    );
    expect(authorsSchema.safeParse({ name: "A", author_slug: "a", language: "es", gender: "x" }).success).toBe(false);
    expect(genresSchema.safeParse({ name: "G", genre_slug: "g", language: "es", type: "poetry" }).success).toBe(false);
  });
});
