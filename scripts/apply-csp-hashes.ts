#!/usr/bin/env bun
/**
 * Build script: allowlist the inline scripts of the built site in the
 * enforced Content-Security-Policy.
 *
 * public/_headers ships the policy with a placeholder in script-src;
 * this script scans every HTML document in dist/, hashes each inline
 * executable script and rewrites dist/_headers with the real hashes.
 * It fails the build when the placeholder or the scripts are missing,
 * so a policy can never ship unenforced or with its scripts blocked.
 *
 * Usage:
 *   bun run scripts/apply-csp-hashes.ts [distDir]
 *
 * Wired into `bun run build`; see src/utils/cspHashes.ts for the rules.
 */

import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { applyInlineScriptHashes, collectInlineScriptHashes } from "../src/utils/cspHashes";

const distDir = process.argv[2] ?? "dist";
const headersPath = join(distDir, "_headers");

if (!existsSync(headersPath)) {
  console.error(`Error: ${headersPath} not found. Run the Astro build first.`);
  process.exit(1);
}

function* htmlDocuments(directory: string): Generator<string> {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const entryPath = join(directory, entry.name);
    if (entry.isDirectory()) yield* htmlDocuments(entryPath);
    else if (entry.name.endsWith(".html")) yield readFileSync(entryPath, "utf8");
  }
}

let hashes: string[];
let headers: string;
try {
  hashes = collectInlineScriptHashes(htmlDocuments(distDir));
  headers = applyInlineScriptHashes(readFileSync(headersPath, "utf8"), hashes);
} catch (error) {
  console.error(`Error: ${error instanceof Error ? error.message : String(error)}`);
  process.exit(1);
}

writeFileSync(headersPath, headers);
console.log(`CSP: allowlisted ${hashes.length} inline script hashes in ${headersPath}`);
