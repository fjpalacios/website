import {
  colorschemeMessage,
  commonPrefix,
  countVisualLines,
  countYankedLines,
  exCommandCompletions,
  exCommandResult,
  yankMessage,
  yankMessageForSelection,
} from "@scripts/editorVim";
import { nextTelescopeIndex, telescopeCounter, telescopeKeyDelta } from "@scripts/telescope";
import { describe, expect, it } from "vitest";

describe("yankMessage", () => {
  it("counts source lines for clipboard writes, the way Vim reports a yank", () => {
    expect(countYankedLines("")).toBe(0);
    expect(countYankedLines("one")).toBe(1);
    expect(countYankedLines("one\n")).toBe(1);
    expect(countYankedLines("one\ntwo\n")).toBe(2);
    expect(countYankedLines("one\r\ntwo\r\nthree")).toBe(3);
    expect(countYankedLines("\n")).toBe(1);
  });

  it("uses the singular for one line and stays silent for an empty copy", () => {
    expect(yankMessage("")).toBeNull();
    expect(yankMessage("one")).toBe("1 line yanked");
    expect(yankMessage("one\ntwo")).toBe("2 lines yanked");
  });
});

describe("countVisualLines", () => {
  const rect = (top: number, height = 22, width = 300, region = 0) => ({ top, height, width, region });

  it("counts a partial line as one and ignores empty fragments", () => {
    expect(countVisualLines([])).toBe(0);
    expect(countVisualLines([rect(10, 22, 40)])).toBe(1);
    expect(countVisualLines([rect(10, 22, 0), rect(40, 0, 300)])).toBe(0);
  });

  it("counts the rendered rows of three paragraphs, not the blank lines between them", () => {
    // Three paragraphs wrapping to 3, 2 and 3 rows, separated by the
    // paragraph gap: the copied text holds 5 lines, the screen 8.
    const rows = [0, 26, 52, 94, 120, 162, 188, 214].map((top) => rect(top));
    expect(countVisualLines(rows)).toBe(8);
  });

  it("keeps inline fragments with a shifted top on the line they sit in", () => {
    // Small inline code and a superscript share the row; the wrapped
    // continuation below is the second line.
    const fragments = [rect(100, 22, 96), rect(105, 15, 53), rect(99.6, 14, 6), rect(100, 22, 67), rect(126)];
    expect(countVisualLines(fragments)).toBe(2);
  });

  it("separates tight heading rows whose fragments overlap a little", () => {
    expect(countVisualLines([rect(0, 24), rect(19.8, 24)])).toBe(2);
  });

  it("counts a blank code line and a flex row as the rows they render", () => {
    expect(countVisualLines([rect(0, 19, 100), rect(21, 19, 8), rect(42, 19, 100)])).toBe(3);
    expect(countVisualLines([rect(0, 22, 163), rect(0, 22, 96)])).toBe(1);
  });

  it("does not merge rows that share a top across regions, whatever the order", () => {
    const rows = [rect(26, 22, 300, 1), rect(0, 22, 300, 2), rect(0, 22, 300, 1), rect(26, 22, 300, 2)];
    expect(countVisualLines(rows)).toBe(4);
  });
});

describe("yankMessageForSelection", () => {
  it("reports the visual lines of a selection over its copied text lines", () => {
    expect(yankMessageForSelection("one\n\ntwo\n\nthree", 8)).toBe("8 lines yanked");
    expect(yankMessageForSelection("word", 1)).toBe("1 line yanked");
    expect(yankMessageForSelection("https://fjp.es/es/rss.xml", 1)).toBe("1 line yanked");
  });

  it("falls back to the text lines when the selection cannot be measured", () => {
    expect(yankMessageForSelection("one\ntwo", null)).toBe("2 lines yanked");
    expect(yankMessageForSelection("   ", null)).toBe("1 line yanked");
    expect(yankMessageForSelection("real text", 0)).toBe("1 line yanked");
  });

  it("stays silent for an empty copy and for a selection of blank space only", () => {
    expect(yankMessageForSelection("", 3)).toBeNull();
    expect(yankMessageForSelection("\n\n", 0)).toBeNull();
  });
});

describe("colorschemeMessage", () => {
  it("names the scheme after the theme it applies", () => {
    expect(colorschemeMessage("dark")).toBe(":colorscheme fjp-dark");
    expect(colorschemeMessage("light")).toBe(":colorscheme fjp-light");
  });
});

describe("exCommandResult", () => {
  it("answers quit attempts with E37 in both languages", () => {
    expect(exCommandResult("q", "es")?.message).toContain("E37: No write since last change");
    expect(exCommandResult("quit", "en")?.message).toContain("E37: No write since last change");
    expect(exCommandResult("q!", "es")?.message).toContain("E37");
    expect(exCommandResult("wq", "en")?.message).toContain("E37");
    expect(exCommandResult("q", "es")?.kind).toBe("error");
  });

  it("runs :colorscheme like Vim: bare names the current scheme, a known name applies it", () => {
    expect(exCommandResult("colorscheme", "es", "dark")).toEqual({ message: "fjp-dark", kind: "info" });
    expect(exCommandResult("colorscheme", "en", "light")).toEqual({ message: "fjp-light", kind: "info" });
    expect(exCommandResult("colorscheme fjp-light", "es", "dark")).toEqual({
      message: ":colorscheme fjp-light",
      kind: "info",
      theme: "light",
    });
    expect(exCommandResult("colo fjp-dark", "en", "light")).toEqual({
      message: ":colorscheme fjp-dark",
      kind: "info",
      theme: "dark",
    });
  });

  it("answers an unknown colorscheme with E185 and applies nothing", () => {
    const result = exCommandResult("colorscheme tokyonight", "es", "dark");
    expect(result).toEqual({ message: "E185: Cannot find color scheme 'tokyonight'", kind: "error" });
    expect(result?.theme).toBeUndefined();
  });

  it("answers write attempts and unknown commands like Vim", () => {
    expect(exCommandResult("w", "es")?.message).toContain("E212");
    expect(exCommandResult("frobnicate", "en")?.message).toBe("E492: Not an editor command: frobnicate");
    expect(exCommandResult("", "es")).toBeNull();
    expect(exCommandResult("  ", "en")).toBeNull();
  });
});

describe("exCommandCompletions", () => {
  it("offers the known command names behind a typed prefix", () => {
    expect(exCommandCompletions("")).toEqual(["colorscheme", "colo", "q", "q!", "w", "wq", "x"]);
    expect(exCommandCompletions("c")).toEqual(["colorscheme", "colo"]);
    expect(exCommandCompletions("q")).toEqual(["q", "q!"]);
    expect(exCommandCompletions("w")).toEqual(["w", "wq"]);
    expect(exCommandCompletions("wq")).toEqual(["wq"]);
    expect(exCommandCompletions("zzz")).toEqual([]);
  });

  it("completes scheme names after colorscheme and its alias, nothing else with arguments", () => {
    expect(exCommandCompletions("colorscheme ")).toEqual(["colorscheme fjp-dark", "colorscheme fjp-light"]);
    expect(exCommandCompletions("colorscheme fjp-l")).toEqual(["colorscheme fjp-light"]);
    expect(exCommandCompletions("colo fjp-")).toEqual(["colo fjp-dark", "colo fjp-light"]);
    expect(exCommandCompletions("colorscheme tokyo")).toEqual([]);
    expect(exCommandCompletions("wq now")).toEqual([]);
  });

  it("finds the prefix every candidate shares", () => {
    expect(commonPrefix(["colorscheme", "colo"])).toBe("colo");
    expect(commonPrefix(["colorscheme fjp-dark", "colorscheme fjp-light"])).toBe("colorscheme fjp-");
    expect(commonPrefix(["q", "q!"])).toBe("q");
    expect(commonPrefix([])).toBe("");
  });
});

describe("telescope selection", () => {
  it("wraps around both ends and starts from the nearest end", () => {
    expect(nextTelescopeIndex(-1, 3, 1)).toBe(0);
    expect(nextTelescopeIndex(-1, 3, -1)).toBe(2);
    expect(nextTelescopeIndex(2, 3, 1)).toBe(0);
    expect(nextTelescopeIndex(0, 3, -1)).toBe(2);
    expect(nextTelescopeIndex(0, 0, 1)).toBe(-1);
  });

  it("moves on arrows and Ctrl-j/Ctrl-k, never on the browser-owned Ctrl-n/Ctrl-p", () => {
    expect(telescopeKeyDelta("ArrowDown", false)).toBe(1);
    expect(telescopeKeyDelta("ArrowUp", false)).toBe(-1);
    expect(telescopeKeyDelta("j", true)).toBe(1);
    expect(telescopeKeyDelta("k", true)).toBe(-1);
    expect(telescopeKeyDelta("J", true)).toBe(1);
    expect(telescopeKeyDelta("n", true)).toBe(0);
    expect(telescopeKeyDelta("p", true)).toBe(0);
    expect(telescopeKeyDelta("j", false)).toBe(0);
    expect(telescopeKeyDelta("k", false)).toBe(0);
  });

  it("formats the counter as selected over total", () => {
    expect(telescopeCounter(-1, 0)).toBe("0/0");
    expect(telescopeCounter(0, 12)).toBe("1/12");
    expect(telescopeCounter(11, 12)).toBe("12/12");
  });
});
