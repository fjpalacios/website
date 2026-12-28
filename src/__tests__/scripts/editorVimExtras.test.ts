import {
  jumpBack,
  jumpForward,
  macroStep,
  nextQuickfixIndex,
  parseMarks,
  pushJumplist,
  pushRegister,
  terminalLines,
  type TerminalContext,
} from "@scripts/editorVimExtras";
import { describe, expect, it } from "vitest";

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

describe("nextQuickfixIndex", () => {
  it("walks the list and clamps at both ends instead of wrapping", () => {
    expect(nextQuickfixIndex(-1, 3, 1)).toBe(0);
    expect(nextQuickfixIndex(0, 3, 1)).toBe(1);
    expect(nextQuickfixIndex(2, 3, 1)).toBe(2);
    expect(nextQuickfixIndex(0, 3, -1)).toBe(0);
    expect(nextQuickfixIndex(-1, 0, 1)).toBe(-1);
  });
});

describe("parseMarks", () => {
  it("keeps only letter marks with a path and a numeric offset", () => {
    expect(
      parseMarks({
        a: { path: "/es/libros/", scroll: 120, label: "libros" },
        B: { path: "/es/", scroll: 0 },
        bad: { path: 3, scroll: 0 },
        c: { path: "/es/cv/" },
        d: "nope",
      }),
    ).toEqual({ a: { path: "/es/libros/", scroll: 120, label: "libros" } });
    expect(parseMarks(null)).toEqual({});
    expect(parseMarks("x")).toEqual({});
  });
});

describe("jumplist arithmetic", () => {
  it("pushing after going back truncates the forward branch", () => {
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
});

describe("macroStep", () => {
  it("records distinct commands and never the record command itself", () => {
    expect(macroStep([], "e libros")).toEqual(["e libros"]);
    expect(macroStep(["e libros"], "e libros")).toEqual(["e libros"]);
    expect(macroStep(["e libros"], "qa")).toEqual(["e libros"]);
    expect(macroStep(["e libros"], "  ")).toEqual(["e libros"]);
  });
});

describe("terminalLines", () => {
  const context: TerminalContext = { file: "libros.md", path: "/es/libros/", theme: "dark", buffers: 3 };

  it("answers whoami and neofetch from the page's own facts", () => {
    expect(terminalLines("whoami", context)?.[0]).toContain("fjpalacios");
    const neofetch = terminalLines("neofetch", context) ?? [];
    expect(neofetch.join("\n")).toContain("libros.md");
    expect(neofetch.join("\n")).toContain("fjp-dark");
    expect(neofetch.join("\n")).toContain("Buffers open: 3");
  });

  it("echoes, reports the path and refuses unknown commands like a shell", () => {
    expect(terminalLines("echo hola tu", context)).toEqual(["hola tu"]);
    expect(terminalLines("pwd", context)).toEqual(["/es/libros/"]);
    expect(terminalLines("vim", context)).toEqual(["sh: command not found: vim"]);
    expect(terminalLines("clear", context)).toBeNull();
    expect(terminalLines("", context)).toEqual([]);
  });
});
