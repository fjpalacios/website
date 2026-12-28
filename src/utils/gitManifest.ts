import fs from "fs";
import path from "path";

/**
 * The build-time half of the git-changes manifest: templates read
 * it while rendering, so the last-change button is part of the
 * page from the first paint instead of popping in after a fetch
 * and shifting the article under the reader. The generator runs
 * before astro build (see the build script); a missing or degraded
 * manifest honestly means no git data, and no button is painted.
 */

export interface GitManifestEntry {
  modified: string;
  previous: string | null;
  lang: "es" | "en";
}

export function entryFromManifestJson(json: unknown, contentPath: string): GitManifestEntry | null {
  if (typeof json !== "object" || json === null) return null;
  const manifest = json as { degraded?: unknown; files?: unknown };
  if (manifest.degraded === true || typeof manifest.files !== "object" || manifest.files === null) return null;
  const entry = (manifest.files as Record<string, unknown>)[contentPath];
  if (typeof entry !== "object" || entry === null) return null;
  const { modified, previous, lang } = entry as { modified?: unknown; previous?: unknown; lang?: unknown };
  if (typeof modified !== "string" || (lang !== "es" && lang !== "en")) return null;
  return { modified, previous: typeof previous === "string" ? previous : null, lang };
}

let cached: { raw: unknown } | null = null;

function readManifestJson(): unknown {
  if (cached) return cached.raw;
  let raw: unknown = null;
  try {
    raw = JSON.parse(fs.readFileSync(path.join(process.cwd(), "public", "git-changes", "manifest.json"), "utf8"));
  } catch {
    raw = null;
  }
  cached = { raw };
  return raw;
}

export function gitManifestEntry(contentPath: string | null | undefined): GitManifestEntry | null {
  if (!contentPath) return null;
  return entryFromManifestJson(readManifestJson(), contentPath);
}
