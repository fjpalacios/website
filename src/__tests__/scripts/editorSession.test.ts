import {
  jumpBack,
  jumpForward,
  pushJumplist,
  pushRegister,
  readJumplist,
  readQuickfix,
  readRegisters,
  recordJumplistVisit,
  recordQuickfixResults,
  recordRegister,
} from "@scripts/editorSession";
import { beforeEach, describe, expect, it } from "vitest";

describe("pushRegister", () => {
  it("keeps the newest yank in register 0 and dedupes repeats", () => {
    expect(pushRegister([], "one")).toEqual(["one"]);
    expect(pushRegister(["one"], "two")).toEqual(["two", "one"]);
    expect(pushRegister(["two", "one"], "one")).toEqual(["one", "two"]);
    expect(pushRegister(["a"], "")).toEqual(["a"]);
  });

  it("caps the numbered registers at ten, like Vim", () => {
    let registers: string[] = [];
    for (let index = 0; index < 14; index += 1) registers = pushRegister(registers, `yank-${index}`);
    expect(registers).toHaveLength(10);
    expect(registers[0]).toBe("yank-13");
    expect(registers[9]).toBe("yank-4");
  });
});

describe("session registers", () => {
  beforeEach(() => {
    window.sessionStorage.clear();
  });

  it("records yanks without any Vim gesture, newest first", () => {
    recordRegister("first");
    recordRegister("second");
    expect(readRegisters()).toEqual(["second", "first"]);
  });

  it("ignores blank yanks and unreadable stored values", () => {
    recordRegister("   ");
    expect(readRegisters()).toEqual([]);
    window.sessionStorage.setItem("editor-registers", JSON.stringify([1, "kept", null]));
    expect(readRegisters()).toEqual(["kept"]);
  });
});

describe("session quickfix", () => {
  beforeEach(() => {
    window.sessionStorage.clear();
  });

  it("records the last search's results with no walk started", () => {
    recordQuickfixResults("orwell", [
      { title: "1984", href: "/es/libros/1984/" },
      { title: "Rebelión", href: "/es/libros/rebelion/" },
    ]);
    expect(readQuickfix()).toEqual({
      query: "orwell",
      items: [
        { title: "1984", href: "/es/libros/1984/" },
        { title: "Rebelión", href: "/es/libros/rebelion/" },
      ],
      index: -1,
    });
  });

  it("ignores an empty result set instead of erasing the last real one", () => {
    recordQuickfixResults("orwell", [{ title: "1984", href: "/es/libros/1984/" }]);
    recordQuickfixResults("nothing", []);
    expect(readQuickfix()?.query).toBe("orwell");
  });

  it("caps the stored list at fifty items", () => {
    const items = Array.from({ length: 60 }, (_, index) => ({ title: `t${index}`, href: `/p${index}/` }));
    recordQuickfixResults("many", items);
    expect(readQuickfix()?.items).toHaveLength(50);
  });
});

describe("jumplist", () => {
  beforeEach(() => {
    window.sessionStorage.clear();
  });

  it("pushes, dedupes the current entry and walks both ways", () => {
    let state = pushJumplist({ entries: [], index: -1 }, "/a/");
    state = pushJumplist(state, "/b/");
    state = pushJumplist(state, "/b/");
    expect(state).toEqual({ entries: ["/a/", "/b/"], index: 1 });
    expect(jumpBack(state).index).toBe(0);
    expect(jumpForward(jumpBack(state)).index).toBe(1);
  });

  it("truncates the forward branch when pushing after going back", () => {
    let state = { entries: [] as string[], index: -1 };
    state = pushJumplist(state, "/es/");
    state = pushJumplist(state, "/es/libros/");
    state = pushJumplist(state, "/es/libros/");
    expect(state.entries).toEqual(["/es/", "/es/libros/"]);
    state = jumpBack(state);
    expect(state.index).toBe(0);
    state = pushJumplist(state, "/es/cv/");
    expect(state.entries).toEqual(["/es/", "/es/cv/"]);
    expect(jumpForward(state).index).toBe(1);
    expect(jumpBack(jumpBack(state)).index).toBe(0);
  });

  it("records a visit per navigation, without consecutive repeats", () => {
    recordJumplistVisit("/es/");
    recordJumplistVisit("/es/");
    recordJumplistVisit("/es/libros/");
    expect(readJumplist()).toEqual({ entries: ["/es/", "/es/libros/"], index: 1 });
  });
});

describe("stored quickfix validation", () => {
  beforeEach(() => {
    window.sessionStorage.clear();
  });

  it("answers null when nothing is stored or the JSON is broken", () => {
    expect(readQuickfix()).toBeNull();
    window.sessionStorage.setItem("editor-quickfix", "{broken");
    expect(readQuickfix()).toBeNull();
  });

  it("answers null when the stored value has no string query or no item list", () => {
    window.sessionStorage.setItem("editor-quickfix", JSON.stringify({ items: [] }));
    expect(readQuickfix()).toBeNull();
    window.sessionStorage.setItem("editor-quickfix", JSON.stringify({ query: 5, items: [] }));
    expect(readQuickfix()).toBeNull();
    window.sessionStorage.setItem("editor-quickfix", JSON.stringify({ query: "q", items: "none" }));
    expect(readQuickfix()).toBeNull();
    window.sessionStorage.setItem("editor-quickfix", JSON.stringify("just text"));
    expect(readQuickfix()).toBeNull();
  });

  it("drops stored items that are not title-and-href pairs, and answers null when none survive", () => {
    window.sessionStorage.setItem(
      "editor-quickfix",
      JSON.stringify({
        query: "orwell",
        items: [
          { title: "1984", href: "/es/libros/1984/" },
          { title: "Sin enlace" },
          { href: "/es/libros/sin-titulo/" },
          "texto suelto",
          null,
          { title: 1984, href: "/es/libros/numero/" },
        ],
        index: 0,
      }),
    );
    expect(readQuickfix()).toEqual({
      query: "orwell",
      items: [{ title: "1984", href: "/es/libros/1984/" }],
      index: 0,
    });
    window.sessionStorage.setItem(
      "editor-quickfix",
      JSON.stringify({ query: "orwell", items: [{ title: "Sin enlace" }], index: -1 }),
    );
    expect(readQuickfix()).toBeNull();
  });

  it("clamps the stored index into the list and defaults a missing or mistyped one to -1", () => {
    const store = (index: unknown): void => {
      window.sessionStorage.setItem(
        "editor-quickfix",
        JSON.stringify({
          query: "q",
          items: [
            { title: "a", href: "/a/" },
            { title: "b", href: "/b/" },
          ],
          index,
        }),
      );
    };
    store(undefined);
    expect(readQuickfix()?.index).toBe(-1);
    store("1");
    expect(readQuickfix()?.index).toBe(-1);
    store(99);
    expect(readQuickfix()?.index).toBe(1);
    store(-4);
    expect(readQuickfix()?.index).toBe(-1);
    store(0);
    expect(readQuickfix()?.index).toBe(0);
  });
});

describe("stored jumplist validation", () => {
  beforeEach(() => {
    window.sessionStorage.clear();
  });

  it("degrades values that are not a stored state object to the empty trail", () => {
    window.sessionStorage.setItem("editor-jumplist", "5");
    expect(readJumplist()).toEqual({ entries: [], index: -1 });
    window.sessionStorage.setItem("editor-jumplist", JSON.stringify("text"));
    expect(readJumplist()).toEqual({ entries: [], index: -1 });
    window.sessionStorage.setItem("editor-jumplist", "{broken");
    expect(readJumplist()).toEqual({ entries: [], index: -1 });
    window.sessionStorage.setItem("editor-jumplist", "[]");
    expect(readJumplist()).toEqual({ entries: [], index: -1 });
  });

  it("drops non-string entries, clamps the index, and defaults a missing one to the newest entry", () => {
    window.sessionStorage.setItem("editor-jumplist", JSON.stringify({ entries: ["/a/", 7, "/b/", null], index: 99 }));
    expect(readJumplist()).toEqual({ entries: ["/a/", "/b/"], index: 1 });
    window.sessionStorage.setItem("editor-jumplist", JSON.stringify({ entries: ["/a/", "/b/"], index: 1.9 }));
    expect(readJumplist().index).toBe(1);
    window.sessionStorage.setItem("editor-jumplist", JSON.stringify({ entries: ["/a/"] }));
    expect(readJumplist()).toEqual({ entries: ["/a/"], index: 0 });
  });

  it("keeps only the newest fifty of a longer stored trail, with the index on the last", () => {
    const entries = Array.from({ length: 55 }, (_, index) => `/p${index}/`);
    window.sessionStorage.setItem("editor-jumplist", JSON.stringify({ entries, index: 54 }));
    const read = readJumplist();
    expect(read.entries).toHaveLength(50);
    expect(read.entries[0]).toBe("/p5/");
    expect(read.index).toBe(49);
  });

  it("caps a long walk at fifty entries, dropping the oldest", () => {
    let state = { entries: [] as string[], index: -1 };
    for (let index = 0; index < 55; index += 1) state = pushJumplist(state, `/p${index}/`);
    expect(state.entries).toHaveLength(50);
    expect(state.entries[0]).toBe("/p5/");
    expect(state.entries[49]).toBe("/p54/");
    expect(state.index).toBe(49);
  });
});
