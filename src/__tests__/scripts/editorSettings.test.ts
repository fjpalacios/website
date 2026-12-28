import {
  applySetArguments,
  DEFAULT_SETTINGS,
  formatSettings,
  parseStoredSettings,
  readSettings,
  setArgumentCompletions,
  SETTINGS_STORAGE_KEY,
  type EditorSettings,
} from "@scripts/editorSettings";
import { afterEach, describe, expect, it } from "vitest";

const defaults: EditorSettings = { ...DEFAULT_SETTINGS };

describe("applySetArguments", () => {
  it("sets a numeric option and reports the change", () => {
    const outcome = applySetArguments(["colorcolumn=72"], defaults);
    expect(outcome.error).toBeNull();
    expect(outcome.changed).toBe(true);
    expect(outcome.settings.colorcolumn).toBe(72);
    expect(outcome.queries).toEqual([]);
  });

  it("accepts the Vim abbreviations cc, tw and hls", () => {
    expect(applySetArguments(["cc=0"], defaults).settings.colorcolumn).toBe(0);
    expect(applySetArguments(["tw=62"], defaults).settings.textwidth).toBe(62);
    expect(applySetArguments(["hls"], defaults).settings.hlsearch).toBe(true);
    expect(applySetArguments(["nohls"], defaults).settings.hlsearch).toBe(false);
  });

  it("steps textwidth only through the token measures", () => {
    for (const measure of [62, 76, 84, 92]) {
      expect(applySetArguments([`textwidth=${measure}`], defaults).error).toBeNull();
    }
    const off = applySetArguments(["textwidth=70"], defaults);
    expect(off.error).toBe("E474: Invalid argument: textwidth=70");
    expect(off.changed).toBe(false);
    expect(off.settings.textwidth).toBe(84);
  });

  it("answers E521 when a numeric option gets no number", () => {
    expect(applySetArguments(["colorcolumn=abc"], defaults).error).toBe(
      "E521: Number required after =: colorcolumn=abc",
    );
    expect(applySetArguments(["textwidth="], defaults).error).toBe("E521: Number required after =: textwidth=");
  });

  it("answers E474 for a boolean with a value and for a toggled number", () => {
    expect(applySetArguments(["wrap=1"], defaults).error).toBe("E474: Invalid argument: wrap=1");
    expect(applySetArguments(["colorcolumn!"], defaults).error).toBe("E474: Invalid argument: colorcolumn!");
  });

  it("answers E518 for unknown options, including a no- prefix on a number", () => {
    expect(applySetArguments(["number"], defaults).error).toBe("E518: Unknown option: number");
    expect(applySetArguments(["relativenumber"], defaults).error).toBe("E518: Unknown option: relativenumber");
    expect(applySetArguments(["nocolorcolumn"], defaults).error).toBe("E518: Unknown option: nocolorcolumn");
    expect(applySetArguments(["bogus=3"], defaults).error).toBe("E518: Unknown option: bogus=3");
  });

  it("sets, unsets and toggles booleans the Vim ways", () => {
    expect(applySetArguments(["nowrap"], defaults).settings.wrap).toBe(false);
    expect(applySetArguments(["wrap"], { ...defaults, wrap: false }).settings.wrap).toBe(true);
    expect(applySetArguments(["wrap!"], defaults).settings.wrap).toBe(false);
    expect(applySetArguments(["wrap!"], { ...defaults, wrap: false }).settings.wrap).toBe(true);
    expect(applySetArguments(["invwrap"], defaults).settings.wrap).toBe(false);
    expect(applySetArguments(["nohlsearch"], defaults).settings.hlsearch).toBe(false);
  });

  it("queries with ? and with a bare numeric name, without changing anything", () => {
    const queried = applySetArguments(["colorcolumn?"], { ...defaults, colorcolumn: 72 });
    expect(queried.queries).toEqual(["colorcolumn=72"]);
    expect(queried.changed).toBe(false);
    expect(applySetArguments(["textwidth"], defaults).queries).toEqual(["textwidth=84"]);
    expect(applySetArguments(["wrap?"], { ...defaults, wrap: false }).queries).toEqual(["nowrap"]);
  });

  it("applies several arguments in order and stops at the first error, keeping what already applied", () => {
    const outcome = applySetArguments(["colorcolumn=72", "nowrap", "bogus", "textwidth=62"], defaults);
    expect(outcome.error).toBe("E518: Unknown option: bogus");
    expect(outcome.settings.colorcolumn).toBe(72);
    expect(outcome.settings.wrap).toBe(false);
    expect(outcome.settings.textwidth).toBe(84);
  });

  it("does not mutate the settings it was given", () => {
    const before = { ...defaults };
    applySetArguments(["colorcolumn=1", "nowrap"], before);
    expect(before).toEqual(defaults);
  });
});

describe("formatSettings", () => {
  it("renders numbers as values and booleans bare or no-prefixed, like Vim", () => {
    expect(formatSettings(defaults)).toBe("colorcolumn=80  textwidth=84  wrap  hlsearch");
    expect(formatSettings({ colorcolumn: 0, textwidth: 62, wrap: false, hlsearch: false })).toBe(
      "colorcolumn=0  textwidth=62  nowrap  nohlsearch",
    );
  });
});

describe("setArgumentCompletions", () => {
  it("completes option names after :set", () => {
    expect(setArgumentCompletions("set co")).toEqual(["set colorcolumn"]);
    expect(setArgumentCompletions("set n")).toEqual(["set nowrap", "set nohlsearch"]);
    expect(setArgumentCompletions("set ")).toContain("set textwidth");
  });

  it("completes the textwidth measures and the colorcolumn landmarks after =", () => {
    expect(setArgumentCompletions("set textwidth=")).toEqual([
      "set textwidth=62",
      "set textwidth=76",
      "set textwidth=84",
      "set textwidth=92",
    ]);
    expect(setArgumentCompletions("set tw=7")).toEqual(["set tw=76"]);
    expect(setArgumentCompletions("set colorcolumn=")).toEqual(["set colorcolumn=0", "set colorcolumn=80"]);
  });

  it("completes a later argument without losing the earlier ones", () => {
    expect(setArgumentCompletions("set nowrap co")).toEqual(["set nowrap colorcolumn"]);
  });

  it("offers nothing for other commands or for a boolean value", () => {
    expect(setArgumentCompletions("colorscheme fjp-")).toEqual([]);
    expect(setArgumentCompletions("set wrap=")).toEqual([]);
  });
});

describe("settings storage", () => {
  afterEach(() => {
    window.localStorage.removeItem(SETTINGS_STORAGE_KEY);
  });

  it("falls back to the defaults for anything that is not a valid stored shape", () => {
    expect(parseStoredSettings(null)).toEqual(defaults);
    expect(parseStoredSettings("editor")).toEqual(defaults);
    expect(parseStoredSettings({ colorcolumn: "80", textwidth: 70, wrap: "yes" })).toEqual(defaults);
    expect(parseStoredSettings({ colorcolumn: 72, textwidth: 92, wrap: false, hlsearch: false })).toEqual({
      colorcolumn: 72,
      textwidth: 92,
      wrap: false,
      hlsearch: false,
    });
  });

  it("reads what a previous :set stored, and the defaults when nothing is stored", () => {
    expect(readSettings()).toEqual(defaults);
    window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify({ textwidth: 62, wrap: false }));
    expect(readSettings()).toEqual({ ...defaults, textwidth: 62, wrap: false });
    window.localStorage.setItem(SETTINGS_STORAGE_KEY, "{not json");
    expect(readSettings()).toEqual(defaults);
  });
});
