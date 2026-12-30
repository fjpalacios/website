/**
 * Reading git's own record of the content: the build manifest is
 * generated from these parsers, so the dates and diffs the site
 * shows are the ones `git log` and `git diff` actually report.
 */

export interface GitFileHistory {
  /** Path relative to src/content, e.g. "posts/uno.mdx". */
  path: string;
  /** ISO date of the newest commit touching the file. */
  modified: string;
  modifiedCommit: string;
  /** ISO date of the commit before that one, when the file has one. */
  previous: string | null;
  previousCommit: string | null;
}

const CONTENT_PREFIX = "src/content/";

/**
 * Parses `git log --format=%cI%x09%H --name-only -- src/content`:
 * newest first, so a file's first sighting is its last change and
 * its second sighting is the version before.
 */
export function parseGitLog(output: string): GitFileHistory[] {
  const byPath = new Map<string, GitFileHistory>();
  let commit: { date: string; hash: string } | null = null;
  for (const line of output.split("\n")) {
    if (line.includes("\t")) {
      const [date, hash] = line.split("\t");
      commit = { date, hash };
      continue;
    }
    const path = line.trim();
    if (!commit || !path.startsWith(CONTENT_PREFIX)) continue;
    const relative = path.slice(CONTENT_PREFIX.length);
    const known = byPath.get(relative);
    if (!known) {
      byPath.set(relative, {
        path: relative,
        modified: commit.date,
        modifiedCommit: commit.hash,
        previous: null,
        previousCommit: null,
      });
    } else if (known.previousCommit === null) {
      known.previous = commit.date;
      known.previousCommit = commit.hash;
    }
  }
  return [...byPath.values()].sort((a, b) => a.path.localeCompare(b.path));
}

export type DiffLineKind = "hunk" | "add" | "del" | "context";

export interface DiffLine {
  kind: DiffLineKind;
  text: string;
}

/** Keeps the hunks of a unified diff and drops its file headers. */
export function parseUnifiedDiff(diff: string): DiffLine[] {
  const lines: DiffLine[] = [];
  let inHunks = false;
  for (const raw of diff.split("\n")) {
    if (raw.startsWith("@@")) {
      inHunks = true;
      lines.push({ kind: "hunk", text: raw });
      continue;
    }
    if (!inHunks || raw.startsWith("\\")) continue;
    if (raw.startsWith("+")) lines.push({ kind: "add", text: raw.slice(1) });
    else if (raw.startsWith("-")) lines.push({ kind: "del", text: raw.slice(1) });
    else if (raw.startsWith(" ")) lines.push({ kind: "context", text: raw.slice(1) });
    else if (raw === "") lines.push({ kind: "context", text: "" });
  }
  return lines;
}

/**
 * Caps a diff for shipping as JSON: a review that rewrites a whole
 * file would otherwise dwarf the manifest that points to it. The
 * cut is reported, never silent.
 */
export function truncateDiff(
  lines: readonly DiffLine[],
  maxLines: number,
  maxChars: number,
): { lines: DiffLine[]; truncated: boolean } {
  const kept: DiffLine[] = [];
  let chars = 0;
  for (const line of lines) {
    if (kept.length >= maxLines || chars + line.text.length > maxChars) {
      return { lines: kept, truncated: true };
    }
    kept.push(line);
    chars += line.text.length;
  }
  return { lines: kept, truncated: false };
}

/** A collection entry's file path, made relative to src/content. */
export function contentPathOf(filePath: string | undefined): string | null {
  if (!filePath) return null;
  const normalized = filePath.replace(/\\/g, "/");
  return normalized.startsWith(CONTENT_PREFIX) ? normalized.slice(CONTENT_PREFIX.length) : null;
}

/** Every content file declares its language, in frontmatter or JSON. */
export function detectContentLanguage(source: string): "es" | "en" | null {
  const match = /"language"\s*:\s*"(es|en)"|language:\s*"(es|en)"/.exec(source);
  const found = match?.[1] ?? match?.[2];
  return found === "es" || found === "en" ? found : null;
}

/**
 * The slug field each collection routes its pages by, when it
 * declares one: the taxonomies mirror TAXONOMY_CONFIGS in
 * utils/taxonomyPages, and posts, books and tutorials share
 * post_slug. A link to a changed file has to use the declared
 * slug — the file name is not it (html-es.json is the page
 * "html", ai-es.json is the page "ia", and the Python course
 * announcement's file name keeps a -java its post_slug drops).
 */
const SLUG_FIELDS: Record<string, string> = {
  categories: "category_slug",
  genres: "genre_slug",
  publishers: "publisher_slug",
  authors: "author_slug",
  series: "series_slug",
  challenges: "challenge_slug",
  courses: "course_slug",
  posts: "post_slug",
  books: "post_slug",
  tutorials: "post_slug",
};

/**
 * The public slug of a content file: the slug its entry declares
 * in its collection's slug field, or the file name when the entry
 * declares none.
 */
export function detectContentSlug(path: string, source: string): string {
  const [collection, file] = path.split("/");
  const fileSlug = file.replace(/\.(mdx|md|json)$/, "");
  const field = SLUG_FIELDS[collection];
  if (!field) return fileSlug;
  const match = new RegExp(`"${field}"\\s*:\\s*"([^"]+)"|${field}:\\s*"([^"]+)"`).exec(source);
  return match?.[1] ?? match?.[2] ?? fileSlug;
}
