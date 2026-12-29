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

  it("allows Pagefind classes only inside the search modal stylesheet", () => {
    const css = ".search-modal .pagefind-ui__result { color: red; } .other-block { color: red; }";
    expect(ownBlockViolations("src/components/organisms/search-modal/search-modal.css", css)).toEqual(["other-block"]);
    expect(ownBlockViolations("src/components/organisms/consent-banner/consent-banner.css", css)).toEqual([
      "other-block",
      "pagefind-ui__result",
      "search-modal",
    ]);
  });

  it("allows injected code-toolbar classes only inside the prose stylesheet", () => {
    const css =
      ".prose .code-toolbar { color: red; } .prose .code-copy-button.copied { color: red; } .other-block { color: red; }";
    expect(ownBlockViolations("src/components/organisms/prose/prose.css", css)).toEqual(["other-block"]);
    expect(ownBlockViolations("src/components/organisms/consent-banner/consent-banner.css", css)).toEqual([
      "code-copy-button",
      "code-toolbar",
      "copied",
      "other-block",
      "prose",
    ]);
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
  it("declares the cascade layer order exactly once, in the document head", () => {
    expect(tokensFile, `${TOKENS_PATH} must exist`).toBeDefined();
    expect(layerOrderDeclarations([...srcFiles, ...contentFiles])).toEqual([
      { path: "src/layouts/EditorLayout.astro", layers: LAYER_ORDER },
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
      "--editor-surface": ["#11151c", "#f0f2f5", "#f0f2f5"],
      "--editor-foreground": ["#ffffff", "#1a1a2e", "#1a1a2e"],
      "--editor-chrome-foreground": ["#ffffff", "#1a1a2e", "#1a1a2e"],
      "--editor-muted": ["#e2e8f0", "#3f4c5c", "#3f4c5c"],
      "--editor-rule": ["#64748b", "#64748b", "#4a5568"],
      "--editor-accent": ["#efbb35", "#5c470d", "#5c470d"],
      "--editor-accent-hover": ["#ffd35c", "#3d2f08", "#3d2f08"],
      "--editor-accent-contrast": ["#11151c", "#ffffff", "#ffffff"],
      "--editor-selection": ["#1a1a2e", "#f7ead0", "#f7ead0"],
      "--editor-tint": ["rgba(239, 187, 53, 0.15)", "rgba(139, 105, 20, 0.14)", "rgba(139, 105, 20, 0.14)"],
      "--editor-colorcolumn": ["rgba(239, 187, 53, 0.07)", "rgba(139, 105, 20, 0.08)", "rgba(139, 105, 20, 0.08)"],
      "--editor-bar": ["#efbb35", "#8b6914", "#8b6914"],
      "--editor-mode-normal": ["#efbb35", "#5c470d", "#5c470d"],
      "--editor-mode-insert": ["#a6e22e", "#14532d", "#14532d"],
      "--editor-mode-visual": ["#c792ea", "#6b21a8", "#6b21a8"],
      "--editor-mode-contrast": ["#11151c", "#ffffff", "#ffffff"],
      "--editor-focus": ["rgba(239, 187, 53, 0.65)", "#5c470d", "#5c470d"],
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
      .filter((path) => /^src\/(components|layouts|templates)\//.test(path));
    const roots = [
      ...astroFiles.map((file) => file.path).filter((path) => path.startsWith("src/pages/")),
      ...srcFiles.map((file) => file.path).filter((path) => /^src\/pages\/.*\.ts$/.test(path)),
      ...contentFiles.map((file) => file.path),
      "src/content.config.ts",
    ];
    const files = [...srcFiles, ...contentFiles];
    expect(findUnreachable(candidates, roots, files)).toEqual([]);
  });

  it("has no unreachable TypeScript module", () => {
    const candidates = srcFiles
      .map((f) => f.path)
      .filter(
        (path) =>
          path.endsWith(".ts") &&
          !path.endsWith(".d.ts") &&
          path !== "src/content.config.ts" &&
          !path.startsWith("src/__mocks__/"),
      );
    const roots = [
      ...srcFiles.map((f) => f.path).filter((path) => path.startsWith("src/pages/")),
      ...contentFiles.map((f) => f.path),
      "src/content.config.ts",
      "src/utils/auditDiff.ts",
      "src/utils/cspHashes.ts",
      "src/utils/headersFile.ts",
      "src/utils/jsBudget.ts",
    ]; // auditDiff is the CI audit gate entrypoint (scripts/audit-pr-gate.ts);
    // cspHashes and headersFile are the build/CI header entrypoints
    // (scripts/apply-csp-hashes.ts and scripts/serve-dist.ts); jsBudget is
    // the CI JavaScript budget gate entrypoint (scripts/check-js-budget.ts)
    expect(findUnreachable(candidates, roots, [...srcFiles, ...contentFiles])).toEqual([]);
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

  it("page templates live in their own kebab-case folder under src/templates", () => {
    const templates = astroFiles.map((file) => file.path).filter((path) => path.startsWith("src/templates/"));
    expect(templates.length).toBeGreaterThan(0);
    for (const path of templates) {
      const match = path.match(/^src\/templates\/([a-z][a-z0-9-]*)\/([A-Z][A-Za-z0-9]*)\.astro$/);
      expect(match, path).not.toBeNull();
      const kebab = (match?.[2] ?? "").replace(/([a-z0-9])([A-Z])/g, "$1-$2").toLowerCase();
      expect(kebab, path).toBe(match?.[1]);
    }
    expect(astroFiles.some((file) => file.path.startsWith("src/pages-templates/"))).toBe(false);
  });
});

/**
 * Existing !important counts, capped per file. The search modal
 * overrides Pagefind's unlayered third-party stylesheet from its
 * cascade layer; the document base suppresses theme-swap transitions
 * over every component layer.
 */
const ALLOWED_IMPORTANT_COUNTS: Record<string, number> = {
  "src/components/organisms/search-modal/search-modal.css": 58,
  "src/styles/base.css": 1,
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
        if (
          resolved &&
          resolved !== TOKENS_PATH &&
          resolved !== "src/styles/base.css" &&
          /\.(css|scss)$/.test(resolved)
        ) {
          imports.push(`${file.path} -> ${resolved}`);
        }
      }
    }
    expect(imports.sort()).toEqual(ALLOWED_LEGACY_STYLE_IMPORTS);
  });
});

/**
 * Every stylesheet import outside colocated component CSS. The
 * document entries (tokens.css, base.css) are exempt above; nothing
 * else may load a stylesheet.
 */
const ALLOWED_LEGACY_STYLE_IMPORTS: string[] = [];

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
