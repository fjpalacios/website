import EditorBookIndexRow from "@components/shell/EditorBookIndexRow.astro";
import { experimental_AstroContainer as AstroContainer } from "astro/container";
import { Window } from "happy-dom";
import { describe, expect, it } from "vitest";

import type { BookSummary } from "@/utils/blog";

const containerPromise = AstroContainer.create();

function book(title: string, authorName?: string): BookSummary {
  return {
    type: "book",
    title,
    slug: "sample-book",
    excerpt: "",
    score: 0,
    language: "es",
    date: new Date("2024-01-01T00:00:00.000Z"),
    cover: undefined,
    authorName,
  };
}

async function renderRow(title: string, authorName?: string, seriesContext = true): Promise<Window> {
  const container = await containerPromise;
  const html = await container.renderToString(EditorBookIndexRow, {
    props: { book: book(title, authorName), lang: "es", seriesContext },
  });
  const window = new Window();
  window.document.body.innerHTML = html;
  return window;
}

describe("EditorBookIndexRow rendered title and author", () => {
  it("preserves a final Spanish de phrase that does not identify the resolved author", async () => {
    const window = await renderRow("Juego de tronos, de George R.R. Martin", "George R. Martin");

    expect(window.document.querySelector(".editor-books-index__title")?.textContent).toBe(
      "Juego de tronos, de George R.R. Martin",
    );
    expect(window.document.querySelector(".editor-books-index__author")?.textContent).toBe("George R. Martin");
    window.close();
  });

  it("preserves the complete title when no author is resolved", async () => {
    const window = await renderRow("Novela, de alguien", undefined);

    expect(window.document.querySelector(".editor-books-index__title")?.textContent).toBe("Novela, de alguien");
    expect(window.document.querySelector(".editor-books-index__author")).toBeNull();
    window.close();
  });

  it("strips only the last exact author suffix, retaining commas in the book title", async () => {
    const window = await renderRow("Novela, de George R. R. Martin, de Ana García", "Ana García");

    expect(window.document.querySelector(".editor-books-index__title")?.textContent).toBe(
      "Novela, de George R. R. Martin",
    );
    expect(window.document.querySelector(".editor-books-index__author")?.textContent).toBe("Ana García");
    window.close();
  });

  it("recognizes consecutive dotted initials despite whitespace differences", async () => {
    const window = await renderRow("Juego de tronos, de George R.R. Martin", "George R. R. Martin");

    expect(window.document.querySelector(".editor-books-index__title")?.textContent).toBe("Juego de tronos");
    expect(window.document.querySelector(".editor-books-index__author")?.textContent).toBe("George R. R. Martin");
    window.close();
  });

  it("keeps ordinary callers on the existing exact author-suffix behavior", async () => {
    const exact = await renderRow("La novela, de Ana García", "Ana García", false);
    expect(exact.document.querySelector(".editor-books-index__title")?.textContent).toBe("La novela");
    exact.close();

    const spacingDifference = await renderRow("Juego de tronos, de George R.R. Martin", "George R. R. Martin", false);
    expect(spacingDifference.document.querySelector(".editor-books-index__title")?.textContent).toBe(
      "Juego de tronos, de George R.R. Martin",
    );
    spacingDifference.close();
  });
});
