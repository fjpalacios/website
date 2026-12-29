import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

export interface CourseTutorialSource {
  date: string;
  language: "es" | "en";
  order: number;
  slug: string;
  title: string;
}

const CONTENT_DIRECTORY = fileURLToPath(new URL("../../src/content/tutorials/", import.meta.url));
const FRONTMATTER_FIELDS = ["date", "language", "course", "order", "post_slug", "title"] as const;

function parseScalarFrontmatter(content: string, path: string, keys: readonly string[]): Map<string, string> {
  const frontmatter = content.match(/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/);
  if (!frontmatter) throw new Error(`Missing simple YAML frontmatter in ${path}`);

  const fields = new Map<string, string>();
  for (const key of keys) {
    const lines = frontmatter[1].split(/\r?\n/).filter((line) => line.startsWith(`${key}:`));
    if (lines.length === 0 && key === "course") continue;
    if (lines.length !== 1) throw new Error(`Expected one ${key} scalar in ${path}`);
    const scalar = lines[0].slice(key.length + 1).trim();
    const match = scalar.match(/^(?:"((?:\\.|[^"\\])*)"|'((?:''|[^'])*)'|(\S+))$/);
    if (!match) throw new Error(`Unsupported ${key} scalar in ${path}: ${scalar}`);
    fields.set(key, match[1] ? JSON.parse(`"${match[1]}"`) : (match[2]?.replaceAll("''", "'") ?? match[3]));
  }
  return fields;
}

export function getCourseTutorials(language: "es" | "en", course: string): CourseTutorialSource[] {
  return readdirSync(CONTENT_DIRECTORY)
    .filter((name) => name.endsWith(".mdx"))
    .flatMap((name) => {
      const path = join(CONTENT_DIRECTORY, name);
      const content = readFileSync(path, "utf8");
      const identity = parseScalarFrontmatter(content, path, ["language", "course"]);
      if (identity.get("language") !== language || identity.get("course") !== course) return [];
      const fields = parseScalarFrontmatter(content, path, FRONTMATTER_FIELDS);

      const sourceDate = fields.get("date");
      if (!sourceDate || !/^\d{4}-\d{2}-\d{2}$/.test(sourceDate))
        throw new Error(`Invalid course source metadata in ${path}`);
      const order = Number(fields.get("order"));
      if (!Number.isFinite(order)) throw new Error(`Invalid course order in ${path}`);
      const slug = fields.get("post_slug");
      const title = fields.get("title");
      if (!slug || !title) throw new Error(`Missing title or post_slug for ${language}/${course}`);
      return [{ date: sourceDate, language, order, slug, title }];
    });
}

export function courseTutorialHref(tutorial: CourseTutorialSource): string {
  return `/${tutorial.language}/${tutorial.language === "es" ? "tutoriales" : "tutorials"}/${tutorial.slug}`;
}
