import { createHash } from "node:crypto";

/**
 * Build-time support for the enforced Content-Security-Policy.
 *
 * The static HTML carries a handful of inline scripts (the pre-paint
 * theme/settings script, the search and code-block globals, Astro's
 * inlined modules). An enforced policy cannot allowlist them with
 * 'unsafe-inline', so public/_headers ships this placeholder in
 * script-src and scripts/apply-csp-hashes.ts replaces it, on every
 * build, with the SHA-256 hash of every inline script in dist/.
 */
export const INLINE_SCRIPT_HASHES_PLACEHOLDER = "__INLINE_SCRIPT_HASHES__";

/**
 * Script types a browser would execute. Data blocks (JSON-LD,
 * import maps, templates) are not governed by script-src and must
 * not be hashed into it.
 */
const EXECUTABLE_SCRIPT_TYPES: ReadonlySet<string> = new Set([
  "",
  "module",
  "text/javascript",
  "application/javascript",
]);

// The end tag allows whitespace and stray attributes before its
// closing bracket because the HTML parser ends the script there too
// (a parse error, but a real one): an extractor stricter than the
// parser would hash bytes the browser never runs as one script.
const SCRIPT_TAG_PATTERN = /<script\b([^>]*)>([\s\S]*?)<\/script(?:\s[^>]*)?>/gi;
const SRC_ATTRIBUTE_PATTERN = /\bsrc\s*=/i;
const TYPE_ATTRIBUTE_PATTERN = /\btype\s*=\s*(?:"([^"]*)"|'([^']*)')/i;

export function inlineScriptHash(source: string): string {
  return `sha256-${createHash("sha256").update(source, "utf8").digest("base64")}`;
}

export function extractInlineScriptHashes(html: string): string[] {
  const hashes = new Set<string>();
  for (const match of html.matchAll(SCRIPT_TAG_PATTERN)) {
    const attributes = match[1] ?? "";
    if (SRC_ATTRIBUTE_PATTERN.test(attributes)) continue;
    const typeMatch = TYPE_ATTRIBUTE_PATTERN.exec(attributes);
    const type = (typeMatch?.[1] ?? typeMatch?.[2] ?? "").trim().toLowerCase();
    if (!EXECUTABLE_SCRIPT_TYPES.has(type)) continue;
    hashes.add(inlineScriptHash(match[2] ?? ""));
  }
  return [...hashes].sort();
}

export function collectInlineScriptHashes(documents: Iterable<string>): string[] {
  const hashes = new Set<string>();
  for (const document of documents) {
    for (const hash of extractInlineScriptHashes(document)) hashes.add(hash);
  }
  return [...hashes].sort();
}

export function applyInlineScriptHashes(headers: string, hashes: string[]): string {
  if (hashes.length === 0) {
    throw new Error(
      "No inline script hashes to apply: the build produced no inline scripts, " +
        "so the enforced CSP would ship without its allowlist.",
    );
  }
  if (!headers.includes(INLINE_SCRIPT_HASHES_PLACEHOLDER)) {
    throw new Error(
      `dist/_headers is missing the ${INLINE_SCRIPT_HASHES_PLACEHOLDER} placeholder in script-src; ` +
        "refusing to ship a policy whose inline scripts are not allowlisted.",
    );
  }
  return headers.replace(INLINE_SCRIPT_HASHES_PLACEHOLDER, hashes.map((hash) => `'${hash}'`).join(" "));
}
