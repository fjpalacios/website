import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import {
  buildArticleAlternates,
  buildBooksIndexHead,
  buildCvHead,
  buildPostsIndexHead,
  buildSiteHead,
  buildTutorialsIndexHead,
} from "@/components/shell/editorHead";
import {
  CONTENT_TYPE_CONFIGS,
  STATIC_PAGE_CONFIGS,
  TAXONOMY_TYPES,
  getContentTypeConfig,
  getStaticPageConfig,
  hasPagination,
} from "@/config/routeConfig";

describe("routeConfig", () => {
  it("configures books and tutorials with pagination and detail generators", () => {
    for (const type of ["books", "tutorials"]) {
      const config = getContentTypeConfig(type);
      expect(config?.routeKey).toBe(type);
      expect(config?.itemsPerPage).toBeGreaterThan(0);
      expect(typeof config?.getAllItems).toBe("function");
      expect(typeof config?.generateDetailPaths).toBe("function");
      expect(hasPagination(type)).toBe(true);
    }
    expect(hasPagination("posts")).toBe(true);
    expect(hasPagination("authors")).toBe(false);
    expect(getContentTypeConfig("nope")).toBeUndefined();
  });

  it("extractItemData normalises missing title and excerpt to empty strings", () => {
    for (const config of Object.values(CONTENT_TYPE_CONFIGS)) {
      expect(config.extractItemData({ slug: "x" })).toEqual({ name: "", slug: "x", excerpt: "" });
      expect(config.extractItemData({ slug: "x", title: "T", excerpt: "E" })).toEqual({
        name: "T",
        slug: "x",
        excerpt: "E",
      });
    }
  });

  it("static pages and taxonomy types are the closed sets the router walks", () => {
    expect(Object.keys(STATIC_PAGE_CONFIGS).sort()).toEqual(["about", "feeds"]);
    expect(getStaticPageConfig("about")?.loadContent).toBe(true);
    expect(getStaticPageConfig("nope")).toBeUndefined();
    expect([...TAXONOMY_TYPES]).toEqual([
      "authors",
      "publishers",
      "genres",
      "categories",
      "series",
      "challenges",
      "courses",
    ]);
  });
});

describe("editorHead builders", () => {
  it("article alternates publish self always and counterpart only when it exists", () => {
    expect(buildArticleAlternates("es", "https://fjp.es/es/libros/x/")).toEqual([
      { hreflang: "es", href: "https://fjp.es/es/libros/x/" },
    ]);
    expect(buildArticleAlternates("es", "https://fjp.es/es/libros/x/", "https://fjp.es/en/books/x/")).toHaveLength(2);
  });

  it("index heads paginate prev/next and noindex past page 5", () => {
    const books = buildBooksIndexHead("es", "/es/libros/pagina/6/", "Libros", "Desc", 6, 12);
    expect(books.canonical).toBe("https://fjp.es/es/libros/pagina/6/");
    expect(books.robots).toBe("noindex, follow");
    expect(books.prev).toContain("/pagina/5/");
    expect(books.next).toContain("/pagina/7/");
    expect(books.alternates).toEqual([]);
    const first = buildBooksIndexHead("es", "/es/libros/", "Libros", "Desc", 1, 12);
    expect(first.prev).toBeUndefined();
    expect(first.alternates.map((a) => a.hreflang)).toEqual(["es", "en"]);
  });

  it("posts and tutorials indexes omit the alternate when the target has no content", () => {
    const posts = buildPostsIndexHead("es", "/es/publicaciones/pagina/2/", "Posts", "Desc", 2, 3, false);
    expect(posts.alternates).toEqual([]);
    expect(posts.prev).toBe("https://fjp.es/es/publicaciones/");
    const tutorials = buildTutorialsIndexHead("en", "/en/tutorials/", "Tutorials", "Desc", 1, 2, true);
    expect(tutorials.alternates.map((a) => a.hreflang)).toEqual(["en", "es"]);
  });

  it("site and CV heads are canonical with both alternates; CV is noindex", () => {
    const site = buildSiteHead("en");
    expect(site.canonical).toBe("https://fjp.es/en/");
    expect(site.alternates).toHaveLength(2);
    const cv = buildCvHead("es");
    expect(cv.canonical).toBe("https://fjp.es/es/cv/");
    expect(cv.robots).toBe("noindex, follow");
  });
});

describe("public/_redirects", () => {
  const lines = readFileSync(join(process.cwd(), "public/_redirects"), "utf8")
    .split("\n")
    .filter((line) => line.trim() && !line.startsWith("#"))
    .map((line) => line.split(/\s+/));

  it("has no duplicate sources", () => {
    const sources = lines.map(([from]) => from);
    expect(sources.length).toBe(new Set(sources).size);
  });

  it("every redirect is a 301 to an internal trailing-slash path", () => {
    for (const [from, to, status] of lines) {
      expect(from.startsWith("/"), from).toBe(true);
      expect(to.startsWith("/"), `${from} -> ${to}`).toBe(true);
      expect(to.endsWith("/"), `${from} -> ${to}`).toBe(true);
      expect(status, from).toBe("301");
      expect(to, from).not.toBe(from);
    }
  });
});

describe("public/_headers and _routes.json", () => {
  it("ships the security headers and immutable hashed assets", () => {
    const headers = readFileSync(join(process.cwd(), "public/_headers"), "utf8");
    for (const required of [
      "Strict-Transport-Security:",
      "X-Content-Type-Options: nosniff",
      "Referrer-Policy:",
      "Permissions-Policy:",
      "Cross-Origin-Opener-Policy: same-origin",
      "Content-Security-Policy:",
      "/_astro/*",
      "immutable",
    ]) {
      expect(headers).toContain(required);
    }
  });

  it("enforces a script-src allowlist instead of unsafe-inline", () => {
    const headers = readFileSync(join(process.cwd(), "public/_headers"), "utf8");
    const policy = headers.split("\n").find((line) => line.includes("Content-Security-Policy:"));
    const scriptSrc = policy?.split(";").find((directive) => directive.trim().startsWith("script-src")) ?? "";
    expect(scriptSrc).toContain("__INLINE_SCRIPT_HASHES__");
    expect(scriptSrc).not.toContain("'unsafe-inline'");
    expect(headers).not.toContain("Content-Security-Policy-Report-Only");
  });

  it("runs the language middleware only on the root", () => {
    const routes = JSON.parse(readFileSync(join(process.cwd(), "public/_routes.json"), "utf8")) as {
      include: string[];
      exclude: string[];
    };
    expect(routes.include).toEqual(["/"]);
    expect(routes.exclude).toEqual([]);
  });
});
