#!/usr/bin/env bun

/**
 * Generate the git-changes manifest from the repository's own
 * history: for every content file, the date of its last change and,
 * when git remembers an earlier version, the unified diff between
 * the two. The explorer's git signs and the :diff panel read this;
 * nothing on the site invents a date the history does not have.
 *
 * The history has to be whole. A shallow clone (the CI default)
 * reports one commit for everything, which would fake every date,
 * so a shallow or missing history degrades the manifest to empty
 * instead of lying. CI jobs that build the site therefore check
 * out with fetch-depth: 0 (see .github/workflows).
 *
 * Usage: bun run generate:git-changes
 * Output: public/git-changes/manifest.json + diffs/<path>.json
 */

import { execFileSync } from "child_process";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

import {
  detectContentLanguage,
  detectContentSlug,
  parseGitLog,
  parseUnifiedDiff,
  truncateDiff,
} from "../src/utils/gitHistory";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const contentRoot = path.join(projectRoot, "src", "content");
const outputRoot = path.join(projectRoot, "public", "git-changes");

const COLLECTIONS = [
  "posts",
  "books",
  "tutorials",
  "authors",
  "categories",
  "publishers",
  "series",
  "challenges",
  "courses",
  "genres",
];

/* A diff is a courtesy, not an archive: past this size the JSON
   would outweigh the page that links to it. */
const MAX_DIFF_LINES = 300;
const MAX_DIFF_CHARS = 32_768;

function git(args: string[]): string {
  // The machine's git paints its output; the parsers read plain text.
  return execFileSync("git", ["-c", "color.ui=false", ...args], {
    cwd: projectRoot,
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
  });
}

function historyIsWhole(): boolean {
  try {
    git(["rev-parse", "--git-dir"]);
    return git(["rev-parse", "--is-shallow-repository"]).trim() === "false";
  } catch {
    return false;
  }
}

function writeManifest(manifest: unknown): void {
  fs.rmSync(outputRoot, { recursive: true, force: true });
  fs.mkdirSync(outputRoot, { recursive: true });
  fs.writeFileSync(path.join(outputRoot, "manifest.json"), `${JSON.stringify(manifest)}\n`);
}

function main(): void {
  if (!historyIsWhole()) {
    writeManifest({ degraded: true, files: {} });
    console.warn(
      "git-changes: no full git history available (shallow clone or no repository); " +
        "the manifest is empty and the site will show no git signs or diffs. " +
        "CI jobs that build the site must check out with fetch-depth: 0.",
    );
    return;
  }

  const log = git(["log", "--format=%cI%x09%H", "--name-only", "--", "src/content"]);
  const histories = parseGitLog(log).filter((history) =>
    COLLECTIONS.some((collection) => history.path.startsWith(`${collection}/`)),
  );

  const files: Record<string, { modified: string; previous: string | null; lang: "es" | "en"; slug: string }> = {};
  let diffs = 0;
  fs.rmSync(outputRoot, { recursive: true, force: true });

  for (const history of histories) {
    const absolute = path.join(contentRoot, history.path);
    if (!fs.existsSync(absolute)) continue;
    const head = fs.readFileSync(absolute, "utf8").slice(0, 4096);
    const language = detectContentLanguage(head);
    if (!language) continue;
    files[history.path] = {
      modified: history.modified,
      previous: history.previous,
      lang: language,
      slug: detectContentSlug(history.path, head),
    };

    if (history.previousCommit && history.modifiedCommit) {
      const raw = git(["diff", history.previousCommit, history.modifiedCommit, "--", `src/content/${history.path}`]);
      const { lines, truncated } = truncateDiff(parseUnifiedDiff(raw), MAX_DIFF_LINES, MAX_DIFF_CHARS);
      if (lines.length === 0) continue;
      const diffPath = path.join(outputRoot, "diffs", history.path.replace(/\.(mdx|md|json)$/, ".json"));
      fs.mkdirSync(path.dirname(diffPath), { recursive: true });
      fs.writeFileSync(
        diffPath,
        `${JSON.stringify({ path: history.path, modified: history.modified, previous: history.previous, truncated, lines })}\n`,
      );
      diffs += 1;
    }
  }

  fs.mkdirSync(outputRoot, { recursive: true });
  fs.writeFileSync(path.join(outputRoot, "manifest.json"), `${JSON.stringify({ files })}\n`);
  console.log(`git-changes: ${Object.keys(files).length} content files, ${diffs} diffs written to public/git-changes`);
}

main();
