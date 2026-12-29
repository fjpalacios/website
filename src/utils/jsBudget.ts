/**
 * JavaScript budget accounting over a built `dist/`.
 *
 * The numbers a page actually pays on first load are not the script
 * tags alone: the shell entry statically imports the editor chunk, so
 * the honest initial load is the static-import closure of every
 * script a document references, plus its inline scripts. Dynamic
 * `import(...)` specifiers are the lazy boundary the shell is built
 * around (the Vim extras, above all) and stay out of the initial
 * load; the extras carry their own budget instead.
 */

export interface SizedChunk {
  file: string;
  raw: number;
  gzip: number;
  source: string;
}

export interface PageLoad {
  page: string;
  chunks: string[];
  raw: number;
  gzip: number;
}

export interface JsBudgets {
  /** The eager editor chunk (`editorShortcuts.*`), gzip bytes. */
  editorChunkGzip: number;
  /** The lazy Vim extras chunk (`editorVimExtras.*`), gzip bytes. */
  extrasChunkGzip: number;
  /** The worst initial load of any page, gzip bytes. */
  initialPageGzip: number;
}

export interface BudgetLine {
  label: string;
  actual: number | null;
  budget: number;
  ok: boolean;
}

const SPECIFIER = /["'`]\.\/([A-Za-z0-9_.-]+\.js)["'`]/g;

/**
 * Static `./chunk.js` specifiers in a built chunk.
 *
 * shortcut: a dynamic call is recognised by the `import(` in the nine
 * characters before the quote, which is what the minifier emits; a
 * bundler that padded the call (`import ( "…" )`) would need a real
 * parser here.
 */
export function staticChunkImports(source: string): string[] {
  const found = new Set<string>();
  for (const match of source.matchAll(SPECIFIER)) {
    const index = match.index ?? 0;
    const before = source.slice(Math.max(0, index - 9), index);
    if (before.trimEnd().endsWith("import(")) continue;
    found.add(match[1]);
  }
  return [...found];
}

const SCRIPT_TAG = /<script\b([^>]*)>([\s\S]*?)<\/script[^>]*>/gi;
const SRC_ATTR = /\bsrc="([^"]+)"/i;
const TYPE_ATTR = /\btype="([^"]+)"/i;
const EXECUTABLE_TYPES = new Set(["module", "text/javascript", "application/javascript"]);

export interface ScriptReferences {
  /** Basenames of external scripts served from `/_astro/`. */
  external: string[];
  /** External script URLs the budget cannot size (anything outside `/_astro/`). */
  unaccounted: string[];
  /** Bodies of inline executable scripts. */
  inline: string[];
}

export function scriptReferences(html: string): ScriptReferences {
  const external: string[] = [];
  const unaccounted: string[] = [];
  const inline: string[] = [];
  for (const match of html.matchAll(SCRIPT_TAG)) {
    const attrs = match[1] ?? "";
    const body = match[2] ?? "";
    const src = SRC_ATTR.exec(attrs)?.[1];
    if (src !== undefined) {
      if (src.startsWith("/_astro/") && src.endsWith(".js")) {
        external.push(src.split("/").pop() ?? src);
      } else {
        unaccounted.push(src);
      }
      continue;
    }
    const type = TYPE_ATTR.exec(attrs)?.[1];
    if (type !== undefined && !EXECUTABLE_TYPES.has(type.toLowerCase())) continue;
    if (body.trim().length > 0) inline.push(body);
  }
  return { external, unaccounted, inline };
}

/** The transitive static-import closure of the given chunk files. */
export function chunkClosure(roots: string[], chunks: ReadonlyMap<string, SizedChunk>): string[] {
  const seen = new Set<string>();
  const queue = [...roots];
  while (queue.length > 0) {
    const file = queue.pop() as string;
    if (seen.has(file)) continue;
    const chunk = chunks.get(file);
    if (chunk === undefined) continue;
    seen.add(file);
    for (const dependency of staticChunkImports(chunk.source)) queue.push(dependency);
  }
  return [...seen];
}

export function pageLoad(
  page: string,
  html: string,
  chunks: ReadonlyMap<string, SizedChunk>,
  sizeInline: (body: string) => { raw: number; gzip: number },
): PageLoad {
  const refs = scriptReferences(html);
  const files = chunkClosure(refs.external, chunks);
  let raw = 0;
  let gzip = 0;
  for (const body of refs.inline) {
    const size = sizeInline(body);
    raw += size.raw;
    gzip += size.gzip;
  }
  for (const file of files) {
    const chunk = chunks.get(file);
    if (chunk !== undefined) {
      raw += chunk.raw;
      gzip += chunk.gzip;
    }
  }
  return { page, chunks: files, raw, gzip };
}

export function chunkByPrefix(chunks: ReadonlyMap<string, SizedChunk>, prefix: string): SizedChunk | undefined {
  for (const chunk of chunks.values()) {
    if (chunk.file.startsWith(prefix)) return chunk;
  }
  return undefined;
}

export function evaluateBudgets(
  input: { editor?: SizedChunk; extras?: SizedChunk; worstPage?: PageLoad },
  budgets: JsBudgets,
): BudgetLine[] {
  const line = (label: string, actual: number | undefined, budget: number): BudgetLine => ({
    label,
    actual: actual ?? null,
    budget,
    ok: actual !== undefined && actual <= budget,
  });
  return [
    line("eager editor chunk (gzip)", input.editor?.gzip, budgets.editorChunkGzip),
    line("lazy Vim extras chunk (gzip)", input.extras?.gzip, budgets.extrasChunkGzip),
    line("worst initial page load (gzip)", input.worstPage?.gzip, budgets.initialPageGzip),
  ];
}
