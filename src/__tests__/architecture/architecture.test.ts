import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import {
  crossCssImportViolations,
  customPropertyValues,
  extractImports,
  findUndefinedTokens,
  findUnreachable,
  layerOrderDeclarations,
  ownBlockViolations,
  resolveImport,
  stripComments,
  type SourceFile,
} from "./checks";

/**
 * Architecture guardrails: tokens and layers are declared once,
 * components select only their own block and import only their own
 * stylesheet, and unreachable components cannot come back. Legacy
 * allowances below may only shrink.
 */

const ROOT = process.cwd();
const TOKENS_PATH = "src/styles/tokens.css";
const LAYER_ORDER = ["tokens", "base", "atoms", "molecules", "organisms", "templates"];

function walk(directory: string, extensions: string[]): SourceFile[] {
  const absolute = join(ROOT, directory);
  if (!existsSync(absolute)) return [];
  const files: SourceFile[] = [];
  for (const entry of readdirSync(absolute, { withFileTypes: true })) {
    const path = `${directory}/${entry.name}`;
    if (entry.isDirectory()) files.push(...walk(path, extensions));
    else if (extensions.some((extension) => entry.name.endsWith(extension))) {
      files.push({ path, text: readFileSync(join(ROOT, path), "utf8") });
    }
  }
  return files;
}

const srcFiles = walk("src", [".astro", ".ts", ".tsx", ".css", ".scss"]).filter(
  (file) => !file.path.startsWith("src/__tests__/"),
);
const contentFiles = walk("src/content", [".mdx", ".md"]);
const styleFiles = srcFiles.filter((file) => /\.(css|scss)$/.test(file.path));
const astroFiles = srcFiles.filter((file) => file.path.endsWith(".astro"));
const tokensFile = srcFiles.find((file) => file.path === TOKENS_PATH);

describe("checkers flag violating fixtures", () => {
  it("flags a component no production root reaches", () => {
    const files: SourceFile[] = [
      { path: "src/pages/index.astro", text: 'import Alive from "@components/Alive.astro";' },
      { path: "src/components/Alive.astro", text: "<p>alive</p>" },
      { path: "src/components/Dead.astro", text: "<p>dead</p>" },
    ];
    const candidates = ["src/components/Alive.astro", "src/components/Dead.astro"];
    expect(findUnreachable(candidates, ["src/pages/index.astro"], files)).toEqual(["src/components/Dead.astro"]);
  });

  it("strips nested comments until none survive", () => {
    expect(stripComments("<!<!-- -->-- .x {}")).not.toContain("<!--");
    expect(stripComments("//* */* .x {}")).not.toContain("/*");
  });

  it("flags a token used without being defined", () => {
    const files: SourceFile[] = [{ path: "src/styles/x.scss", text: ".x { color: var(--nope); }" }];
    expect(findUndefinedTokens(files)).toEqual(["--nope (used in src/styles/x.scss)"]);
  });

  it("flags a stylesheet selecting another component's block", () => {
    const css = ".rating__icon { color: var(--editor-accent); } .other-block { color: red; }";
    expect(ownBlockViolations("src/components/atoms/rating/rating.css", css)).toEqual(["other-block"]);
  });

  it("flags a template importing another component's stylesheet", () => {
    const files: SourceFile[] = [
      {
        path: "src/templates/book-page/book-page.astro",
        text: 'import "../../components/atoms/rating/rating.css";',
      },
      { path: "src/components/atoms/rating/rating.css", text: ".rating { color: red; }" },
    ];
    expect(crossCssImportViolations(files)).toEqual([
      "src/templates/book-page/book-page.astro imports src/components/atoms/rating/rating.css",
    ]);
  });
});

describe("token layer", () => {
  it("declares the cascade layer order exactly once, in tokens.css", () => {
    expect(tokensFile, `${TOKENS_PATH} must exist`).toBeDefined();
    expect(layerOrderDeclarations([...srcFiles, ...contentFiles])).toEqual([
      { path: TOKENS_PATH, layers: LAYER_ORDER },
    ]);
  });

  it("keeps every token definition inside @layer tokens", () => {
    expect(tokensFile?.text).toContain("@layer tokens {");
    const outside = (tokensFile?.text ?? "").replace(/@layer tokens \{[\s\S]*\}\s*$/, "");
    expect(outside).not.toMatch(/--[a-z-]+\s*:/);
  });

  it("preserves the exact editor palette values in dark, print and light", () => {
    const values = customPropertyValues(tokensFile?.text ?? "");
    const palette: Record<string, [string, string, string]> = {
      "--editor-page": ["#11151c", "#ffffff", "#ffffff"],
      "--editor-canvas": ["#1a1a2e", "#ffffff", "#ffffff"],
      "--editor-surface": ["#11151c", "#11151c", "#f0f2f5"],
      "--editor-foreground": ["#ffffff", "#1a1a2e", "#1a1a2e"],
      "--editor-chrome-foreground": ["#ffffff", "#ffffff", "#1a1a2e"],
      "--editor-muted": ["#e2e8f0", "#e2e8f0", "#4a5568"],
      "--editor-rule": ["#4a5568", "#4a5568", "#4a5568"],
      "--editor-accent": ["#efbb35", "#efbb35", "rgb(40.5223825379%, 30.6104328524%, 5.8305586385%)"],
      "--editor-accent-contrast": ["#11151c", "#11151c", "#ffffff"],
      "--editor-selection": ["#1a1a2e", "rgba(239, 187, 53, 0.15)", "#fff8e5"],
      "--editor-tint": ["rgba(239, 187, 53, 0.15)", "rgba(239, 187, 53, 0.15)", "#fff8e5"],
      "--editor-focus": [
        "rgba(239, 187, 53, 0.65)",
        "rgba(239, 187, 53, 0.65)",
        "rgb(40.5223825379%, 30.6104328524%, 5.8305586385%)",
      ],
      "--editor-color-scheme": ["dark", "light", "light"],
    };
    for (const [token, expected] of Object.entries(palette)) {
      expect(values.get(token), token).toEqual(expected);
    }
  });

  it("defines --editor-font as the mono stack", () => {
    const values = customPropertyValues(tokensFile?.text ?? "");
    expect(values.get("--font-mono")).toEqual(['"Noto Sans Mono", "Courier New", monospace']);
    expect(values.get("--editor-font")).toEqual(["var(--font-mono)"]);
  });

  it("has no var() reference to an undefined token anywhere in src", () => {
    expect(findUndefinedTokens(srcFiles)).toEqual([]);
  });
});

describe("component architecture boundary", () => {
  it("has no unreachable component, layout or template", () => {
    const candidates = astroFiles
      .map((file) => file.path)
      .filter((path) => /^src\/(components|layouts|pages-templates|templates)\//.test(path));
    const roots = [
      ...astroFiles.map((file) => file.path).filter((path) => path.startsWith("src/pages/")),
      ...srcFiles.map((file) => file.path).filter((path) => /^src\/pages\/.*\.ts$/.test(path)),
      ...contentFiles.map((file) => file.path),
      "src/content.config.ts",
    ];
    const files = [...srcFiles, ...contentFiles];
    expect(findUnreachable(candidates, roots, files)).toEqual([]);
  });

  it("colocated stylesheets select only their own block, inside their layer", () => {
    const colocated = styleFiles.filter((file) =>
      /^src\/(?:components\/(?:atoms|molecules|organisms)|templates)\//.test(file.path),
    );
    for (const file of colocated) {
      expect(ownBlockViolations(file.path, file.text), file.path).toEqual([]);
      const level = file.path.includes("/atoms/")
        ? "atoms"
        : file.path.includes("/molecules/")
          ? "molecules"
          : file.path.includes("/organisms/")
            ? "organisms"
            : "templates";
      expect(file.text, file.path).toContain(`@layer ${level} {`);
    }
  });

  it("no component or template imports another component's stylesheet", () => {
    expect(crossCssImportViolations(srcFiles)).toEqual([]);
  });
});

/**
 * Existing !important counts, capped per file; the search files
 * override Pagefind's third-party stylesheet.
 */
const ALLOWED_IMPORTANT_COUNTS: Record<string, number> = {
  "src/styles/_mixins.scss": 2,
  "src/styles/components/_code-block-layout.scss": 1,
  "src/styles/components/editor-book.scss": 6,
  "src/styles/components/editor-search.scss": 10,
  "src/styles/components/editor-tutorial-reading.scss": 26,
  "src/styles/components/search.scss": 11,
  "src/styles/design/_editor-reading.scss": 1,
  "src/styles/pages/editor.scss": 1,
};

describe("legacy stylesheet allowances", () => {
  it("!important never grows beyond the listed counts", () => {
    for (const file of styleFiles) {
      const count = file.text.split("!important").length - 1;
      const baseline = ALLOWED_IMPORTANT_COUNTS[file.path] ?? 0;
      expect(count, `${file.path} has ${count} !important, baseline ${baseline}`).toBeLessThanOrEqual(baseline);
    }
    for (const path of Object.keys(ALLOWED_IMPORTANT_COUNTS)) {
      expect(existsSync(join(ROOT, path)), `${path} baseline entry is stale, remove it`).toBe(true);
    }
  });

  it("legacy stylesheet imports stay exactly the listed set", () => {
    const known = new Set(srcFiles.map((file) => file.path));
    const imports: string[] = [];
    for (const file of astroFiles) {
      if (/^src\/(?:components\/(?:atoms|molecules|organisms)|templates)\//.test(file.path)) continue;
      for (const specifier of extractImports(file)) {
        const resolved = resolveImport(specifier, file.path, known);
        if (resolved && resolved !== TOKENS_PATH && /\.(css|scss)$/.test(resolved)) {
          imports.push(`${file.path} -> ${resolved}`);
        }
      }
    }
    expect(imports.sort()).toEqual(ALLOWED_LEGACY_STYLE_IMPORTS);
  });
});

/** Every stylesheet import outside colocated component CSS. */
const ALLOWED_LEGACY_STYLE_IMPORTS: string[] = [
  "src/components/ConsentBanner.astro -> src/styles/components/consent-banner.scss",
  "src/components/LanguageSwitcher.astro -> src/styles/components/language-switcher.scss",
  "src/components/OptimizedImage.astro -> src/styles/components/optimized-image.scss",
  "src/components/Rating.astro -> src/styles/components/rating.scss",
  "src/components/Search.astro -> src/styles/components/search.scss",
  "src/components/Title.astro -> src/styles/components/title.scss",
  "src/components/blog/YouTubeEmbed.astro -> src/styles/components/youtube-embed.scss",
  "src/components/cv/CvHeader.astro -> src/styles/components/cv-header.scss",
  "src/components/shell/EditorAuthorReviews.astro -> src/styles/components/editor-authors.scss",
  "src/components/shell/EditorAuthorsIndex.astro -> src/styles/components/editor-authors.scss",
  "src/components/shell/EditorCourseTimeline.astro -> src/styles/components/editor-courses.scss",
  "src/components/shell/EditorCoursesCatalog.astro -> src/styles/components/editor-courses.scss",
  "src/components/shell/EditorPublicationsIndex.astro -> src/styles/components/editor-publications-index.scss",
  "src/components/shell/EditorTaxonomyBooks.astro -> src/styles/components/editor-taxonomy-books.scss",
  "src/components/shell/EditorTaxonomyDirectory.astro -> src/styles/components/editor-taxonomy-index.scss",
  "src/layouts/EditorLayout.astro -> src/styles/pages/editor-publication.scss",
  "src/layouts/EditorLayout.astro -> src/styles/pages/editor.scss",
  "src/pages-templates/books/BookShelfPage.astro -> src/styles/components/editor-book-shelf.scss",
  "src/pages-templates/books/BookStatsPage.astro -> src/styles/components/editor-book-stats.scss",
  "src/pages-templates/categories/CategoriesDetailPage.astro -> src/styles/components/editor-categories.scss",
  "src/pages-templates/categories/CategoriesListPage.astro -> src/styles/components/editor-categories.scss",
  "src/pages-templates/static/AboutPage.astro -> src/styles/components/editor-about.scss",
  "src/pages-templates/static/FeedsPage.astro -> src/styles/components/editor-feeds.scss",
  "src/pages-templates/static/PrivacyPage.astro -> src/styles/components/privacy.scss",
  "src/pages/404.astro -> src/styles/components/editor-not-found.scss",
];

describe("stylelint guardrails", () => {
  async function lint(code: string, codeFilename: string): Promise<string[]> {
    const stylelint = (await import("stylelint")).default;
    const result = await stylelint.lint({
      code,
      codeFilename: join(ROOT, codeFilename),
      configFile: join(ROOT, "stylelint.config.mjs"),
    });
    return result.results[0].warnings.map((warning) => warning.rule);
  }

  it("bites on a foreign block, hex colour, !important and literal size in an atom", async () => {
    const rules = await lint(
      "@layer atoms { .other-block { color: #ffffff !important; font-size: 12px; } }",
      "src/components/atoms/rating/rating.css",
    );
    expect(rules).toContain("fjp/own-block-only");
    expect(rules).toContain("color-no-hex");
    expect(rules).toContain("declaration-no-important");
    expect(rules).toContain("declaration-property-value-disallowed-list");
  });

  it("bites on component CSS outside its cascade layer", async () => {
    const rules = await lint(".rating { color: var(--editor-accent); }", "src/components/atoms/rating/rating.css");
    expect(rules).toContain("fjp/layer-required");
  });

  it("accepts a token-driven atom inside its layer", async () => {
    const rules = await lint(
      "@layer atoms { .rating { color: var(--editor-accent); font-size: var(--text-12); } " +
        ".rating__icon--filled { color: var(--editor-accent); } }",
      "src/components/atoms/rating/rating.css",
    );
    expect(rules).toEqual([]);
  });
});
