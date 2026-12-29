/**
 * Pure architecture checkers.
 *
 * Every function takes plain { path, text } sources so the test suite
 * can prove each rule bites on a violating fixture before trusting it
 * on the real tree.
 */

export interface SourceFile {
  path: string;
  text: string;
}

const ALIASES: ReadonlyArray<readonly [string, string]> = [
  ["@components/", "src/components/"],
  ["@layouts/", "src/layouts/"],
  ["@content/", "src/content/"],
  ["@locales/", "src/locales/"],
  ["@types/", "src/types/"],
  ["@styles/", "src/styles/"],
  ["@scripts/", "src/scripts/"],
  ["@utils/", "src/utils/"],
  ["@config/", "src/config/"],
  ["@constants/", "src/constants/"],
  ["@/", "src/"],
];

const EXTENSIONS = [".astro", ".ts", ".tsx", ".js", ".mjs", ".mdx", ".md", ".json", ".css", ".scss"];

/** Remove fenced code blocks so MDX examples cannot fake a reachable import. */
export function stripFencedCode(text: string): string {
  return text.replace(/```[\s\S]*?```/g, "");
}

/** Remove block, line and HTML comments so mentions cannot fake definitions. */
export function stripComments(text: string): string {
  // Removing a nested comment can join its halves into a new opener,
  // so repeat until none remain.
  let withoutDelimited = text;
  while (withoutDelimited.includes("/*") || withoutDelimited.includes("<!--")) {
    withoutDelimited = removeDelimited(removeDelimited(withoutDelimited, "/*", "*/"), "<!--", "-->");
  }
  return withoutDelimited.replace(/(^|[^:])\/\/.*$/gm, "$1");
}

function removeDelimited(text: string, open: string, close: string): string {
  let result = "";
  let rest = text;
  for (;;) {
    const start = rest.indexOf(open);
    if (start === -1) return result + rest;
    result += rest.slice(0, start);
    const end = rest.indexOf(close, start + open.length);
    if (end === -1) return result;
    rest = rest.slice(end + close.length);
  }
}

export function extractImports(file: SourceFile): string[] {
  const text = file.path.endsWith(".mdx") || file.path.endsWith(".md") ? stripFencedCode(file.text) : file.text;
  const specifiers = new Set<string>();
  const patterns = [
    /\bfrom\s+["']([^"']+)["']/g,
    /\bimport\s+["']([^"']+)["']/g,
    /\bimport\s*\(\s*["']([^"']+)["']\s*\)/g,
    /@(?:use|forward|import)\s+["']([^"']+)["']/g,
  ];
  for (const pattern of patterns) {
    for (const match of text.matchAll(pattern)) specifiers.add(match[1]);
  }
  return [...specifiers];
}

function normalize(path: string): string {
  const parts: string[] = [];
  for (const part of path.split("/")) {
    if (part === "" || part === ".") continue;
    if (part === "..") parts.pop();
    else parts.push(part);
  }
  return parts.join("/");
}

export function resolveImport(specifier: string, fromPath: string, known: ReadonlySet<string>): string | null {
  let base: string | null = null;
  for (const [prefix, target] of ALIASES) {
    if (specifier.startsWith(prefix)) {
      base = target + specifier.slice(prefix.length);
      break;
    }
  }
  if (base === null && (specifier.startsWith("./") || specifier.startsWith("../"))) {
    base = normalize(`${fromPath.split("/").slice(0, -1).join("/")}/${specifier}`);
  }
  if (base === null) return null;
  base = normalize(base);
  const candidates = [base, ...EXTENSIONS.map((extension) => base + extension)];
  const directory = base.split("/").slice(0, -1).join("/");
  const name = base.split("/").pop() ?? "";
  candidates.push(`${directory}/_${name}.scss`, `${directory}/_${name}.css`);
  for (const extension of EXTENSIONS) candidates.push(`${base}/index${extension}`);
  return candidates.find((candidate) => known.has(candidate)) ?? null;
}

/**
 * Astro components/layouts/templates that no production root can reach.
 * Roots are pages, MDX content and the Astro config; test-only imports do
 * not keep a component alive.
 */
export function findUnreachable(candidates: string[], roots: string[], files: SourceFile[]): string[] {
  const byPath = new Map(files.map((file) => [file.path, file]));
  const known = new Set(byPath.keys());
  const reached = new Set<string>();
  const queue = [...roots];
  while (queue.length > 0) {
    const current = queue.pop() as string;
    if (reached.has(current)) continue;
    reached.add(current);
    const file = byPath.get(current);
    if (!file) continue;
    for (const specifier of extractImports(file)) {
      const resolved = resolveImport(specifier, current, known);
      if (resolved && !reached.has(resolved)) queue.push(resolved);
    }
  }
  return candidates.filter((candidate) => !reached.has(candidate)).sort();
}

/** Tokens consumed through var() but defined nowhere: they silently fall back. */
export function findUndefinedTokens(files: SourceFile[]): string[] {
  const defined = new Set<string>();
  const used = new Map<string, string>();
  for (const file of files) {
    const text = stripComments(file.text);
    for (const match of text.matchAll(/(--[a-zA-Z0-9-]+)\s*:/g)) defined.add(match[1]);
    for (const match of text.matchAll(/var\(\s*(--[a-zA-Z0-9-]+)\s*[,)]/g)) {
      if (!used.has(match[1])) used.set(match[1], file.path);
    }
  }
  // Pagefind defines its own variables in the generated third-party CSS.
  const thirdParty = (token: string): boolean => token.startsWith("--pagefind-ui-") || token.startsWith("--pf-");
  return [...used.entries()]
    .filter(([token]) => !defined.has(token) && !thirdParty(token))
    .map(([token, path]) => `${token} (used in ${path})`)
    .sort();
}

/** Class names appearing in selectors (declaration values are not scanned). */
export function extractSelectorClasses(css: string): string[] {
  const withoutComments = stripComments(css).replace(/"[^"]*"|'[^']*'/g, "");
  const classes = new Set<string>();
  for (const match of withoutComments.matchAll(/([^{}]+)\{/g)) {
    const selector = match[1].trim();
    if (selector.startsWith("@")) continue;
    for (const classMatch of selector.matchAll(/\.([a-zA-Z][a-zA-Z0-9_-]*)/g)) classes.add(classMatch[1]);
  }
  return [...classes].sort();
}

const STATE_CLASS = /^(?:is|has)-[a-z0-9-]+$/;

const PROSE_FOREIGN_CLASSES = new Set([
  "code-toolbar",
  "code-language-label",
  "code-copy-button",
  "code-copy-button__icon",
  "copied",
  "code-copy-label",
  "code-fold-button",
]);

export function ownBlockViolations(cssPath: string, css: string): string[] {
  const block = (cssPath.split("/").pop() ?? "").replace(/\.(css|scss)$/, "").replace(/^_/, "");
  return extractSelectorClasses(css).filter((name) => {
    const own = name === block || name.startsWith(`${block}__`) || name.startsWith(`${block}--`);
    // Pagefind's generated DOM is third-party markup the search modal
    // must skin, and the injected code toolbar is generated markup
    // the prose organism must skin; highlighted code itself is
    // selected by data attributes, so no other foreign block gets
    // this pass.
    const thirdParty =
      (block === "search-modal" && (name === "pagefind-ui" || name.startsWith("pagefind-ui__"))) ||
      (block === "prose" && PROSE_FOREIGN_CLASSES.has(name));
    return !own && !thirdParty && !STATE_CLASS.test(name);
  });
}

const COLOCATED_COMPONENT_PATH = /^src\/(?:components\/(?:atoms|molecules|organisms)|templates)\//;

/** Components import only their own colocated stylesheet, never another's. */
export function crossCssImportViolations(files: SourceFile[]): string[] {
  const known = new Set(files.map((file) => file.path));
  const violations: string[] = [];
  for (const file of files) {
    if (!COLOCATED_COMPONENT_PATH.test(file.path)) continue;
    for (const specifier of extractImports(file)) {
      const resolved = resolveImport(specifier, file.path, known);
      if (!resolved || !/\.(css|scss)$/.test(resolved)) continue;
      const ownerDirectory = file.path.split("/").slice(0, -1).join("/");
      const ownName = (file.path.split("/").pop() ?? "").replace(/\.astro$/, "");
      const cssName = (resolved.split("/").pop() ?? "").replace(/\.(css|scss)$/, "");
      const colocated = resolved.startsWith(`${ownerDirectory}/`);
      const kebab = ownName.replace(/([a-z0-9])([A-Z])/g, "$1-$2").toLowerCase();
      if (!colocated || (cssName !== kebab && cssName !== ownName)) {
        violations.push(`${file.path} imports ${resolved}`);
      }
    }
  }
  return violations.sort();
}

/** `@layer a, b, c;` order statements (block usages are not declarations). */
export function layerOrderDeclarations(files: SourceFile[]): Array<{ path: string; layers: string[] }> {
  const declarations: Array<{ path: string; layers: string[] }> = [];
  for (const file of files) {
    for (const match of stripComments(file.text).matchAll(
      /@layer\s+([a-z][a-z0-9-]*(?:\s*,\s*[a-z][a-z0-9-]*)+)\s*;/g,
    )) {
      declarations.push({ path: file.path, layers: match[1].split(",").map((layer) => layer.trim()) });
    }
  }
  return declarations;
}

export function customPropertyValues(css: string): Map<string, string[]> {
  const values = new Map<string, string[]>();
  for (const match of stripComments(css).matchAll(/(--[a-zA-Z0-9-]+)\s*:\s*([^;]+);/g)) {
    const list = values.get(match[1]) ?? [];
    list.push(match[2].trim().replace(/\s+/g, " "));
    values.set(match[1], list);
  }
  return values;
}
