// Rendered-behavior tests for the Paginator component.
// Runs with `vitest.astro.config.ts` (the Astro container seam), not the plain unit config.

import Paginator from "@components/molecules/paginator/Paginator.astro";
import { experimental_AstroContainer as AstroContainer } from "astro/container";
import { Window } from "happy-dom";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

// Type alias, not interface: TS grants the implicit index signature AstroContainer's `props` requires.
type PaginatorProps = {
  currentPage: number;
  totalPages: number;
  basePath: string;
  lang?: "es" | "en";
};

let container: Awaited<ReturnType<typeof AstroContainer.create>>;
const windows: Window[] = [];

beforeAll(async (): Promise<void> => {
  container = await AstroContainer.create();
});

afterAll((): void => {
  for (const testWindow of windows) {
    testWindow.close();
  }
});

async function renderPaginator(props: PaginatorProps): Promise<Window> {
  const html = await container.renderToString(Paginator, { props });
  const testWindow = new Window();
  testWindow.document.body.innerHTML = html;
  windows.push(testWindow);
  return testWindow;
}

function pageSlots(doc: Window["document"]): (string | null)[] {
  return Array.from(doc.querySelectorAll(".paginator__pages > *"), (element) => element.textContent?.trim() ?? null);
}

describe("Paginator rendered output", () => {
  it("renders nothing when there is only one page", async (): Promise<void> => {
    const { document } = await renderPaginator({ currentPage: 1, totalPages: 1, basePath: "/en/books" });

    expect(document.querySelector("nav.paginator")).toBeNull();
    expect(document.body.innerHTML.trim()).toBe("");
  });

  it("renders an accessible navigation landmark with the localized label", async (): Promise<void> => {
    const english = await renderPaginator({ currentPage: 3, totalPages: 5, basePath: "/en/books", lang: "en" });

    expect(english.document.querySelector("nav.paginator")?.getAttribute("aria-label")).toBe("Pagination");

    const spanish = await renderPaginator({ currentPage: 3, totalPages: 5, basePath: "/es/libros", lang: "es" });

    expect(spanish.document.querySelector("nav.paginator")?.getAttribute("aria-label")).toBe("Paginación");
  });

  it("falls back to the default language when lang is omitted", async (): Promise<void> => {
    const { document } = await renderPaginator({ currentPage: 2, totalPages: 3, basePath: "/es/libros" });

    expect(document.querySelector("nav.paginator")?.getAttribute("aria-label")).toBe("Paginación");
    expect(document.querySelector(".paginator__button--next")?.getAttribute("href")).toBe("/es/libros/pagina/3/");
  });

  it("marks the current page with aria-current and renders it without a link", async (): Promise<void> => {
    const { document } = await renderPaginator({ currentPage: 3, totalPages: 5, basePath: "/en/books", lang: "en" });
    const current = document.querySelector(".paginator__page--current");

    expect(current?.getAttribute("aria-current")).toBe("page");
    expect(current?.getAttribute("aria-label")).toBe("Page 3");
    expect(current?.textContent?.trim()).toBe("3");
    expect(current?.tagName).toBe("SPAN");
  });

  it("keeps prev and next free of aria-label so the visible text is the accessible name (WCAG 2.5.3)", async (): Promise<void> => {
    const { document } = await renderPaginator({ currentPage: 3, totalPages: 5, basePath: "/en/books", lang: "en" });
    const prev = document.querySelector(".paginator__button--prev");
    const next = document.querySelector(".paginator__button--next");

    expect(prev?.hasAttribute("aria-label")).toBe(false);
    expect(next?.hasAttribute("aria-label")).toBe(false);
    expect(prev?.textContent?.trim()).toBe("« Previous");
    expect(next?.textContent?.trim()).toBe("Next »");
  });

  it("labels the symbol-only first and last buttons and omits them where they would duplicate prev/next", async (): Promise<void> => {
    const middle = await renderPaginator({ currentPage: 3, totalPages: 5, basePath: "/en/books", lang: "en" });

    expect(middle.document.querySelector(".paginator__button--first")?.getAttribute("aria-label")).toBe("First page");
    expect(middle.document.querySelector(".paginator__button--last")?.getAttribute("aria-label")).toBe("Last page");

    const nearStart = await renderPaginator({ currentPage: 2, totalPages: 3, basePath: "/en/books", lang: "en" });

    expect(nearStart.document.querySelector(".paginator__button--first")).toBeNull();
    expect(nearStart.document.querySelector(".paginator__button--last")).toBeNull();
  });

  it("builds canonical trailing-slash page URLs from a normalized base path", async (): Promise<void> => {
    const middle = await renderPaginator({ currentPage: 3, totalPages: 5, basePath: "/en/books", lang: "en" });

    expect(middle.document.querySelector(".paginator__button--prev")?.getAttribute("href")).toBe("/en/books/page/2/");
    expect(middle.document.querySelector(".paginator__button--next")?.getAttribute("href")).toBe("/en/books/page/4/");
    expect(middle.document.querySelector(".paginator__button--first")?.getAttribute("href")).toBe("/en/books/");
    expect(middle.document.querySelector(".paginator__button--last")?.getAttribute("href")).toBe("/en/books/page/5/");

    const trailingSlashBase = await renderPaginator({
      currentPage: 2,
      totalPages: 4,
      basePath: "/en/books/",
      lang: "en",
    });

    expect(trailingSlashBase.document.querySelector(".paginator__button--prev")?.getAttribute("href")).toBe(
      "/en/books/",
    );
    expect(trailingSlashBase.document.querySelector(".paginator__button--next")?.getAttribute("href")).toBe(
      "/en/books/page/3/",
    );
  });

  it("preserves the base path query string on every generated page URL", async (): Promise<void> => {
    const { document } = await renderPaginator({
      currentPage: 2,
      totalPages: 3,
      basePath: "/en/books?sort=title",
      lang: "en",
    });

    expect(document.querySelector(".paginator__button--prev")?.getAttribute("href")).toBe("/en/books/?sort=title");
    expect(document.querySelector(".paginator__button--next")?.getAttribute("href")).toBe(
      "/en/books/page/3/?sort=title",
    );
  });

  it("translates the page segment and labels for Spanish", async (): Promise<void> => {
    const { document } = await renderPaginator({
      currentPage: 2,
      totalPages: 4,
      basePath: "/es/libros",
      lang: "es",
    });

    expect(document.querySelector(".paginator__button--prev")?.getAttribute("href")).toBe("/es/libros/");
    expect(document.querySelector(".paginator__button--prev")?.textContent?.trim()).toBe("« Anterior");
    expect(document.querySelector(".paginator__button--next")?.textContent?.trim()).toBe("Siguiente »");
    expect(document.querySelector(".paginator__page")?.getAttribute("aria-label")).toBe("Página 1");
    expect(document.querySelector(".paginator__info")?.textContent?.trim()).toBe("Página 2 de 4");
  });

  it("summarizes the position and disables prev on the first page and next on the last page", async (): Promise<void> => {
    const first = await renderPaginator({ currentPage: 1, totalPages: 3, basePath: "/en/books", lang: "en" });

    const disabledPrev = first.document.querySelector(".paginator__button--prev");
    expect(disabledPrev?.tagName).toBe("SPAN");
    expect(disabledPrev?.getAttribute("aria-disabled")).toBe("true");
    expect(disabledPrev?.hasAttribute("href")).toBe(false);
    expect(first.document.querySelector(".paginator__button--next")?.getAttribute("href")).toBe("/en/books/page/2/");
    expect(first.document.querySelector(".paginator__info")?.textContent?.trim()).toBe("Page 1 of 3");

    const last = await renderPaginator({ currentPage: 3, totalPages: 3, basePath: "/en/books", lang: "en" });

    expect(last.document.querySelector(".paginator__button--prev")?.getAttribute("href")).toBe("/en/books/page/2/");
    const disabledNext = last.document.querySelector(".paginator__button--next");
    expect(disabledNext?.tagName).toBe("SPAN");
    expect(disabledNext?.getAttribute("aria-disabled")).toBe("true");
    expect(disabledNext?.hasAttribute("href")).toBe(false);
    expect(last.document.querySelector(".paginator__info")?.textContent?.trim()).toBe("Page 3 of 3");
  });

  it("lists every page without ellipsis while the total fits the button budget", async (): Promise<void> => {
    const { document } = await renderPaginator({ currentPage: 4, totalPages: 7, basePath: "/en/books", lang: "en" });

    expect(pageSlots(document)).toEqual(["1", "2", "3", "4", "5", "6", "7"]);
    expect(document.querySelectorAll(".paginator__ellipsis")).toHaveLength(0);
  });

  it("truncates long page lists with ellipses around the current page", async (): Promise<void> => {
    const middle = await renderPaginator({ currentPage: 7, totalPages: 20, basePath: "/en/books", lang: "en" });

    expect(pageSlots(middle.document)).toEqual(["1", "...", "6", "7", "8", "...", "20"]);

    const nearStart = await renderPaginator({ currentPage: 2, totalPages: 20, basePath: "/en/books", lang: "en" });

    expect(pageSlots(nearStart.document)).toEqual(["1", "2", "3", "...", "20"]);
  });

  it("hides a single page 2 at the start with consecutive slots and truncates once pages 2-3 are hidden", async (): Promise<void> => {
    const singleHidden = await renderPaginator({ currentPage: 4, totalPages: 20, basePath: "/en/books", lang: "en" });

    expect(pageSlots(singleHidden.document)).toEqual(["1", "3", "4", "5", "...", "20"]);

    const doubleHidden = await renderPaginator({ currentPage: 5, totalPages: 20, basePath: "/en/books", lang: "en" });

    expect(pageSlots(doubleHidden.document)).toEqual(["1", "...", "4", "5", "6", "...", "20"]);
  });

  it("hides a single page 19 at the end with consecutive slots and truncates once pages 18-19 are hidden", async (): Promise<void> => {
    const singleHidden = await renderPaginator({
      currentPage: 17,
      totalPages: 20,
      basePath: "/en/books",
      lang: "en",
    });

    expect(pageSlots(singleHidden.document)).toEqual(["1", "...", "16", "17", "18", "20"]);

    const doubleHidden = await renderPaginator({
      currentPage: 16,
      totalPages: 20,
      basePath: "/en/books",
      lang: "en",
    });

    expect(pageSlots(doubleHidden.document)).toEqual(["1", "...", "15", "16", "17", "...", "20"]);
  });
});
