import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { t } from "@/locales";

const read = (path: string): string => readFileSync(join(process.cwd(), path), "utf8");

describe("books page locale sources", () => {
  it("uses existing localized accessibility and description strings on index pages", () => {
    const index = read("src/components/organisms/editor-books-index/EditorBooksIndex.astro");
    const list = read("src/templates/books-list-page/BooksListPage.astro");
    const pagination = read("src/templates/books-pagination-page/BooksPaginationPage.astro");

    expect(index).toContain('ariaLabel: t(lang, "breadcrumbs.ariaLabel")');
    expect(index).toContain('aria-label={t(lang, "editorBooks.auxAria")}');
    expect(index).toContain('aria-label={t(lang, "pageDescriptions.books")}');
    expect(index).not.toMatch(/aria-label=\{lang ===/);
    expect(list).toContain('t(lang, "pageDescriptions.books")');
    expect(pagination).toContain('t(lang, "pagination.page")');
    expect(pagination).toContain('t(lang, "pageDescriptions.books")');
    expect(pagination).toContain('t(lang, "paginator.pageLowercase")');
  });

  it("sources all book detail labels and review date phrasing from locale keys", () => {
    const detail = read("src/templates/books-detail-page/BooksDetailPage.astro");
    for (const key of ["authorMale", "authorFemale", "review", "metadata", "serie", "editions", "reviewPublishedOn"]) {
      expect(detail).toContain(`"bookDetail.${key}"`);
    }
    for (const key of ["publisher", "category", "genre"]) expect(detail).toContain(`t(lang, "pages.${key}")`);
    expect(detail).toContain('t(lang, "breadcrumbs.ariaLabel")');
    expect(detail).not.toMatch(
      /lang === "en" \? "(The author|Publisher|Category|Genre|Review|Metadata|Breadcrumb|Series|Review published on|Editions)"/,
    );
  });

  it("resolves representative locale copy and date interpolation in Spanish and English", () => {
    expect(t("es", "breadcrumbs.ariaLabel")).toBe("migas de pan");
    expect(t("en", "breadcrumbs.ariaLabel")).toBe("breadcrumb");
    expect(t("es", "editorBooks.auxAria")).toBe("Más secciones de libros");
    expect(t("en", "editorBooks.auxAria")).toBe("More book sections");
    expect(t("es", "bookDetail.authorFemale")).toBe("La autora");
    expect(t("es", "bookDetail.authorMale")).toBe("El autor");
    expect(t("en", "bookDetail.authorMale")).toBe("The author");
    expect(t("es", "bookDetail.reviewPublishedOn", { date: "30 de diciembre de 2017" })).toBe(
      "Reseña publicada el 30 de diciembre de 2017",
    );
    expect(t("en", "bookDetail.reviewPublishedOn", { date: "December 30, 2017" })).toBe(
      "Review published on December 30, 2017",
    );
    for (const lang of ["es", "en"]) {
      expect(t(lang, "pages.publisher")).not.toContain("pages.");
      expect(t(lang, "pages.category")).not.toContain("pages.");
      expect(t(lang, "pages.genre")).not.toContain("pages.");
      expect(t(lang, "bookDetail.serie")).not.toContain("bookDetail.");
      expect(t(lang, "bookDetail.editions")).not.toContain("bookDetail.");
    }
  });
});
