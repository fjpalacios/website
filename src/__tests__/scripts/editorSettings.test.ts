import {
  applySetArguments,
  applySettings,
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

describe("applySetArguments boundaries", () => {
  it("takes colorcolumn from 0 to 999 and refuses outside it, digit by digit", () => {
    expect(applySetArguments(["colorcolumn=999"], defaults).settings.colorcolumn).toBe(999);
    expect(applySetArguments(["colorcolumn=1000"], defaults).error).toBe("E474: Invalid argument: colorcolumn=1000");
    expect(applySetArguments(["colorcolumn=-1"], defaults).error).toBe("E474: Invalid argument: colorcolumn=-1");
    expect(applySetArguments(["colorcolumn=12x"], defaults).error).toBe(
      "E521: Number required after =: colorcolumn=12x",
    );
    expect(applySetArguments(["colorcolumn=x12"], defaults).error).toBe(
      "E521: Number required after =: colorcolumn=x12",
    );
  });

  it("reports changed only when a value actually moves", () => {
    expect(applySetArguments(["colorcolumn=80"], defaults).changed).toBe(false);
    expect(applySetArguments(["wrap"], defaults).changed).toBe(false);
    expect(applySetArguments(["nowrap"], { ...defaults, wrap: false }).changed).toBe(false);
    expect(applySetArguments(["textwidth=62"], defaults).changed).toBe(true);
    expect(applySetArguments(["wrap!"], defaults).changed).toBe(true);
    expect(applySetArguments(["invwrap"], defaults).changed).toBe(true);
    expect(applySetArguments(["hlsearch"], { ...defaults, hlsearch: false }).changed).toBe(true);
  });

  it("keeps E518 for unknown options however they are dressed, and E474 for toggling a number", () => {
    expect(applySetArguments(["bogus?"], defaults).error).toBe("E518: Unknown option: bogus?");
    expect(applySetArguments(["bogus!"], defaults).error).toBe("E518: Unknown option: bogus!");
    expect(applySetArguments(["invbogus"], defaults).error).toBe("E518: Unknown option: invbogus");
    expect(applySetArguments(["xxxwrap"], defaults).error).toBe("E518: Unknown option: xxxwrap");
    expect(applySetArguments(["abwrap"], defaults).error).toBe("E518: Unknown option: abwrap");
    expect(applySetArguments(["invcc"], defaults).error).toBe("E474: Invalid argument: invcc");
    expect(applySetArguments(["hlsearch=1"], defaults).error).toBe("E474: Invalid argument: hlsearch=1");
  });
});

describe("setArgumentCompletions edges", () => {
  it("only answers a line that starts with :set", () => {
    expect(setArgumentCompletions("xset co")).toEqual([]);
    expect(setArgumentCompletions("reset co")).toEqual([]);
  });

  it("completes values behind an abbreviated option name", () => {
    expect(setArgumentCompletions("set cc=8")).toEqual(["set cc=80"]);
    expect(setArgumentCompletions("set tw=6")).toEqual(["set tw=62"]);
    expect(setArgumentCompletions("set cc=")).toEqual(["set cc=0", "set cc=80"]);
  });

  it("reads through repeated spacing and completes the line the canonical way", () => {
    expect(setArgumentCompletions("set  co")).toEqual(["set colorcolumn"]);
  });
});

describe("parseStoredSettings boundaries", () => {
  it("rejects fractional, negative and oversized colorcolumns and mistyped measures", () => {
    expect(parseStoredSettings({ colorcolumn: 80.5 }).colorcolumn).toBe(80);
    expect(parseStoredSettings({ colorcolumn: -1 }).colorcolumn).toBe(80);
    expect(parseStoredSettings({ colorcolumn: 1000 }).colorcolumn).toBe(80);
    expect(parseStoredSettings({ colorcolumn: 999 }).colorcolumn).toBe(999);
    expect(parseStoredSettings({ colorcolumn: 0 }).colorcolumn).toBe(0);
    expect(parseStoredSettings({ textwidth: "84" }).textwidth).toBe(84);
    expect(parseStoredSettings({ textwidth: 63 }).textwidth).toBe(84);
  });

  it("reads settings stored under the literal key the shell writes", () => {
    window.localStorage.setItem("editor-settings", JSON.stringify({ textwidth: 76 }));
    expect(readSettings().textwidth).toBe(76);
    window.localStorage.removeItem("editor-settings");
  });
});

describe("applySettings", () => {
  afterEach(() => {
    applySettings({ ...DEFAULT_SETTINGS });
  });

  it("points the reading measure at the token of each stepped width and clears it at the default", () => {
    const root = document.documentElement;
    applySettings({ ...defaults, textwidth: 62 });
    expect(root.style.getPropertyValue("--measure-reading")).toBe("var(--measure-compact)");
    applySettings({ ...defaults, textwidth: 76 });
    expect(root.style.getPropertyValue("--measure-reading")).toBe("var(--measure-narrow)");
    applySettings({ ...defaults, textwidth: 92 });
    expect(root.style.getPropertyValue("--measure-reading")).toBe("var(--measure-wide)");
    applySettings({ ...defaults, textwidth: 84 });
    expect(root.style.getPropertyValue("--measure-reading")).toBe("");
  });

  it("sizes the colorcolumn band one past the column, collapses it at 0 and clears it at the default", () => {
    const root = document.documentElement;
    applySettings({ ...defaults, colorcolumn: 40 });
    expect(root.style.getPropertyValue("--measure-colorcolumn")).toBe("40ch");
    expect(root.style.getPropertyValue("--measure-colorcolumn-end")).toBe("41ch");
    applySettings({ ...defaults, colorcolumn: 0 });
    expect(root.style.getPropertyValue("--measure-colorcolumn")).toBe("0ch");
    expect(root.style.getPropertyValue("--measure-colorcolumn-end")).toBe("0ch");
    applySettings({ ...defaults });
    expect(root.style.getPropertyValue("--measure-colorcolumn")).toBe("");
    expect(root.style.getPropertyValue("--measure-colorcolumn-end")).toBe("");
  });

  it("marks nowrap on the root and clears the mark for wrap", () => {
    const root = document.documentElement;
    applySettings({ ...defaults, wrap: false });
    expect(root.dataset.editorWrap).toBe("off");
    applySettings({ ...defaults, wrap: true });
    expect(root.dataset.editorWrap).toBeUndefined();
  });
});
