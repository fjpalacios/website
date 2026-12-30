import { describe, expect, it } from "vitest";

import {
  contentPathOf,
  detectContentLanguage,
  detectContentSlug,
  parseGitLog,
  parseUnifiedDiff,
  truncateDiff,
} from "@/utils/gitHistory";

describe("parseGitLog", () => {
  it("takes the newest commit touching a file as its modification and the next one as its previous version", () => {
    const output = [
      "2026-12-20T10:00:00+01:00\taaaa",
      "src/content/posts/uno.mdx",
      "",
      "2026-11-02T09:30:00+01:00\tbbbb",
      "src/content/posts/uno.mdx",
      "src/content/posts/dos.mdx",
      "",
      "2026-10-01T08:00:00+02:00\tcccc",
      "src/content/posts/dos.mdx",
      "",
    ].join("\n");

    expect(parseGitLog(output)).toEqual([
      {
        path: "posts/dos.mdx",
        modified: "2026-11-02T09:30:00+01:00",
        modifiedCommit: "bbbb",
        previous: "2026-10-01T08:00:00+02:00",
        previousCommit: "cccc",
      },
      {
        path: "posts/uno.mdx",
        modified: "2026-12-20T10:00:00+01:00",
        modifiedCommit: "aaaa",
        previous: "2026-11-02T09:30:00+01:00",
        previousCommit: "bbbb",
      },
    ]);
  });

  it("leaves the previous version null for a file committed once", () => {
    const output = ["2026-12-20T10:00:00+01:00\taaaa", "src/content/posts/uno.mdx", ""].join("\n");
    expect(parseGitLog(output)).toEqual([
      {
        path: "posts/uno.mdx",
        modified: "2026-12-20T10:00:00+01:00",
        modifiedCommit: "aaaa",
        previous: null,
        previousCommit: null,
      },
    ]);
  });

  it("ignores paths outside src/content and empty output", () => {
    expect(parseGitLog("")).toEqual([]);
    const output = ["2026-12-20T10:00:00+01:00\taaaa", "src/pages/index.astro", ""].join("\n");
    expect(parseGitLog(output)).toEqual([]);
  });
});

describe("parseUnifiedDiff", () => {
  it("classifies hunk, added, removed and context lines and drops the file headers", () => {
    const diff = [
      "diff --git a/src/content/posts/uno.mdx b/src/content/posts/uno.mdx",
      "index 111..222 100644",
      "--- a/src/content/posts/uno.mdx",
      "+++ b/src/content/posts/uno.mdx",
      "@@ -1,3 +1,3 @@",
      " contexto",
      "-antes",
      "+después",
      "\\ No newline at end of file",
    ].join("\n");

    expect(parseUnifiedDiff(diff)).toEqual([
      { kind: "hunk", text: "@@ -1,3 +1,3 @@" },
      { kind: "context", text: "contexto" },
      { kind: "del", text: "antes" },
      { kind: "add", text: "después" },
    ]);
  });

  it("returns no lines for an empty diff", () => {
    expect(parseUnifiedDiff("")).toEqual([]);
  });
});

describe("truncateDiff", () => {
  const lines = Array.from({ length: 10 }, (_, index) => ({ kind: "context" as const, text: `línea ${index}` }));

  it("keeps a short diff whole and untruncated", () => {
    expect(truncateDiff(lines.slice(0, 3), 5, 1000)).toEqual({ lines: lines.slice(0, 3), truncated: false });
  });

  it("cuts by line count and reports the cut", () => {
    const result = truncateDiff(lines, 4, 1000);
    expect(result.lines).toHaveLength(4);
    expect(result.truncated).toBe(true);
  });

  it("cuts by character count and reports the cut", () => {
    const result = truncateDiff(lines, 100, 20);
    expect(result.lines.map((line) => line.text).join("").length).toBeLessThanOrEqual(20);
    expect(result.truncated).toBe(true);
  });
});

describe("contentPathOf", () => {
  it("strips the src/content prefix from an entry file path", () => {
    expect(contentPathOf("src/content/posts/uno.mdx")).toBe("posts/uno.mdx");
  });

  it("returns null outside the content tree or without a path", () => {
    expect(contentPathOf("src/pages/index.astro")).toBeNull();
    expect(contentPathOf(undefined)).toBeNull();
  });
});

describe("detectContentLanguage", () => {
  it("reads the language from MDX frontmatter and from taxonomy JSON", () => {
    expect(detectContentLanguage('---\ntitle: "Uno"\nlanguage: "es"\n---\n')).toBe("es");
    expect(detectContentLanguage('{\n  "name": "Fiction",\n  "language": "en"\n}')).toBe("en");
  });

  it("returns null when the file declares no language", () => {
    expect(detectContentLanguage('---\ntitle: "Uno"\n---\n')).toBeNull();
  });
});

describe("detectContentSlug", () => {
  it("reads the slug a category declares, not the one its file name suggests", () => {
    const source = '{\n  "name": "HTML",\n  "category_slug": "html",\n  "language": "es",\n  "i18n": "html"\n}';
    expect(detectContentSlug("categories/html-es.json", source)).toBe("html");
    expect(detectContentSlug("categories/html-en.json", source.replace('"es"', '"en"'))).toBe("html");
  });

  it("follows the declared slug even when it shares nothing with the file name", () => {
    const source = '{\n  "name": "IA",\n  "category_slug": "ia",\n  "language": "es",\n  "i18n": "ai"\n}';
    expect(detectContentSlug("categories/ai-es.json", source)).toBe("ia");
  });

  it("reads the slug from MDX frontmatter and from a course JSON", () => {
    expect(
      detectContentSlug(
        "authors/agatha-christie.mdx",
        '---\nname: "Agatha Christie"\nauthor_slug: "agatha-christie"\n---\n',
      ),
    ).toBe("agatha-christie");
    expect(
      detectContentSlug(
        "courses/domina-git-desde-cero.json",
        '{\n  "name": "Domina Git desde cero",\n  "course_slug": "domina-git-desde-cero"\n}',
      ),
    ).toBe("domina-git-desde-cero");
  });

  it("reads the post_slug a post declares, which can drop part of its file name", () => {
    expect(
      detectContentSlug(
        "posts/presentacion-curso-aprende-programar-python-java.mdx",
        '---\ntitle: "Presentación del curso Aprende a programar desde cero con Python"\npost_slug: "presentacion-curso-aprende-programar-python"\nlanguage: "es"\n---\n',
      ),
    ).toBe("presentacion-curso-aprende-programar-python");
    expect(
      detectContentSlug(
        "posts/presentation-learn-to-code-python-java.mdx",
        '---\ntitle: "Presentation of the course Learn to code from scratch with Python"\npost_slug: "presentation-learn-to-code-python"\nlanguage: "en"\n---\n',
      ),
    ).toBe("presentation-learn-to-code-python");
  });

  it("reads post_slug for books and tutorials, the other collections routed by it", () => {
    const source = '---\ntitle: "Uno"\npost_slug: "el-slug-declarado"\nlanguage: "es"\n---\n';
    expect(detectContentSlug("books/uno.mdx", source)).toBe("el-slug-declarado");
    expect(detectContentSlug("tutorials/uno.mdx", source)).toBe("el-slug-declarado");
  });

  it("falls back to the file name where the file name is the slug", () => {
    expect(detectContentSlug("posts/uno.mdx", '---\ntitle: "Uno"\nlanguage: "es"\n---\n')).toBe("uno");
    expect(detectContentSlug("categories/sin-slug.json", '{\n  "name": "Sin slug",\n  "language": "es"\n}')).toBe(
      "sin-slug",
    );
  });
});
