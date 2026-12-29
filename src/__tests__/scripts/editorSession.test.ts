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
