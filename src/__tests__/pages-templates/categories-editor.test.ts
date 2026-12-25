import fs from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

const TEMPLATE_DIRECTORY = path.resolve(__dirname, "../../pages-templates/categories");
const COMPONENT_DIRECTORY = path.resolve(__dirname, "../../components/organisms");
const LIST_TEMPLATE = fs.readFileSync(path.join(TEMPLATE_DIRECTORY, "CategoriesListPage.astro"), "utf8");
const DETAIL_TEMPLATE = fs.readFileSync(path.join(TEMPLATE_DIRECTORY, "CategoriesDetailPage.astro"), "utf8");
const INDEX_COMPONENT = fs.readFileSync(
  path.join(COMPONENT_DIRECTORY, "editor-categories-index/EditorCategoriesIndex.astro"),
  "utf8",
);
const FEED_COMPONENT = fs.readFileSync(
  path.join(COMPONENT_DIRECTORY, "editor-category-article-list/EditorCategoryArticleList.astro"),
  "utf8",
);

describe("Categories editor templates", () => {
  it("uses the existing grouped taxonomy model inside the Categories Explorer state", () => {
    expect(LIST_TEMPLATE).toContain('activeRoute="categories"');
    expect(LIST_TEMPLATE).toContain('activeFile={lang === "es" ? "categorias.md" : "categories.md"}');
    expect(INDEX_COMPONENT).toContain(
      'import TaxonomyListGrouped from "@components/organisms/taxonomy-list-grouped/TaxonomyListGrouped.astro"',
    );
    expect(INDEX_COMPONENT).toContain('routeKey="categories"');
    expect(INDEX_COMPONENT).toContain('slugField="category_slug"');
    expect(INDEX_COMPONENT).toContain('data-pagefind-ignore="all"');
    expect(INDEX_COMPONENT).toContain('t(lang, "editorCategories.indexIntro")');
    expect(INDEX_COMPONENT).toContain("data-pagefind-ignore data-editor-categories-intro");
    expect(INDEX_COMPONENT).not.toContain('t(lang, "allCategories")}</h2>');
    expect(LIST_TEMPLATE).not.toContain("styles/components/editor-categories");
    expect(INDEX_COMPONENT).toContain('import "./editor-categories-index.css";');
  });

  it("keeps the category SEO title and description indexable while excluding the display feed and paginator", () => {
    expect(DETAIL_TEMPLATE).toContain('data-pagefind-meta="title"');
    expect(DETAIL_TEMPLATE).not.toContain("editor-category-detail__marker");
    expect(DETAIL_TEMPLATE).toContain('class="editor-category-detail__description sr-only" aria-hidden="true"');
    expect(DETAIL_TEMPLATE).toContain('data-pagefind-ignore="all"');
    expect(DETAIL_TEMPLATE).toContain("<Paginator currentPage={currentPage}");
    expect(DETAIL_TEMPLATE).toContain("extraJsonLd={extraJsonLd}");
    expect(DETAIL_TEMPLATE).toContain('activeRoute="categories"');
    expect(DETAIL_TEMPLATE).toContain('@use "@/styles/components/editor-categories"');
  });

  it("localizes content types and renders authored excerpts as escaped text in native links", () => {
    expect(FEED_COMPONENT).toContain("t(lang, `editorPublications.kind.${item.type}`)");
    expect(FEED_COMPONENT).toContain("formatPublicationDate(item.date, lang)");
    expect(FEED_COMPONENT).toContain("dateTime={item.date.toISOString().slice(0, 10)}");
    expect(FEED_COMPONENT).toContain("kind={t(lang, `editorPublications.kind.${item.type}`)}");
    expect(FEED_COMPONENT).toContain("excerpt={item.excerpt}");
    expect(FEED_COMPONENT).not.toContain("set:html");
    expect(FEED_COMPONENT).toContain("buildBookUrl(item.language, item.slug)");
    expect(FEED_COMPONENT).toContain("buildTutorialUrl(item.language, item.slug)");
    expect(FEED_COMPONENT).toContain("buildPostUrl(item.language, item.slug)");
  });
});
