import {
  macroStep,
  nextQuickfixIndex,
  parseMarks,
  terminalLines,
  type TerminalContext,
} from "@scripts/editorVimExtras";
import { describe, expect, it } from "vitest";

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
