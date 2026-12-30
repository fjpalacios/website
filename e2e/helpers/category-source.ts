import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

export interface CategorySource {
  name: string;
  count: number;
}

const CATEGORIES_DIRECTORY = fileURLToPath(new URL("../../src/content/categories/", import.meta.url));
const CONTENT_DIRECTORIES = ["posts", "tutorials", "books"].map((collection) =>
  fileURLToPath(new URL(`../../src/content/${collection}/`, import.meta.url)),
);

interface CategoryDefinition {
  name: string;
  slug: string;
}

function getCategoryDefinitions(language: "es" | "en"): CategoryDefinition[] {
  return readdirSync(CATEGORIES_DIRECTORY)
    .filter((name) => name.endsWith(".json"))
    .flatMap((name) => {
      const data = JSON.parse(readFileSync(join(CATEGORIES_DIRECTORY, name), "utf8")) as {
        name?: string;
        category_slug?: string;
        language?: string;
      };
      if (data.language !== language) return [];
      if (!data.name || !data.category_slug) throw new Error(`Missing name or category_slug in ${name}`);
      return [{ name: data.name, slug: data.category_slug }];
    });
}

function frontmatterOf(content: string, path: string): string {
  const frontmatter = content.match(/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/);
  if (!frontmatter) throw new Error(`Missing frontmatter in ${path}`);
  return frontmatter[1];
}

function scalarField(frontmatter: string, key: string, path: string): string {
  const lines = frontmatter.split(/\r?\n/).filter((line) => line.startsWith(`${key}:`));
  if (lines.length !== 1) throw new Error(`Expected one ${key} scalar in ${path}`);
  const scalar = lines[0].slice(key.length + 1).trim();
  const match = scalar.match(/^(?:"((?:\\.|[^"\\])*)"|'((?:''|[^'])*)'|(\S+))$/);
  if (!match) throw new Error(`Unsupported ${key} scalar in ${path}: ${scalar}`);
  return match[1] ? JSON.parse(`"${match[1]}"`) : (match[2]?.replaceAll("''", "'") ?? match[3]);
}

function categoriesField(frontmatter: string, path: string): string[] {
  const lines = frontmatter.split(/\r?\n/).filter((line) => line.startsWith("categories:"));
  if (lines.length === 0) return [];
  if (lines.length !== 1) throw new Error(`Expected one categories field in ${path}`);
  const value = lines[0].slice("categories:".length).trim();
  if (!value.startsWith("[") || !value.endsWith("]"))
    throw new Error(`Unsupported categories value in ${path}: ${value}`);
  const parsed: unknown = JSON.parse(value.replaceAll("'", '"'));
  if (!Array.isArray(parsed) || parsed.some((entry) => typeof entry !== "string"))
    throw new Error(`Unsupported categories value in ${path}: ${value}`);
  return parsed as string[];
}

function getContentCategories(language: "es" | "en"): string[][] {
  return CONTENT_DIRECTORIES.flatMap((directory) =>
    readdirSync(directory)
      .filter((name) => name.endsWith(".mdx"))
      .flatMap((name) => {
        const path = join(directory, name);
        const frontmatter = frontmatterOf(readFileSync(path, "utf8"), path);
        if (scalarField(frontmatter, "language", path) !== language) return [];
        return [categoriesField(frontmatter, path)];
      }),
  );
}

// The categories index counts, per language, every published post, tutorial
// and book whose frontmatter lists the category slug — the same source and
// the same rule the site builds with, so the expectation moves with the
// content instead of being pinned to a composition that changes.
export function getCategoriesWithCounts(language: "es" | "en"): CategorySource[] {
  const content = getContentCategories(language);
  return getCategoryDefinitions(language)
    .map(({ name, slug }) => ({
      name,
      count: content.filter((categories) => categories.includes(slug)).length,
    }))
    .filter(({ count }) => count > 0)
    .sort((a, b) => a.name.localeCompare(b.name));
}

export function categoryInitials(categories: readonly CategorySource[]): string[] {
  const initials = categories.map(({ name }) => name.replace(",", "").trim().split(/\s+/)[0].charAt(0).toUpperCase());
  return [...new Set(initials)].sort();
}
