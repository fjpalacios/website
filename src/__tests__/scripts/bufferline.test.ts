import {
  closeBufferTab,
  listOpenBuffers,
  recordBufferVisit,
  detailPathFor,
  MAX_BUFFER_TABS,
  openBufferTab,
  parseBufferlineState,
  rememberBufferDetail,
  rememberedDetailHref,
  type BufferlineState,
} from "@scripts/bufferline";
import { describe, expect, it } from "vitest";

const state = (ids: string[], recent: string[] = ids, details: Record<string, string> = {}): BufferlineState => ({
  ids,
  recent,
  details,
});

describe("openBufferTab", () => {
  it("opens a visited section at the end and marks it most recent", () => {
    expect(openBufferTab(state(["posts", "books"]), "authors")).toEqual({
      ids: ["posts", "books", "authors"],
      recent: ["posts", "books", "authors"],
      details: {},
    });
  });

  it("keeps the display order of an already open section and refreshes its recency", () => {
    expect(openBufferTab(state(["posts", "books", "authors"]), "posts")).toEqual({
      ids: ["posts", "books", "authors"],
      recent: ["books", "authors", "posts"],
      details: {},
    });
  });

  it("evicts the least recently visited section when the line is full", () => {
    const full = state(["posts", "books", "authors", "courses"], ["books", "authors", "courses", "posts"]);
    expect(openBufferTab(full, "genres", 4)).toEqual({
      ids: ["posts", "authors", "courses", "genres"],
      recent: ["authors", "courses", "posts", "genres"],
      details: {},
    });
  });

  it("forgets the remembered detail of the evicted section and keeps the others", () => {
    const full = state(["posts", "books"], ["posts", "books"], {
      posts: "/es/publicaciones/un-articulo",
      books: "/es/libros/un-libro",
    });
    expect(openBufferTab(full, "authors", 2)).toEqual({
      ids: ["books", "authors"],
      recent: ["books", "authors"],
      details: { books: "/es/libros/un-libro" },
    });
  });

  it("never evicts the section being opened, even at the cap", () => {
    const full = state(["posts", "books"], ["posts", "books"]);
    expect(openBufferTab(full, "posts", 2).ids).toEqual(["posts", "books"]);
    expect(MAX_BUFFER_TABS).toBeGreaterThanOrEqual(6);
    expect(MAX_BUFFER_TABS).toBeLessThanOrEqual(8);
  });
});

describe("closeBufferTab", () => {
  it("closes a tab and names the neighbour to its right", () => {
    expect(closeBufferTab(state(["posts", "books", "authors"]), "books")).toEqual({
      state: { ids: ["posts", "authors"], recent: ["posts", "authors"], details: {} },
      neighbour: "authors",
    });
  });

  it("falls back to the left neighbour for the last tab, and to none for the only tab", () => {
    expect(closeBufferTab(state(["posts", "books"]), "books").neighbour).toBe("posts");
    expect(closeBufferTab(state(["books"]), "books")).toEqual({
      state: { ids: [], recent: [], details: {} },
      neighbour: null,
    });
  });

  it("forgets the remembered detail of the closed section only", () => {
    const open = state(["posts", "books"], ["posts", "books"], {
      posts: "/es/publicaciones/un-articulo",
      books: "/es/libros/un-libro",
    });
    expect(closeBufferTab(open, "books").state.details).toEqual({ posts: "/es/publicaciones/un-articulo" });
  });

  it("leaves the state alone for a tab that is not open", () => {
    const before = state(["posts"]);
    expect(closeBufferTab(before, "books")).toEqual({ state: before, neighbour: null });
  });
});

describe("parseBufferlineState", () => {
  it("round-trips a stored state and drops duplicates and strangers", () => {
    const raw = JSON.stringify({ ids: ["books", "books", "nope", "authors"], recent: ["authors", "books"] });
    expect(parseBufferlineState(raw, ["books", "authors", "posts"])).toEqual({
      ids: ["books", "authors"],
      recent: ["authors", "books"],
      details: {},
    });
  });

  it("answers null for missing or malformed storage, so the caller can seed", () => {
    expect(parseBufferlineState(null, ["books"])).toBeNull();
    expect(parseBufferlineState("not json", ["books"])).toBeNull();
    expect(parseBufferlineState(JSON.stringify({ ids: "books" }), ["books"])).toBeNull();
    expect(parseBufferlineState(JSON.stringify({ ids: [], recent: [] }), ["books"])).toEqual({
      ids: [],
      recent: [],
      details: {},
    });
  });

  it("keeps remembered details of open sections and drops the rest", () => {
    const raw = JSON.stringify({
      ids: ["books", "tutorials"],
      recent: ["books", "tutorials"],
      details: {
        books: "/es/libros/un-libro",
        posts: "/es/publicaciones/cerrado",
        nope: "/es/libros/extrano",
        tutorials: "https://example.com/es/tutoriales/fuera",
      },
    });
    expect(parseBufferlineState(raw, ["books", "tutorials", "posts"])?.details).toEqual({
      books: "/es/libros/un-libro",
    });
  });

  it("degrades malformed details to none instead of reseeding the line", () => {
    const raw = JSON.stringify({ ids: ["books"], recent: ["books"], details: ["/es/libros/un-libro"] });
    expect(parseBufferlineState(raw, ["books"])?.details).toEqual({});
    const queried = JSON.stringify({
      ids: ["books"],
      recent: ["books"],
      details: { books: "/es/libros/un-libro?x=1" },
    });
    expect(parseBufferlineState(queried, ["books"])?.details).toEqual({});
  });
});

describe("remembered details", () => {
  it("names the detail a page inside a section leaves in its buffer", () => {
    expect(detailPathFor("/es/libros", "/es/libros/un-libro")).toBe("/es/libros/un-libro");
    expect(detailPathFor("/es/libros", "/es/libros/un-libro/")).toBe("/es/libros/un-libro");
    expect(detailPathFor("/es/libros/", "/es/libros/estanteria")).toBe("/es/libros/estanteria");
  });

  it("treats the section index as the buffer content, so it forgets the detail", () => {
    expect(detailPathFor("/es/libros", "/es/libros")).toBeNull();
    expect(detailPathFor("/es/libros", "/es/libros/")).toBeNull();
  });

  it("leaves pages outside the section alone", () => {
    expect(detailPathFor("/es/libros", "/es/autores/una-autora")).toBeUndefined();
    expect(detailPathFor("/en/books", "/es/libros/un-libro")).toBeUndefined();
  });

  it("records and clears a detail only for an open section", () => {
    const open = state(["books"]);
    const remembered = rememberBufferDetail(open, "books", "/es/libros/un-libro");
    expect(remembered.details).toEqual({ books: "/es/libros/un-libro" });
    expect(rememberBufferDetail(remembered, "books", null).details).toEqual({});
    expect(rememberBufferDetail(open, "posts", "/es/publicaciones/un-articulo")).toEqual(open);
  });

  it("sends the tab to its detail in the same language and to the index otherwise", () => {
    expect(rememberedDetailHref("/es/libros", "/es/libros/un-libro")).toBe("/es/libros/un-libro");
    expect(rememberedDetailHref("/es/libros", undefined)).toBe("/es/libros");
    expect(rememberedDetailHref("/en/books", "/es/libros/un-libro")).toBe("/en/books");
    expect(rememberedDetailHref("/es/libros", "/es/autores/una-autora")).toBe("/es/libros");
    expect(rememberedDetailHref("/es/libros", "/es/libros")).toBe("/es/libros");
  });
});

describe("listOpenBuffers", () => {
  const fixture = (): void => {
    document.body.innerHTML = `
      <nav class="editor-toolbar__tabs">
        <a class="editor-toolbar__tab editor-toolbar__tab--home" href="/es/#home-summary-buffer">inicio.md</a>
        <a class="editor-toolbar__tab editor-toolbar__tab--experience" href="/es/#home-experience-buffer">experiencia.md</a>
        <span data-buffer-tab="books"><a class="editor-toolbar__tab" href="/es/libros" aria-current="page">libros.md</a></span>
        <span data-buffer-tab="tutorials"><a class="editor-toolbar__tab" href="/es/tutoriales">tutoriales.md</a></span>
      </nav>
      <nav data-editor-explorer>
        <a href="/es/libros" data-buffer-section="books" data-buffer-label="Libros">Libros</a>
        <a href="/es/tutoriales" data-buffer-section="tutorials" data-buffer-label="Tutoriales">Tutoriales</a>
      </nav>`;
  };

  it("lists the tabs in bar order with the current one flagged", () => {
    fixture();
    window.sessionStorage.clear();
    const entries = listOpenBuffers();
    expect(entries.map((entry) => entry.key)).toEqual(["home", "experience", "books", "tutorials"]);
    expect(entries.map((entry) => entry.file)).toEqual(["inicio.md", "experiencia.md", "libros.md", "tutoriales.md"]);
    expect(entries.find((entry) => entry.key === "books")?.current).toBe(true);
    expect(entries.find((entry) => entry.key === "books")?.label).toBe("Libros");
    expect(entries.find((entry) => entry.key === "home")?.label).toBe("inicio");
    expect(entries.every((entry) => !entry.alternate)).toBe(true);
  });

  it("flags the previously visited buffer as the alternate", () => {
    fixture();
    window.sessionStorage.clear();
    recordBufferVisit("tutorials");
    recordBufferVisit("books");
    recordBufferVisit("books");
    const entries = listOpenBuffers();
    expect(entries.find((entry) => entry.key === "tutorials")?.alternate).toBe(true);
    expect(entries.find((entry) => entry.key === "books")?.alternate).toBe(false);
  });
});

describe("parseBufferlineState stored shapes", () => {
  it("answers null for JSON values that are not a stored state", () => {
    expect(parseBufferlineState("null", ["books"])).toBeNull();
    expect(parseBufferlineState("[]", ["books"])).toBeNull();
    expect(parseBufferlineState("{}", ["books"])).toBeNull();
    expect(parseBufferlineState("42", ["books"])).toBeNull();
  });

  it("drops non-string ids, filters the recency list to the open line and backfills the rest in order", () => {
    const raw = JSON.stringify({ ids: ["books", 7, "authors"], recent: ["nope", "authors"] });
    expect(parseBufferlineState(raw, ["books", "authors", "posts"])).toEqual({
      ids: ["books", "authors"],
      recent: ["authors", "books"],
      details: {},
    });
  });

  it("drops remembered details with a fragment or a non-string path", () => {
    const hashed = JSON.stringify({
      ids: ["books"],
      recent: ["books"],
      details: { books: "/es/libros/un-libro#arriba" },
    });
    expect(parseBufferlineState(hashed, ["books"])?.details).toEqual({});
    const numeric = JSON.stringify({ ids: ["books"], recent: ["books"], details: { books: 7 } });
    expect(parseBufferlineState(numeric, ["books"])?.details).toEqual({});
  });
});

describe("open and remembered state, exactly", () => {
  it("keeps every remembered detail when an already open section is revisited", () => {
    const open = state(["posts", "books"], ["posts", "books"], { books: "/es/libros/un-libro" });
    expect(openBufferTab(open, "posts")).toEqual({
      ids: ["posts", "books"],
      recent: ["books", "posts"],
      details: { books: "/es/libros/un-libro" },
    });
  });

  it("returns the whole state when a detail is remembered, not just the detail", () => {
    const open = state(["posts", "books"], ["books", "posts"]);
    expect(rememberBufferDetail(open, "books", "/es/libros/un-libro")).toEqual({
      ids: ["posts", "books"],
      recent: ["books", "posts"],
      details: { books: "/es/libros/un-libro" },
    });
  });
});

describe("buffer visits storage", () => {
  it("keeps only the string entries of a stored visit list and never repeats the last visit", () => {
    window.sessionStorage.clear();
    window.sessionStorage.setItem("editor-buffer-visits", JSON.stringify(["books", 7, "authors"]));
    recordBufferVisit("courses");
    expect(JSON.parse(window.sessionStorage.getItem("editor-buffer-visits") ?? "[]")).toEqual([
      "books",
      "authors",
      "courses",
    ]);
    recordBufferVisit("courses");
    expect(JSON.parse(window.sessionStorage.getItem("editor-buffer-visits") ?? "[]")).toEqual([
      "books",
      "authors",
      "courses",
    ]);
  });

  it("caps the stored visits at fifty, dropping the oldest", () => {
    window.sessionStorage.clear();
    for (let index = 0; index < 55; index += 1) recordBufferVisit(`s${index}`);
    const stored = JSON.parse(window.sessionStorage.getItem("editor-buffer-visits") ?? "[]") as string[];
    expect(stored).toHaveLength(50);
    expect(stored[0]).toBe("s5");
    expect(stored[49]).toBe("s54");
  });
});
