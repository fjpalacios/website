import { nextTelescopeIndex, telescopeCounter, telescopeKeyDelta } from "@scripts/telescope";
import { describe, expect, it } from "vitest";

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
