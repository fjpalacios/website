import fs from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

const AUTHORS_LIST_PATH = path.resolve(__dirname, "../../templates/authors-list-page/AuthorsListPage.astro");
const AUTHORS_DETAIL_PATH = path.resolve(__dirname, "../../templates/authors-detail-page/AuthorsDetailPage.astro");
const TAXONOMY_LIST_PATH = path.resolve(
  __dirname,
  "../../components/organisms/taxonomy-list-grouped/TaxonomyListGrouped.astro",
);
const AUTHORS_INDEX_PATH = path.resolve(
  __dirname,
  "../../components/organisms/editor-authors-index/EditorAuthorsIndex.astro",
);
const AUTHORS_REVIEWS_PATH = path.resolve(
  __dirname,
  "../../components/organisms/editor-author-reviews/EditorAuthorReviews.astro",
);
const SPANISH_LOCALE_PATH = path.resolve(__dirname, "../../locales/es/common.json");
const ENGLISH_LOCALE_PATH = path.resolve(__dirname, "../../locales/en/common.json");

describe("Authors editor template contracts", () => {
  it("routes the localized authors index through the shared editor shell and existing grouping", () => {
    const source = fs.readFileSync(AUTHORS_LIST_PATH, "utf8");

    expect(source).toContain(
      'import EditorAuthorsIndex from "@components/organisms/editor-authors-index/EditorAuthorsIndex.astro"',
    );
    expect(source).toContain('import EditorShell from "@components/organisms/editor-shell/EditorShell.astro"');
    expect(source).toContain('activeRoute="authors"');
    expect(source).toContain("hasTargetContent={hasTargetContent}");
  });

  it("retains real author biography, review page slices, and search exclusions", () => {
    expect(fs.existsSync(AUTHORS_REVIEWS_PATH)).toBe(true);
    const reviewsSource = fs.readFileSync(AUTHORS_REVIEWS_PATH, "utf8");
    const source = fs.readFileSync(AUTHORS_DETAIL_PATH, "utf8");

    expect(reviewsSource).toContain("date: Date");
    expect(reviewsSource).toContain("item.date");

    expect(source).toContain('import AuthorInfo from "@components/molecules/author-info/AuthorInfo.astro"');
    expect(source).toContain(
      'import EditorAuthorReviews from "@components/organisms/editor-author-reviews/EditorAuthorReviews.astro"',
    );
    expect(source).toContain('import Paginator from "@components/molecules/paginator/Paginator.astro"');
    expect(source).toContain('data-pagefind-ignore="all"');
    expect(source).toContain("currentPage={currentPage}");
    expect(source).toContain("content={content}");
  });

  it("localizes author review counts and labels in Spanish and English", () => {
    for (const [localePath, expected] of [
      [SPANISH_LOCALE_PATH, ["1 reseña", "2 reseñas", "Biografía"]],
      [ENGLISH_LOCALE_PATH, ["1 review", "2 reviews", "Biography"]],
    ] as const) {
      const locale = JSON.parse(fs.readFileSync(localePath, "utf8")) as {
        authorEditor?: Record<string, string>;
      };
      expect(locale.authorEditor).toBeDefined();
      expect(locale.authorEditor!.countOne.replace("{{count}}", "1")).toBe(expected[0]);
      expect(locale.authorEditor!.countOther.replace("{{count}}", "2")).toBe(expected[1]);
      expect(locale.authorEditor!.biography).toBe(expected[2]);
    }
  });

  it("opts Authors into localized counts while retaining other taxonomy defaults", () => {
    const listSource = fs.readFileSync(AUTHORS_INDEX_PATH, "utf8");
    const taxonomySource = fs.readFileSync(TAXONOMY_LIST_PATH, "utf8");

    expect(listSource).toContain("countLabels={countLabels}");
    expect(taxonomySource).toContain("countLabels?: { singular: string; plural: string }");
    expect(taxonomySource).toContain("countLabels?.singular ?? countSingular");
    expect(taxonomySource).toContain("countLabels?.plural ?? countPlural");
  });
});
