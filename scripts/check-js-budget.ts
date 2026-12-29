#!/usr/bin/env bun
/**
 * CI gate: JavaScript budgets over the real build in `dist/`.
 *
 * A bundle that grows silently is how a fast site stops being one, so
 * the three numbers that matter are checked on every build and the
 * job fails in the open — actual, budget and excess printed — instead
 * of warning in yellow. Sizes are gzip bytes as produced by
 * node:zlib over the built files: a consistent yardstick, not a wire
 * promise (the CDN may compress slightly differently). The accounting
 * itself lives in src/utils/jsBudget.ts.
 *
 * Usage:
 *   bun run check:js-budget [distDir]
 */

import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { gzipSync } from "node:zlib";

import {
  chunkByPrefix,
  evaluateBudgets,
  pageLoad,
  scriptReferences,
  type JsBudgets,
  type PageLoad,
  type SizedChunk,
} from "../src/utils/jsBudget";

/**
 * Budgets in gzip bytes. Measured on the 2026-12-29 build:
 * editor chunk 15,348, Vim extras 5,669, worst initial page 31,060.
 * Each budget is that measurement plus ~5%, rounded up to the next
 * hundred — headroom for a small feature, not for a new library.
 * Raising one is a deliberate decision: change the number and say why
 * here, the way the CSP exceptions are recorded in AGENTS.md.
 */
const BUDGETS: JsBudgets = {
  editorChunkGzip: 16_200,
  extrasChunkGzip: 6_000,
  initialPageGzip: 32_700,
};

const distDir = process.argv[2] ?? "dist";
if (!existsSync(distDir)) {
  console.error(`Error: ${distDir} not found. Run "bun run build" first.`);
  process.exit(1);
}

const astroDir = join(distDir, "_astro");
const chunks = new Map<string, SizedChunk>();
for (const file of readdirSync(astroDir)) {
  if (!file.endsWith(".js")) continue;
  const buffer = readFileSync(join(astroDir, file));
  chunks.set(file, {
    file,
    raw: buffer.length,
    gzip: gzipSync(buffer).length,
    source: buffer.toString("utf8"),
  });
}

const sizeInline = (body: string): { raw: number; gzip: number } => ({
  raw: Buffer.byteLength(body),
  gzip: gzipSync(Buffer.from(body)).length,
});

const problems: string[] = [];
let worstPage: PageLoad | undefined;
const htmlFiles = readdirSync(distDir, { recursive: true })
  .map((entry) => entry.toString())
  .filter((entry) => entry.endsWith(".html"));
for (const entry of htmlFiles) {
  const htmlPath = join(distDir, entry);
  const html = readFileSync(htmlPath, "utf8");
  const refs = scriptReferences(html);
  for (const src of refs.unaccounted) {
    problems.push(`${entry}: external script the budget cannot size: ${src}`);
  }
  for (const file of refs.external) {
    if (!chunks.has(file)) problems.push(`${entry}: referenced chunk missing from _astro: ${file}`);
  }
  const load = pageLoad(relative(distDir, htmlPath), html, chunks, sizeInline);
  if (worstPage === undefined || load.gzip > worstPage.gzip) worstPage = load;
}

const editor = chunkByPrefix(chunks, "editorShortcuts.");
const extras = chunkByPrefix(chunks, "editorVimExtras.");
const lines = evaluateBudgets({ editor, extras, worstPage }, BUDGETS);

const format = (n: number): string => n.toLocaleString("en-US");
console.log("JavaScript budgets (gzip bytes, node:zlib over dist/):");
for (const line of lines) {
  const actual = line.actual === null ? "missing" : format(line.actual);
  const headroom =
    line.actual === null
      ? ""
      : line.actual <= line.budget
        ? ` (${format(line.budget - line.actual)} to spare)`
        : ` (${format(line.actual - line.budget)} over)`;
  console.log(`  ${line.ok ? "ok  " : "FAIL"} ${line.label}: ${actual} / ${format(line.budget)}${headroom}`);
}
if (worstPage !== undefined) {
  console.log(`  worst page: ${worstPage.page} (${worstPage.chunks.length} chunks + inline)`);
}
for (const problem of problems) {
  console.error(`  FAIL ${problem}`);
}

const failures = lines.filter((line) => !line.ok);
if (failures.length > 0 || problems.length > 0) {
  for (const line of failures) {
    const excess = line.actual === null ? "chunk missing" : `${format(line.actual - line.budget)} bytes over`;
    console.error(`JS budget exceeded: ${line.label} is ${excess} (budget ${format(line.budget)}).`);
  }
  console.error("Raise the budget in scripts/check-js-budget.ts only as a deliberate, recorded decision.");
  process.exit(1);
}
console.log("JS budgets within limits.");
